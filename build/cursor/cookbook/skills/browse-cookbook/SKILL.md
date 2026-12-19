---
name: browse-cookbook
description: Use when the user asks what Glean cookbook recipes exist, wants to browse or pick a recipe to build, or asks "what can I build with Glean" — lists the available recipes and points to the matching /cookbook:{recipe-id} command.
---

# Browse the Glean cookbook

Each recipe below has a matching slash command, `/cookbook:{recipe-id}`, that guides the build
against the user's own Glean instance. Use available authorized tools to follow the selected
recipe. Hand off only actions requiring the user, such as sign-in, cookie SSO, or unavailable
host controls. If the user names a use case rather than a recipe id (e.g.
"a Q&A page" or "an onboarding flow"), match it to the closest recipe from the list and confirm
before running its command. Full write-ups live at
[developers.glean.com/cookbook](https://developers.glean.com/cookbook).

<!-- pluginpack-generated:recipes:start -->

- **Batch retrieve documents** (`/cookbook:batch-retrieve-documents`) — Retrieve up to 100 indexed documents you can open in Glean, mixing document IDs and URLs. Documents Glean does not return are listed under warnings.
- **Draft, publish, and version a release-note writer** (`/cookbook:compare-release-note-versions`) — Draft and publish Release-Note Writer, save two named versions, then delete the older snapshot without changing the published instructions.
- **Customer 360: an account page built from your own content** (`/cookbook:customer-360`) — One page per account — status, risks, and a drill-in chat — assembled from whatever your instance already knows about that customer. No CRM export, no separate index.
- **Trigger a customer meeting prep request** (`/cookbook:customer-meeting-prep-trigger`) — Register a calendar Trigger through the Platform Triggers API and deliver one signed event to a small receiver that prints a customer-meeting prep request.
- **Embed search & chat in an internal app** (`/cookbook:embed-search-chat`) — Put permission-aware Glean search and chat directly inside an internal app with the Web SDK, so your team gets answers where they already work.
- **Approve an agent action from a CLI** (`/cookbook:human-in-the-loop-agent`) — Start a durable agent run from TypeScript, see the exact tool call it wants to make, and approve or reject it before it happens. The agent only sends you a Slack DM.
- **Import a skill from GitHub** (`/cookbook:import-skill-from-github`) — Preview a public GitHub skill on a branch URL with the official TypeScript API client, import the selected URL, sync that captured skill, confirm it with get and list, then delete only IDs this run created.
- **Manage a Benefits Helper agent** (`/cookbook:manage-benefits-helper`) — Publish a Benefits Helper with tools, a citation skill, and a policy-checking subagent. Update its instructions without replacing its capabilities, then delete the demo. The Agents CRUD APIs are generally available.
- **Build an IT helpdesk page in Lovable** (`/cookbook:no-code-it-helpdesk-lovable`) — Paste a prompt into Lovable to get a private page that answers common IT questions from your Glean docs.
- **Build a PTO lookup page in Replit** (`/cookbook:no-code-pto-lookup-replit`) — Paste a prompt into Replit Agent to get a private page that answers PTO and benefits questions from your Glean docs.
- **Onboarding Hub: a day-one checklist grounded in your own docs** (`/cookbook:onboarding-hub`) — A guided first-week hub for new hires: a checklist with progress, and every step able to answer itself from your own onboarding content.
- **On-call Copilot** (`/cookbook:oncall-copilot`) — An on-call dashboard that takes an alarm to a proposed action and puts a person in front of that action. It names a cause only when a past incident backs it, turns away an approver who is neither on call nor the service owner, and escalates instead of approving itself when nobody answers. It runs on recorded incidents, so you can watch it refuse things before connecting it to anything.
- **Retrieve a document by URL** (`/cookbook:retrieve-document-by-url`) — Retrieve one indexed document you can open in Glean by its URL, then retrieve that same document by the document ID printed in the first response.
- **Answer an RFP or security questionnaire** (`/cookbook:rfp-responder`) — A review app that drafts cited answers to an RFP or security questionnaire, leaves unsupported questions blank, and requires a person to approve each answer. It starts with recorded Chat responses, so you can inspect its refusal paths before connecting it to Glean.
- **Search Glean with discovered filters** (`/cookbook:search-with-discovered-filters`) — Use the official TypeScript API client to search across all of your Glean content by default, or discover datasources and common filter fields before applying an explicit selection to permission-aware Platform Search.
- **Publish a versioned skill bundle** (`/cookbook:skill-publishing-pipeline`) — After a first persist, prove name-based version supersession, retrieve a specific version, stage downloaded bytes in a bounded zip sandbox, and delete only the run-owned skill.
- **Stream a cited Chat response** (`/cookbook:streaming-chat-with-citations`) — Use the modern Platform Chat API to send a permission-aware question, continue the conversation, and read server-sent events with the official TypeScript API client's `createStream` `EventStream`.
- **Return structured JSON from Chat** (`/cookbook:structured-chat-output`) — Use the Platform Chat API to discover a structured-output-capable model, constrain a non-streaming Chat response to a JSON Schema, and read typed JSON alongside source citations.
- **Triage one support issue with a Glean Agent** (`/cookbook:triage-support-issue`) — Give a published support-triage Agent one issue URL or description and get an evidence-backed summary, next diagnostic step, and customer-safe response.
- **Validate skill publishing** (`/cookbook:validate-and-publish-skill`) — Validate a local SKILL.md, test publishing and retrieval in Glean, confirm the downloaded file matches, and delete the test skill.

<!-- pluginpack-generated:recipes:end -->
