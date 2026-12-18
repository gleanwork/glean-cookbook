import assert from 'node:assert/strict';
import { PlatformProblemDetailError } from '@gleanwork/api-client/models/errors';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, test } from 'vitest';

import { runStructuredChat } from './chat.js';
import { TOPIC_SUMMARY_FORMAT } from './schema.js';

const originalToken = process.env.GLEAN_API_TOKEN;
const baseUrl = 'https://fixture.glean.example.com';
const server = setupServer();

type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  if (originalToken === undefined) delete process.env.GLEAN_API_TOKEN;
  else process.env.GLEAN_API_TOKEN = originalToken;
});

afterAll(() => {
  server.close();
});

const sampleStructured = {
  topic: 'PTO policy',
  summary: 'Full-time employees accrue 20 days of PTO per year.',
  key_points: ['Accrues monthly', 'Manager approval required for 5+ days'],
  owner: 'People Operations',
  needs_follow_up: false,
};

function modelsPage(
  results: Array<{
    id: string;
    display_name: string;
    creator: string;
    structured_output?: boolean;
  }>,
  nextCursor: string | null = null,
) {
  return {
    results: results.map((model) => ({
      id: model.id,
      display_name: model.display_name,
      creator: model.creator,
      endpoints: {
        chat: {
          reasoning_efforts: [],
          ...(model.structured_output ? { structured_output: true } : {}),
        },
      },
    })),
    has_more: nextCursor !== null,
    next_cursor: nextCursor,
    request_id: 'req_models_1',
  };
}

function completedStructuredResponse() {
  return {
    id: 'resp_structured_1',
    object: 'RESPONSE',
    created_at: '2026-12-10T00:00:00.000Z',
    status: 'COMPLETED',
    output: [
      {
        type: 'MESSAGE',
        role: 'ASSISTANT',
        content: [
          {
            type: 'OUTPUT_TEXT',
            text: JSON.stringify(sampleStructured),
            structured_output: sampleStructured,
            annotations: [
              {
                type: 'CITATION',
                sources: [
                  {
                    type: 'DOCUMENT',
                    document_id: 'doc_pto',
                    title: 'Employee Handbook: PTO',
                    url: 'https://glean.example.com/doc/pto',
                  },
                ],
                snippets: [{ text: 'Full-time employees accrue 20 days.' }],
              },
            ],
          },
        ],
      },
    ],
    store: false,
    request_id: 'req_chat_1',
  };
}

function captureOutput() {
  const chunks: string[] = [];
  return {
    chunks,
    output: {
      write(chunk: string) {
        chunks.push(chunk);
      },
    },
  };
}

test('discovers a structured-output model across pages, sends text.format, and prints JSON with citations', async () => {
  process.env.GLEAN_API_TOKEN = 'fixture-token';
  const chatBodies: JsonValue[] = [];
  const modelHeaders: Array<string | null> = [];
  const chatExperimentalHeaders: Array<string | null> = [];
  const { chunks, output } = captureOutput();

  server.use(
    http.get(`${baseUrl}/api/models`, ({ request }) => {
      modelHeaders.push(request.headers.get('x-glean-include-experimental'));
      const cursor = new URL(request.url).searchParams.get('cursor');
      if (!cursor) {
        return HttpResponse.json(
          modelsPage(
            [
              {
                id: 'legacy-chat-model',
                display_name: 'Legacy Chat',
                creator: 'Glean',
              },
            ],
            'cursor_page_2',
          ),
        );
      }
      return HttpResponse.json(
        modelsPage([
          {
            id: 'structured-chat-model',
            display_name: 'Structured Chat',
            creator: 'Glean',
            structured_output: true,
          },
        ]),
      );
    }),
    http.post(`${baseUrl}/api/chat`, async ({ request }) => {
      chatExperimentalHeaders.push(
        request.headers.get('x-glean-include-experimental'),
      );
      chatBodies.push((await request.json()) as JsonValue);
      return HttpResponse.json(completedStructuredResponse());
    }),
  );

  const result = await runStructuredChat(
    {
      serverUrl: baseUrl,
      prompt: 'Summarize our PTO policy.',
    },
    output,
  );

  assert.deepEqual(modelHeaders, ['true', 'true']);
  assert.deepEqual(chatExperimentalHeaders, [null]);
  assert.equal(result.model, 'structured-chat-model');
  assert.deepEqual(result.structuredOutput, sampleStructured);
  assert.deepEqual(result.citations, [
    {
      title: 'Employee Handbook: PTO',
      url: 'https://glean.example.com/doc/pto',
      snippet: 'Full-time employees accrue 20 days.',
    },
  ]);

  assert.deepEqual(chatBodies, [
    {
      input: 'Summarize our PTO policy.',
      model: 'structured-chat-model',
      store: false,
      stream: false,
      text: {
        format: TOPIC_SUMMARY_FORMAT,
      },
    },
  ]);

  const rendered = chunks.join('');
  assert.match(rendered, /^Model: structured-chat-model\n\n/);
  assert.match(rendered, /"topic": "PTO policy"/);
  assert.match(rendered, /Sources:\n  1\. Employee Handbook: PTO/);
});

