# Return structured JSON from Chat

Use the Platform Chat API to discover a structured-output-capable model, constrain a non-streaming Chat response to a JSON Schema, and read typed JSON alongside source citations.

> **Pending SDK release:** This hidden draft recipe currently pins `@gleanwork/api-client` `0.21.2` and includes a temporary HTTPClient hook bridge (`src/structured-output-shim.ts`) for `text.format`, `output[].content[].structured_output`, and `endpoints.chat.structured_output`. Remove that shim and bump the pinned SDK version once the structured output fields promote to `beta` and `@gleanwork/api-client` regenerates.

## Prerequisites

- Node.js 22.12.0 or newer. The steps use `npx` and `npm`. Install Node from [nodejs.org](https://nodejs.org) if needed.
- A Glean instance with content indexed and at least one Chat model supporting structured output
- Your work email, or the complete Glean backend HTTPS origin
- A tenant that permits the public OAuth client with `chat` and `models` scopes through DCR, or a user-scoped `GLEAN_API_TOKEN` fallback

## Install and test

```bash
npm install
npm test
npm run test:all
```

## Sign in

Use OAuth so model discovery and Chat run with your own permissions:

```bash
npm run login -- --email "you@example.com"
```

The auth package stores refreshable credentials outside this project. You can also pass `--server-url` or set `GLEAN_SERVER_URL`. If DCR is restricted, set `GLEAN_OAUTH_CLIENT_ID` for an administrator-provisioned public client.

If OAuth is not available, set `GLEAN_API_TOKEN` as a user-scoped fallback with `CHAT` and `MODELS` scopes.

## Verify a structured Chat turn

```bash
npm run verify -- \
  --email "you@example.com" \
  --prompt "Summarize our PTO policy, key points, owner, and whether follow-up is needed."
```

The CLI paginates `glean.models.list()`, selects a model whose `endpoints.chat.structured_output` is `true`, calls `glean.chat.create()` with `store: false` and `text.format.type: "JSON_SCHEMA"`, and prints the selected model, the validated JSON object from `structured_output`, and grounded citation sources from `annotations`.

## Emit raw JSON for downstream code

```bash
npm start -- \
  --email "you@example.com" \
  --prompt "Summarize our PTO policy, key points, owner, and whether follow-up is needed." \
  --json
```

Pass `--json` to write only the validated JSON object to stdout for piping into `jq` or downstream code. Pass `--model <id>` to pin a specific model ID (validated against `GET /api/models` before calling Chat).

## Handle failures

`src/main.ts` catches failures at the process boundary and delegates to `formatSdkError`:

- `400` errors at `/text/format/schema` or `/text/format` report the offending JSON Pointer and detail.
- `422` errors at `/text/format` report when the model's answer did not match the schema (no `conversation_id` is returned).
- Timeout and connection failures print transport-specific guidance without leaking credentials.

## API sequence

- `glean.models.list()` (`GET /api/models`) returns models configured for the caller; `endpoints.chat.structured_output: true` marks models that accept `JSON_SCHEMA`.
- `glean.chat.create({ input, model, store: false, text: { format } })` (`POST /api/chat`) runs a non-streaming turn constrained to the supplied JSON Schema.
- `output[].content[].structured_output` carries the parsed, schema-validated JSON object, and `output[].content[].annotations[]` carries citation sources and snippets.

See the [Platform Chat API](https://developers.glean.com/api/platform-api/chat-overview), [Create a chat response](https://developers.glean.com/api/platform-api/platform-chat-create), and [List models](https://developers.glean.com/api/platform-api/platform-models-list).
