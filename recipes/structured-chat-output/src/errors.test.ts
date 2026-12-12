import assert from 'node:assert/strict';
import type { PlatformProblemDetailCode } from '@gleanwork/api-client/models/components';
import {
  ConnectionError,
  PlatformProblemDetailError,
  RequestTimeoutError,
} from '@gleanwork/api-client/models/errors';
import { test } from 'vitest';

import { formatSdkError } from './errors.js';

function problemError(
  status: number,
  code: PlatformProblemDetailCode,
  detail: string,
  errors?: Array<{ pointer: string; detail: string }>,
  retryAfter?: string,
) {
  const headers = new Headers({ 'Content-Type': 'application/problem+json' });
  if (retryAfter) headers.set('Retry-After', retryAfter);
  const response = new Response(null, { status, headers });
  const request = new Request('https://example-be.glean.com/api/chat', {
    headers: { Authorization: 'Bearer secret-token-value' },
  });
  return new PlatformProblemDetailError(
    {
      type: `https://developers.glean.com/errors/${code}`,
      title: 'Error',
      status,
      detail,
      code,
      request_id: 'req_error_fixture',
      ...(errors ? { errors } : {}),
    },
    { request, response, body: '' },
  );
}

test('formats 400 schema pointer errors without leaking credentials', () => {
  const formatted = formatSdkError(
    problemError(400, 'invalid_request', 'Schema validation failed.', [
      {
        pointer: '/text/format/schema',
        detail: 'Root schema must have type: object.',
      },
    ]),
  );

  assert.match(formatted, /HTTP 400: Schema validation failed\./);
  assert.match(
    formatted,
    /\/text\/format\/schema: Root schema must have type: object\./,
  );
  assert.match(formatted, /Request ID: req_error_fixture/);
  assert.doesNotMatch(formatted, /secret-token-value/);
});

test('formats 422 structured output validation failures and Retry-After', () => {
  const formatted = formatSdkError(
    problemError(
      422,
      'unprocessable_query',
      'Model answer did not match schema.',
      [{ pointer: '/text/format', detail: 'Schema mismatch.' }],
      '5',
    ),
  );

  assert.match(formatted, /HTTP 422: Model answer did not match schema\./);
  assert.match(formatted, /\/text\/format: Schema mismatch\./);
  assert.match(formatted, /Retry after: 5/);
});

test('formats timeout and connection errors', () => {
  assert.match(
    formatSdkError(
      new RequestTimeoutError('timed out', { cause: new Error() }),
    ),
    /timed out/i,
  );
  assert.match(
    formatSdkError(new ConnectionError('ECONNREFUSED', { cause: new Error() })),
    /Could not reach Glean: ECONNREFUSED/,
  );
});
