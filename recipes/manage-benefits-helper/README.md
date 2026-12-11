# Manage a Benefits Helper agent

Publish a Benefits Helper with tools, a citation skill, and a policy-checking subagent. Update its instructions without replacing its capabilities, then delete the demo. The Agents CRUD APIs are generally available.

Benefits Helper answers benefits questions and links to the policy behind each answer. It can ask which region applies, cite the source, and have Policy Checker review the answer. In this walkthrough you publish that definition, make one change in code, check it in Agent Builder, and delete the demo agent.

Each live run creates a new Benefits Helper and deletes only the agent ID returned by that run. Use a test instance. The offline tests need no credentials.

## Prerequisites

- Node.js 22.12.0 or newer
- A Glean test instance and permission to create, edit, and delete agents.
- The native Ask User Questions and Expert Search tools available in your test instance.

## Steps

1. **Copy the example**
   Copy the self-contained CLI and its tests.

   ```bash
   npx -y tiged@2.12.8 gleanwork/glean-cookbook/recipes/manage-benefits-helper manage-benefits-helper
   ```

2. **Install the pinned dependencies**
   Enter the copied directory once. Run the remaining commands there.

   ```bash
   cd manage-benefits-helper && npm ci
   ```

3. **Run the offline tests**
   Exercise the workflow with mocked HTTP responses. These tests do not access a tenant.

   ```bash
   npm test
   ```

4. **Choose a test instance**
   Use a sandbox where you can publish and delete agents. For non-interactive access, set GLEAN_SERVER_URL and GLEAN_API_TOKEN in your environment to the trusted backend HTTPS origin and a user-scoped token with agents:read and agents:write. Skip sign-in and omit --email when using these variables.

5. **Sign in to Glean**
   Authorize agents:read and agents:write with your work email. If discovery selects the wrong instance, use --server-url with your backend HTTPS origin instead of --email for login and subsequent commands.

   ```bash
   npm run login -- --email "<work-email>"
   ```

6. **Read the publish payload**
   Read the complete Builder-derived definition in `src/definition.ts`: the Ask User Questions and Expert Search tools, the `policy-citation` skill, the Policy Checker subagent, and the chat trigger. The video sends `draft: false` in its REST request. The pinned TypeScript SDK publishes on `agents.create` and has no `draft` field. Each run creates a new agent named Benefits Helper. Use the ID printed by the CLI to find that run in Builder.

7. **Publish and edit a Benefits Helper**
   Publish the Builder definition, then use the returned ID to read it back. The CLI shows Ask User Questions, Expert Search, the policy-citation skill, Policy Checker, Glean Search, and the chat trigger. PATCH adds one instruction: “Start each answer with the policy’s effective date, if stated.” Read the agent again to see the new sentence alongside the same capabilities. Finally, delete the demo and see `404 Agent not found` for its ID.

   ```bash
   npm start -- --email "<work-email>" --yes
   ```

8. **Run the disposable workflow**

   Run without pauses to verify a new demo copy, including cleanup. If you already ran the verification step, the workflow is identical; there is no need to run it twice.

   ```bash
   npm start -- --email "<work-email>" --yes
   ```

9. **Optional: inspect in your own terminal**

   Optional Builder inspection (your terminal only): append `--inspect` to the run command to start a fresh copy. At each prompt, check the instructions and capabilities in Builder, then press Enter. On interruption the CLI attempts to delete only its returned ID. If cleanup cannot finish, find the printed ID in Builder and delete that demo copy manually.

## Authentication

`npm run login -- --email <work-email>` runs `glean-auth login` from the pinned `@gleanwork/auth` package. It discovers your Glean backend from your work email and stores refreshable credentials outside the project; it does not write `.env`. Pass `--server-url` (or set `GLEAN_SERVER_URL`) to target an explicit backend. For non-interactive runs, set `GLEAN_API_TOKEN` to a user-scoped token as a fallback.
