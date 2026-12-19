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

Use nonsecret inputs the user already supplied. Ask only for missing information needed by the
selected recipe path, resolving dependent choices before continuing. Do not request credential
values in conversation; use the recipe's documented secure sign-in or secret-entry path. Required
questions for this recipe are:

- What is your work email address?
- What topic in your Glean instance should Chat summarize into structured JSON?

Follow the selected authentication path. If OAuth is selected, run the recipe's shipped login
command with its declared scopes. If the documented token path is selected, skip OAuth login
and use that path's declared secure configuration. Keep sign-in and secret entry user-controlled.
Do not implement or alter OAuth while setting up the recipe, and do not silently substitute a
path when the documented one fails.

### Run the commands in order

Run the step commands in one shell session, starting in the directory where the project should be
created. A `cd` in one step still applies to later steps, so do not repeat it. If your tool starts
each command in a fresh process, run each later command from the directory the earlier `cd` entered.
A step marked (new terminal) runs while an earlier step keeps running: start it in a new shell in
the starting directory, and run the steps after it in that shell.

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
   Run the command in this chat and report its concise result rather than reproducing routine install
   or debug output. Do not invent a browser URL. Then give the first verification action.