test('writes pure JSON to stdout when --json is set', async () => {
  process.env.GLEAN_API_TOKEN = 'fixture-token';
  const { chunks, output } = captureOutput();

  server.use(
    http.get(`${baseUrl}/api/models`, () =>
      HttpResponse.json(
        modelsPage([
          {
            id: 'structured-chat-model',
            display_name: 'Structured Chat',
            creator: 'Glean',
            structured_output: true,
          },
        ]),
      ),
    ),
    http.post(`${baseUrl}/api/chat`, () =>
      HttpResponse.json(completedStructuredResponse()),
    ),
  );

  await runStructuredChat(
    {
      serverUrl: baseUrl,
      prompt: 'Summarize our PTO policy.',
      json: true,
    },
    output,
  );

  assert.deepEqual(JSON.parse(chunks.join('')), sampleStructured);
});

test('rejects an explicit --model that does not support structured output', async () => {
  process.env.GLEAN_API_TOKEN = 'fixture-token';
  const { output } = captureOutput();

  server.use(
    http.get(`${baseUrl}/api/models`, () =>
      HttpResponse.json(
        modelsPage([
          {
            id: 'plain-chat-model',
            display_name: 'Plain Chat',
            creator: 'Glean',
          },
          {
            id: 'structured-chat-model',
            display_name: 'Structured Chat',
            creator: 'Glean',
            structured_output: true,
          },
        ]),
      ),
    ),
  );

  await assert.rejects(
    runStructuredChat(
      {
        serverUrl: baseUrl,
        prompt: 'Summarize our PTO policy.',
        model: 'plain-chat-model',
      },
      output,
    ),
    /does not report endpoints\.chat\.structured_output: true.*structured-chat-model/,
  );
});

test('surfaces typed PlatformProblemDetailError on 422 schema validation failure', async () => {
  process.env.GLEAN_API_TOKEN = 'fixture-token';
  const { output } = captureOutput();

  server.use(
    http.get(`${baseUrl}/api/models`, () =>
      HttpResponse.json(
        modelsPage([
          {
            id: 'structured-chat-model',
            display_name: 'Structured Chat',
            creator: 'Glean',
            structured_output: true,
          },
        ]),
      ),
    ),
    http.post(`${baseUrl}/api/chat`, () =>
      HttpResponse.json(
        {
          type: 'https://developers.glean.com/errors/unprocessable_query',
          title: 'Unprocessable Entity',
          status: 422,
          detail: 'The model response did not match the requested JSON schema.',
          code: 'unprocessable_query',
          request_id: 'req_422_fixture',
          errors: [
            {
              pointer: '/text/format',
              detail: 'Output failed JSON schema validation.',
            },
          ],
        },
        {
          status: 422,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      ),
    ),
  );

  await assert.rejects(
    runStructuredChat(
      {
        serverUrl: baseUrl,
        prompt: 'Summarize our PTO policy.',
      },
      output,
    ),
    (error: unknown) => {
      assert.ok(error instanceof PlatformProblemDetailError);
      assert.equal(error.status, 422);
      assert.equal(error.request_id, 'req_422_fixture');
      assert.equal(error.errors?.[0]?.pointer, '/text/format');
      return true;
    },
  );
});
