import { run, effectiveDate } from './workflow.js';
import { definition } from './definition.js';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { beforeAll, afterAll, afterEach, expect, test, vi } from 'vitest';
import { createGleanClient } from './client.js';

const origin = 'https://sandbox.example.com',
  base = origin + '/api/agents',
  id = 'new-agent-id';
const server = setupServer();
const optInRequests: string[] = [];

beforeAll(() => {
  server.events.on('request:start', ({ request }) => {
    if (request.headers.has('X-Glean-Include-Experimental'))
      optInRequests.push(`${request.method} ${request.url}`);
  });
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  vi.unstubAllEnvs();
  expect(optInRequests.splice(0)).toEqual([]);
});

afterAll(() => server.close());

const noop = () => Promise.resolve();

const client = () => {
  vi.stubEnv('GLEAN_API_TOKEN', 'fixture-only');
  return createGleanClient({ serverUrl: origin });
};

function fixture(
  mode:
    | 'ok'
    | 'wrong-update'
    | 'wrong-404'
    | 'create-fails'
    | 'delete-fails' = 'ok',
  readback?: (agent: Record<string, unknown>, patched: boolean) => void,
  returnedId = id,
) {
  let instructions = definition.instructions;
  let deleted = false;
  const calls: string[] = [];
  const response = () => ({
    request_id: 'fixture',
    agent: {
      ...definition,
      instructions,
      capabilities: {},
      agent_id: returnedId,
    },
  });

  server.use(
    http.post(base, async ({ request }) => {
      calls.push('POST');
      const body = (await request.json()) as typeof definition;
      expect(body).toEqual(definition);
      return mode === 'create-fails'
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json(response(), { status: 201 });
    }),
    http.get(base + '/' + returnedId, () => {
      calls.push('GET');
      if (!deleted) {
        const body = structuredClone(response());
        readback?.(body.agent, calls.includes('PATCH'));
        return HttpResponse.json(body);
      }
      return HttpResponse.json(
        {
          type: 'about:blank',
          status: 404,
          title: 'Not found',
          code: 'resource_not_found',
          detail: mode === 'wrong-404' ? 'Route not found' : 'Agent not found',
          request_id: 'r',
        },
        {
          status: 404,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    }),
    http.patch(base + '/' + returnedId, async ({ request }) => {
      calls.push('PATCH');
      const body = (await request.json()) as { instructions: string };
      expect(body).toEqual({
        instructions: definition.instructions + ' ' + effectiveDate,
      });
      if (mode !== 'wrong-update') instructions = body.instructions;
      return HttpResponse.json(response());
    }),
    http.delete(base + '/' + returnedId, () => {
      calls.push('DELETE');
      deleted = true;
      return new HttpResponse(null, {
        status: mode === 'delete-fails' ? 403 : 204,
      });
    }),
  );

  return calls;
}

test('publishes the export-derived definition, patches one field, then proves deletion', async () => {
  const calls = fixture(),
    pause = vi.fn(noop),
    log = vi.fn();
  await run(await client(), log, pause);
  expect(calls).toEqual(['POST', 'GET', 'PATCH', 'GET', 'DELETE', 'GET']);
  expect(pause).toHaveBeenCalledTimes(2);
  const messages = log.mock.calls.map(([text]) => String(text));
  const reads = messages.filter(
    (text) => text.startsWith('GET ') && text.includes('200 OK'),
  );
  expect(reads).toHaveLength(2);
  for (const text of reads) {
    expect(text).toContain('Tools: Ask User Questions, Expert Search');
    expect(text).toContain('Skills: policy-citation');
    expect(text).toContain('Subagents: Policy Checker');
    expect(text).toContain('Glean Search: enabled; trigger: CHAT_MESSAGE');
  }
  expect(reads[0]).not.toContain(effectiveDate);
  expect(reads[1]).toContain(effectiveDate);
  const path = `/api/agents/${id}`;
  expect(
    messages
      .filter((text) => /^(POST|GET|PATCH|DELETE) /.test(text))
      .map((text) => text.split('\n')[0]),
  ).toEqual([
    'POST /api/agents',
    `GET ${path} → 200 OK`,
    `PATCH ${path} → 200 OK`,
    `GET ${path} → 200 OK`,
    `DELETE ${path} → 204 No Content`,
    `GET ${path} → 404 Agent not found. Cleanup verified.`,
  ]);
  const publish = messages.find((text) =>
    text.startsWith('POST /api/agents\n'),
  )!;
  expect(JSON.parse(publish.slice(publish.indexOf('\n') + 1))).toEqual(
    definition,
  );
  expect(
    messages.some(
      (text) => text.startsWith('201 Created:') && text.includes(id),
    ),
  ).toBe(true);
});

test('overlapping runs use the same display name but change only their own IDs', async () => {
  expect(definition.name).toBe('Benefits Helper');
  const api = await client();
  const first = fixture('ok', undefined, 'returned-first');
  const expected = ['POST', 'GET', 'PATCH', 'GET', 'DELETE', 'GET'];

  const inspectFirst = vi.fn(noop).mockImplementationOnce(async () => {
    const second = fixture('ok', undefined, 'returned-second');
    const inspectSecond = vi.fn<(message: string) => Promise<void>>(noop);

    await run(api, vi.fn(), inspectSecond);

    expect(inspectSecond.mock.calls[0]?.[0]).toContain(
      'Benefits Helper (returned-second)',
    );
    expect(second).toEqual(expected);
    expect(first).toEqual(['POST', 'GET']);
  });

  await run(api, vi.fn(), inspectFirst);

  expect(first).toEqual(expected);
});

test('cleans up after an incorrect PATCH readback', async () => {
  const calls = fixture('wrong-update');
  await expect(run(await client(), vi.fn(), noop)).rejects.toThrow();
  expect(calls.at(-1)).toBe('DELETE');
});

test.each(['tools', 'skills', 'subagents', 'glean_search_config', 'trigger'])(
  'rejects a missing %s on the first read, before PATCH',
  async (field) => {
    const calls = fixture('ok', (agent) => {
      delete agent[field];
    });
    await expect(run(await client(), vi.fn(), noop)).rejects.toThrow(field);
    expect(calls).toEqual(['POST', 'GET', 'DELETE']);
  },
);

test.each([
  [
    'tools',
    [
      {
        ...definition.tools[0],
        selected_tools: [{ display_name: 'Wrong tool' }],
      },
    ],
  ],
  ['skills', [{ ...definition.skills[0], main_content: 'Different policy' }]],
  [
    'subagents',
    [{ ...definition.subagents[0], instructions: 'Different instructions' }],
  ],
  ['trigger', { type: 'INPUT_FORM' }],
] as const)(
  'rejects substituted %s, not just missing fields',
  async (field, value) => {
    const calls = fixture('ok', (agent) => {
      agent[field] = value;
    });
    await expect(run(await client(), vi.fn(), noop)).rejects.toThrow(
      `agent.${field}`,
    );
    expect(calls).toEqual(['POST', 'GET', 'DELETE']);
  },
);

test('rejects an empty capabilities readback even if both reads would match', async () => {
  const calls = fixture('ok', (agent) =>
    Object.assign(agent, { tools: [], skills: [], subagents: [] }),
  );
  await expect(run(await client(), vi.fn(), noop)).rejects.toThrow(
    'agent.tools',
  );
  expect(calls).toEqual(['POST', 'GET', 'DELETE']);
});

test.each([
  'glean_search_config',
  'trigger',
  'description',
  'use_agent_identity',
])('detects an unintended PATCH change to %s', async (field) => {
  const calls = fixture('ok', (agent, patched) => {
    if (!patched) return;
    if (field === 'glean_search_config') delete agent[field];
    else
      agent[field] =
        field === 'trigger'
          ? { type: 'INPUT_FORM' }
          : field === 'description'
            ? 'changed'
            : true;
  });
  await expect(run(await client(), vi.fn(), noop)).rejects.toThrow(
    'PATCH changed fields',
  );
  expect(calls).toEqual(['POST', 'GET', 'PATCH', 'GET', 'DELETE']);
});

test('rejects restricted search when the create payload requested all sources', async () => {
  const calls = fixture('ok', (agent) => {
    agent.glean_search_config = { datasource_instances: ['limited'] };
  });
  await expect(run(await client(), vi.fn(), noop)).rejects.toThrow(
    'agent.glean_search_config',
  );
  expect(calls).toEqual(['POST', 'GET', 'DELETE']);
});

test('accepts a server-assigned subagent ID and a changing update timestamp', async () => {
  fixture('ok', (agent, patched) => {
    agent.glean_search_config = { urls: [], datasource_instances: [] };
    agent.subagents = [
      { ...definition.subagents[0], subagent_id: 'server-assigned' },
    ];
    agent.updated_at = patched
      ? '2026-01-02T00:00:00Z'
      : '2026-01-01T00:00:00Z';
  });
  await run(await client(), vi.fn(), noop);
});

test('does not interpret an unrelated 404 as deletion proof', async () => {
  fixture('wrong-404');
  await expect(run(await client(), vi.fn(), noop)).rejects.toThrow();
});

test('never guesses a target or retries an uncertain create', async () => {
  const calls = fixture('create-fails');
  await expect(run(await client(), vi.fn(), noop)).rejects.toThrow();
  expect(calls).toEqual(['POST']);
});

test('reports the remaining ID if cleanup fails', async () => {
  fixture('delete-fails');
  await expect(run(await client(), vi.fn(), noop)).rejects.toThrow(id);
});
