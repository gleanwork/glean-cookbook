# Manage a Benefits Helper agent

Publish a Benefits Helper, revise how it cites policy dates, and verify that deleting the demo agent makes its ID return 404. The Agents CRUD APIs are generally available.

Each live run creates and deletes a uniquely named agent. Use a test instance. The offline tests need no credentials.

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

6. **Verify one disposable run**
   Every run publishes a new, uniquely named demo agent and deletes only the ID returned by that create call. Do not retry an uncertain create blindly; check Builder first. No command accepts an existing agent ID. The first GET returns the original instructions. A PATCH sends only instructions. The next GET returns the new sentence. After DELETE, the same ID returns the agent-not-found problem.

   ```bash
   npm start -- --email "<work-email>" --yes
   ```

7. **Inspect the change in Builder**
   Run another disposable example in an interactive terminal. Open the printed agent name in Builder. Compare Instructions and Capabilities with the first GET, press Enter to patch, refresh Builder, then press Enter again to delete the demo agent.
   ```bash
   npm start -- --email "<work-email>" --yes --inspect
   ```

## Authentication

`npm run login -- --email <work-email>` runs `glean-auth login` from the pinned `@gleanwork/auth` package. It discovers your Glean backend from your work email and stores refreshable credentials outside the project; it does not write `.env`. Pass `--server-url` (or set `GLEAN_SERVER_URL`) to target an explicit backend. For non-interactive runs, set `GLEAN_API_TOKEN` to a user-scoped token as a fallback.
