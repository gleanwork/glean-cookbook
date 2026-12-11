# Draft, publish, and version a release-note writer

Draft and publish Release-Note Writer, save two named versions, then delete the older snapshot without changing the published instructions.

You want release notes to explain what changed for the user, but the live writer should keep grouping changes by component and citing each PR. Save the impact instruction as a version you can inspect without publishing it.

## Prerequisites

- Node.js 22.12.0 or newer
- A Glean test instance with Code Search and User Memory Tool available, and permission to create, edit, publish, and delete your own test agents.

## Steps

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

8. **Optional: inspect in your own terminal**

   Optional Builder inspection (your terminal only): append `--inspect` to the run command to start a fresh writer. Inspect the edited draft at the first prompt and both snapshots at the second, then press Enter to finish.

## What to look for

1. Create a draft with Code Search, User Memory Tool, the release-note-editor skill, Glean Search, and a chat trigger. PATCH its instructions with `draft: true` to group changes by component and include each PR number. Publish with a separate `{ "draft": false }` PATCH.
2. Save **Component summaries** as a complete definition. Save **Component summaries with impact** with one extra sentence in its instructions: “End each item with one sentence explaining what changed for the user.” Saving a snapshot does not publish it.
3. List the versions newest first and GET the newer snapshot by its returned ID. DELETE only the older ID (204, no body), list again to see only the newer version, then GET the agent: the published writer still uses the baseline. Version IDs are opaque, not sequence numbers.

The CLI uses the pinned Glean SDK for supported agent operations and authenticated Platform REST for draft writes and saved versions. OAuth credentials come from `@gleanwork/auth`; a user-scoped token is an alternative. No agent runs or release notes are produced.
