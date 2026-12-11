import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { beforeAll, afterAll, afterEach, expect, test, vi } from 'vitest';
import { createGleanClient } from './client.js';
import { starter, baseline, candidate } from './definition.js';
import { run } from './workflow.js';

const origin = 'https://sandbox.example.com';
const base = '/api/agents';
const id = 'returned-writer';
const writer = `${base}/${id}`;
const versions = `${writer}/versions`;

const older = { display_name: 'Component summaries', version_id: 'v-765' };
const newer = {
  display_name: 'Component summaries with impact',
  version_id: 'v-42',
};

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

afterEach(() => {
  server.resetHandlers();
  vi.unstubAllEnvs();
});

afterAll(() => server.close());

const noop = () => Promise.resolve();

const envelope = (instructions: string, draft = false) => ({
  request_id: 'fixture',
  agent: {
    agent_id: id,
    name: starter.name,
    instructions,
    capabilities: {},
    ...(draft ? { is_draft: true } : {}),
  },
});

const rows = (...results: (typeof older)[]) => ({ results, has_more: false });

interface Exchange {
  method: string;
  path: string;
  body?: unknown;
  response?: unknown;
  status?: number;
}

function script(): Exchange[] {
  return [
    {
      method: 'POST',
      path: base,
      body: { ...starter, draft: true },
      status: 201,
      response: envelope(starter.instructions, true),
    },
    {
      method: 'PATCH',
      path: writer,
      body: { instructions: baseline.instructions, draft: true },
      response: envelope(baseline.instructions, true),
    },
    {
      method: 'PATCH',
      path: writer,
      body: { draft: false },
      response: envelope(baseline.instructions),
    },
    {
      method: 'POST',
      path: versions,
      body: { display_name: older.display_name, agent: baseline },
      status: 201,
      response: { version: { ...older, agent: baseline } },
    },
    {
      method: 'POST',
      path: versions,
      body: { display_name: newer.display_name, agent: candidate },
      status: 201,
      response: { version: { ...newer, agent: candidate } },
    },
    { method: 'GET', path: versions, response: rows(newer, older) },
    {
      method: 'GET',
      path: `${versions}/${newer.version_id}`,
      response: { version: { ...newer, agent: candidate } },
    },
    { method: 'DELETE', path: `${versions}/${older.version_id}`, status: 204 },
    { method: 'GET', path: versions, response: rows(newer) },
    { method: 'GET', path: writer, response: envelope(baseline.instructions) },
  ];
}

async function fixture(exchanges: Exchange[], cleanup = false) {
  const received: unknown[] = [];
  server.use(
    http.all(`${origin}/*`, async ({ request }) => {
      const url = new URL(request.url);
      const step = exchanges[received.length];
      const body = await request.text();
      received.push({
        method: request.method,
        path: url.pathname + url.search,
        ...(body ? { body: JSON.parse(body) as unknown } : {}),
        bearer: request.headers.get('authorization'),
        experimental: request.headers.has('X-Glean-Include-Experimental'),
      });
      if (!step || step.response === undefined)
        return new HttpResponse(null, { status: step?.status ?? 500 });
      return HttpResponse.json(step.response as Record<string, unknown>, {
        status: step.status ?? 200,
      });
    }),
  );
  vi.stubEnv('GLEAN_API_TOKEN', 'fixture-only');
  const client = await createGleanClient({ serverUrl: origin });
  return {
    outcome: run(client, vi.fn(), noop, cleanup),
    check() {
      expect(received).toEqual(
        exchanges.map(({ method, path, body }) => ({
          method,
          path,
          ...(body === undefined ? {} : { body }),
          bearer: 'Bearer fixture-only',
          experimental: false,
        })),
      );
    },
  };
}

test('the authored agent command runs without terminal input and retains the writer', async () => {
  const recipe = JSON.parse(
    await readFile(new URL('../recipe.json', import.meta.url), 'utf8'),
  ) as { execution: { run: { command: string } } };
  const [npm, ...args] = recipe.execution.run.command
    .replace(' --email "<work-email>"', '')
    .split(' ');
  expect(npm).toBe('npm');
  const steps = script();
  const received: string[] = [];
  const socket = createServer((req, res) => {
    const step = steps[received.length];
    received.push(`${req.method} ${req.url}`);
    req.resume();
    if (!step || req.method !== step.method || req.url !== step.path) {
      res.writeHead(400).end();
      return;
    }
    res
      .writeHead(step.status ?? 200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify(step.response));
  });
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const address = socket.address();
  if (!address || typeof address === 'string')
    throw Error('Expected TCP address');
  try {
    const { stdout } = await promisify(execFile)('npm', args, {
      timeout: 10000,
      env: {
        ...process.env,
        GLEAN_API_TOKEN: 'fixture-only',
        GLEAN_SERVER_URL: `http://127.0.0.1:${address.port}`,
      },
    });
    expect(stdout).toContain(`Edited draft: ${baseline.instructions}`);
    expect(stdout).toContain(
      `Saved snapshot (${newer.display_name}): ${candidate.instructions}`,
    );
    expect(stdout).toContain(`Remaining snapshot: ${newer.display_name}`);
    expect(stdout).toContain(
      `Still published (${id}): ${baseline.instructions}`,
    );
    expect(received).toEqual(
      steps.map((step) => `${step.method} ${step.path}`),
    );
  } finally {
    socket.closeAllConnections();
    await new Promise<void>((resolve) => socket.close(() => resolve()));
  }
}, 15000);

test('follows all ten calls, using returned opaque IDs and leaving the live writer intact', async () => {
  const f = await fixture(script());
  await f.outcome;
  f.check();
});

test('follows an opaque cursor and cleans up the created writer only when opted in', async () => {
  const steps = script();
  steps.splice(
    5,
    1,
    {
      method: 'GET',
      path: versions,
      response: {
        results: [newer],
        has_more: true,
        next_cursor: 'opaque+cursor',
      },
    },
    {
      method: 'GET',
      path: versions + '?cursor=opaque%2Bcursor',
      response: rows(older),
    },
  );
  steps.push({ method: 'DELETE', path: writer, status: 204 });
  const f = await fixture(steps, true);
  await f.outcome;
  f.check();
});

test.each([
  ['uncertain create', 0, {}, 503],
  ['already published on create', 0, envelope(starter.instructions), 201],
  ['edit unexpectedly published', 1, envelope(baseline.instructions), 200],
  ['publish still draft', 2, envelope(baseline.instructions, true), 200],
  [
    'same version ID returned twice',
    4,
    { version: { ...newer, version_id: older.version_id, agent: candidate } },
    201,
  ],
  ['unexpected list order', 5, rows(older, newer), 200],
  ['missing next cursor', 5, { results: [newer], has_more: true }, 200],
  [
    'wrong snapshot instructions',
    6,
    { version: { ...newer, agent: baseline } },
    200,
  ],
  ['delete not confirmed', 7, {}, 403],
  ['old snapshot still present', 8, rows(newer, older), 200],
  ['live instructions changed', 9, envelope(candidate.instructions), 200],
] as const)(
  'stops without extra mutations: %s',
  async (_label, index, response, status) => {
    const steps = script().slice(0, index + 1);
    Object.assign(steps[index]!, { response, status });
    const f = await fixture(steps);
    await expect(f.outcome).rejects.toThrow();
    f.check();
  },
);
