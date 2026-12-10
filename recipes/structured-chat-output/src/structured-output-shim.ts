// TEMPORARY SDK SHIM: remove once @gleanwork/api-client regenerates with
// `text.format`, `output[].content[].structured_output`, and
// `endpoints.chat.structured_output` (expected after Dec 17-18, 2026).
//
// @gleanwork/api-client 0.21.2 already ships `glean.models.list()` and
// `glean.chat.create()`, but its generated Zod schemas strip those three
// unreleased fields on serialization and deserialization. This bridge attaches
// to the SDK's own HTTPClient hooks so every request still flows through the
// real SDK (auth, retries, timeouts, and PlatformProblemDetailError parsing).

import { HTTPClient } from '@gleanwork/api-client';

export interface ChatJsonSchemaFormat {
  type: 'JSON_SCHEMA';
  name: string;
  description?: string;
  schema: Record<string, unknown>;
  strict?: boolean;
}

export interface ChatTextConfig {
  format: ChatJsonSchemaFormat;
}

export interface StructuredOutputBridge {
  readonly httpClient: HTTPClient;
  withTextFormat<T>(text: ChatTextConfig, run: () => Promise<T>): Promise<T>;
  supportsStructuredOutput(modelId: string): boolean;
  getStructuredOutput(
    responseId: string,
  ): Record<string, unknown> | null | undefined;
}

interface RawModelsPage {
  results?: Array<{
    id?: string;
    endpoints?: {
      chat?: {
        structured_output?: boolean;
      };
    };
  }>;
}

interface RawChatResponse {
  id?: string;
  output?: Array<{
    type?: string;
    role?: string;
    content?: Array<{
      type?: string;
      structured_output?: Record<string, unknown> | null;
    }>;
  }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createStructuredOutputBridge(): StructuredOutputBridge {
  const httpClient = new HTTPClient();
  const modelSupport = new Map<string, boolean>();
  const structuredOutputs = new Map<string, Record<string, unknown> | null>();
  let pendingTextConfig: ChatTextConfig | undefined;

  httpClient.addHook('beforeRequest', async (request) => {
    if (
      !pendingTextConfig ||
      request.method !== 'POST' ||
      new URL(request.url).pathname !== '/api/chat'
    ) {
      return request;
    }

    const rawBody = await request.clone().text();
    const parsed: unknown = rawBody ? JSON.parse(rawBody) : {};
    if (!isRecord(parsed)) return request;

    const headers = new Headers(request.headers);
    headers.delete('content-length');
    return new Request(request.url, {
      method: request.method,
      headers,
      body: JSON.stringify({ ...parsed, text: pendingTextConfig }),
      signal: request.signal,
    });
  });

  httpClient.addHook('response', async (response, request) => {
    if (!response.ok) return;
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) return;

    const pathname = new URL(request.url).pathname;
    if (request.method === 'GET' && pathname === '/api/models') {
      const data = (await response.clone().json()) as RawModelsPage;
      for (const model of data.results ?? []) {
        if (typeof model.id === 'string') {
          modelSupport.set(
            model.id,
            model.endpoints?.chat?.structured_output === true,
          );
        }
      }
      return;
    }

    if (request.method === 'POST' && pathname === '/api/chat') {
      const data = (await response.clone().json()) as RawChatResponse;
      if (typeof data.id !== 'string') return;
      const content = (data.output ?? [])
        .filter((msg) => msg.type === 'MESSAGE' && msg.role === 'ASSISTANT')
        .flatMap((msg) => msg.content ?? [])
        .find(
          (item) =>
            item.type === 'OUTPUT_TEXT' &&
            Object.hasOwn(item, 'structured_output'),
        );
      if (content && Object.hasOwn(content, 'structured_output')) {
        structuredOutputs.set(data.id, content.structured_output ?? null);
      }
    }
  });

  return {
    httpClient,
    async withTextFormat<T>(text: ChatTextConfig, run: () => Promise<T>) {
      pendingTextConfig = text;
      try {
        return await run();
      } finally {
        pendingTextConfig = undefined;
      }
    },
    supportsStructuredOutput(modelId: string) {
      return modelSupport.get(modelId) === true;
    },
    getStructuredOutput(responseId: string) {
      return structuredOutputs.get(responseId);
    },
  };
}
