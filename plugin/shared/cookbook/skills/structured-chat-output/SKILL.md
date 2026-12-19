---
name: structured-chat-output
description: 'Use the Platform Chat API to discover a structured-output-capable model, constrain a non-streaming Chat response to a JSON Schema, and read typed JSON alongside source citations.'
disable-model-invocation: true
---

## Before you start

- Node.js 22.12.0 or newer. The steps use `npx` and `npm`. Install Node from https://nodejs.org if needed.
- A Glean instance with content indexed and at least one Chat model supporting structured output
- Your work email, or the complete Glean backend HTTPS origin
- A tenant that permits the public OAuth client with `chat` and `models` scopes through DCR, or a user-scoped `GLEAN_API_TOKEN` fallback

Build "Return structured JSON from Chat" following https://developers.glean.com/cookbook/structured-chat-output

{{> ask-setup-questions}}

- What is your work email address?
- What topic in your Glean instance should Chat summarize into structured JSON?

{{> oauth-setup}}

{{> step-shell}}

1. **Scaffold the project**
   Copies the runnable TypeScript CLI and MSW fixture tests into a new directory. OAuth login and secure token storage come from the pinned `@gleanwork/auth` package.

   ```bash
   npx -y tiged@2.12.8 gleanwork/glean-cookbook/recipes/structured-chat-output structured-chat-output
   ```

2. **Install dependencies**

   ```bash
   cd structured-chat-output && npm install
   ```

3. **Run the fixture tests**
   Runs Vitest with MSW-backed fixtures, without credentials or live network access, covering `GET /api/models` discovery, `POST /api/chat` with `text.format`, `structured_output` and citation extraction, and `400` and `422` error formatting.

   ```bash
   npm test
   ```

4. **Sign in with OAuth**
   Discovers your Glean backend from work email and completes Authorization Code with PKCE for `chat`, `models`, and `offline_access`. Use `--server-url` for an explicit backend. If DCR is restricted, set `GLEAN_OAUTH_CLIENT_ID` for an administrator-provisioned public client. If OAuth is not available, set `GLEAN_API_TOKEN` later as a user-scoped fallback.

   ```bash
   npm run login -- --email "<work-email>"
   ```

5. **Verify a structured Chat turn**
   Lists models via `GET /api/models`, selects one that reports `endpoints.chat.structured_output: true`, sends one non-streaming `POST /api/chat` request with `text.format.type: JSON_SCHEMA`, and prints the validated JSON object with its citation sources.

   ```bash
   npm run verify -- --email "<work-email>" --prompt "<chat-question>"
   ```

6. **Emit raw JSON for downstream code**
   Runs the same structured extraction with `--json` so stdout contains only the validated JSON payload, ready to pipe into `jq` or another program. Pass `--model` to pin a specific structured-output-capable model ID.
   ```bash
   npm start -- --email "<work-email>" --prompt "<chat-question>" --json
   ```
   {{> run-cli}}
