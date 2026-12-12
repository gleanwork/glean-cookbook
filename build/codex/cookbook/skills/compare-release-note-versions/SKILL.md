---
name: compare-release-note-versions
description: 'Draft and publish Release-Note Writer, save two named versions, then delete the older snapshot without changing the published instructions.'
disable-model-invocation: true
---

## Before you start

- Node.js 22.12.0 or newer
- A Glean test instance with Code Search and User Memory Tool available, and permission to create, edit, publish, and delete your own test agents.

Build "Draft, publish, and version a release-note writer" following https://developers.glean.com/cookbook/compare-release-note-versions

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
   npx -y tiged@2.12.8 gleanwork/glean-cookbook/recipes/compare-release-note-versions compare-release-note-versions
   ```

2. **Install the pinned dependencies**
   Enter the copied directory once. Run the remaining commands there.

   ```bash
   cd compare-release-note-versions && npm ci
   ```

3. **Run the offline tests**
   Exercise the workflow with mocked HTTP responses. These tests do not access a tenant.

   ```bash
   npm test
   ```

4. **Choose a test instance**
   Use a trusted sandbox where you can publish a new writer. For non-interactive access, set GLEAN_SERVER_URL to the backend HTTPS origin and GLEAN_API_TOKEN to a user-scoped token with agents:read and agents:write. With both variables set, skip sign-in and omit --email and its value from the commands below.

5. **Sign in to Glean**
   Authorize agents:read and agents:write with your work email. If discovery selects the wrong instance, use --server-url with your backend HTTPS origin instead of --email for login and subsequent commands.

   ```bash
   npm run login -- --email "<work-email>"
   ```

6. **Try drafts and versions on a disposable writer**
   Publish a draft that groups changes by component and cites each PR. Save two snapshots, adding a user-impact sentence only to the second. The CLI prints the saved instructions and the still-published baseline so you can see the difference. It deletes the older snapshot, then --cleanup-agent removes this test writer. If creation times out, inspect Builder before trying again.

   ```bash
   npm start -- --email "<work-email>" --yes --cleanup-agent
   ```

7. **Keep a published writer and its newer snapshot**
   Run without pauses to publish a fresh writer, delete the older snapshot, and retain the writer and Component summaries with impact. To remove them later, delete only the returned agent ID in your sandbox.

   ```bash
   npm start -- --email "<work-email>" --yes
   ```

   Run the command in this chat and report its concise result rather than reproducing routine install
   or debug output. Do not invent a browser URL. Then give the first verification action.

8. **Optional: inspect in your own terminal**
   Optional Builder inspection (your terminal only): append `--inspect` to the run command to start a fresh writer. Inspect the edited draft at the first prompt and both snapshots at the second, then press Enter to finish.
