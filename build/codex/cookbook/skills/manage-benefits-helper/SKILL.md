---
name: manage-benefits-helper
description: 'Publish a Benefits Helper with tools, a citation skill, and a policy-checking subagent. Update its instructions without replacing its capabilities, then delete the demo. The Agents CRUD APIs are generally available.'
disable-model-invocation: true
---

## Before you start

- Node.js 22.12.0 or newer
- A Glean test instance and permission to create, edit, and delete agents.
- The native Ask User Questions and Expert Search tools available in your test instance.

Build "Manage a Benefits Helper agent" following https://developers.glean.com/cookbook/manage-benefits-helper

Use nonsecret inputs the user already supplied. Ask only for missing information needed by the
selected recipe path, resolving dependent choices before continuing. Do not request credential
values in conversation; use the recipe's documented secure sign-in or secret-entry path. Required
questions for this recipe are:

- What is your work email address?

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

   Run the command in this chat and report its concise result rather than reproducing routine install
   or debug output. Do not invent a browser URL. Then give the first verification action.

9. **Optional: inspect in your own terminal**
   Optional Builder inspection (your terminal only): append `--inspect` to the run command to start a fresh copy. At each prompt, check the instructions and capabilities in Builder, then press Enter. On interruption the CLI attempts to delete only its returned ID. If cleanup cannot finish, find the printed ID in Builder and delete that demo copy manually.
