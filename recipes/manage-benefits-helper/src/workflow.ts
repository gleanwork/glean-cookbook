import { randomUUID } from 'node:crypto';
import type { Glean } from '@gleanwork/api-client';
import type { PlatformAgent } from '@gleanwork/api-client/models/components';
import { PlatformProblemDetailError } from '@gleanwork/api-client/models/errors';
import { definition } from './definition.js';
import { verifyPublished, verifyEdit } from './readback.js';

export const effectiveDate =
  'Start each answer with the policy’s effective date, if stated.';

export async function run(
  client: Glean,
  log: (s: string) => void,
  pause: (message: string) => Promise<void>,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  const name = `Benefits Helper ${randomUUID().slice(0, 8)}`;
  const publish = { ...definition, name };
  log(
    `Creating ${name}. If the response is lost, inspect Builder before trying again.`,
  );
  log(`POST /api/agents\n${JSON.stringify(publish, null, 2)}`);
  const { agent } = await client.agents.create(publish);
  const id = agent.agent_id;
  if (!id || agent.name !== name)
    throw new Error(
      'Unexpected create response; inspect Builder before retrying.',
    );
  const path = `/api/agents/${encodeURIComponent(id)}`;
  log(`201 Created: ${name} (${id})`);
  log(
    `If cleanup is interrupted, open Builder and delete only the demo with ID ${id}.`,
  );
  try {
    signal?.throwIfAborted();
    const { agent: before } = await client.agents.get(id);
    verifyPublished(before, publish, id);
    log(
      `GET ${path} → 200 OK\nInstructions: ${before.instructions}\n${showCapabilities(before)}`,
    );
    await pause(
      `Open ${name} in Builder and compare Instructions and Capabilities.`,
    );

    signal?.throwIfAborted();
    const patch = { instructions: `${publish.instructions} ${effectiveDate}` };
    await client.agents.update(patch, id);
    log(`PATCH ${path} → 200 OK\n${JSON.stringify(patch, null, 2)}`);
    const { agent: after } = await client.agents.get(id);
    verifyEdit(before, after, patch.instructions);
    log(
      `GET ${path} → 200 OK\nUpdated instructions: ${after.instructions}\n${showCapabilities(after)}`,
    );
    signal?.throwIfAborted();
    await pause('Refresh Builder and check the new sentence before deletion.');
  } finally {
    try {
      await client.agents.delete(id);
      log(`DELETE ${path} → 204 No Content`);
    } catch (error) {
      throw new Error(
        `Could not confirm deletion of ${name} (${id}). If it still exists in Builder, manually delete only that ID.`,
        { cause: error },
      );
    }
  }
  try {
    await client.agents.get(id);
  } catch (error) {
    if (!(
      error instanceof PlatformProblemDetailError &&
      error.status === 404 &&
      error.code === 'resource_not_found' &&
      error.detail.toLowerCase() === 'agent not found'
    ))
      throw error;
    log(`GET ${path} → 404 Agent not found. Cleanup verified.`);
    return;
  }
  throw new Error(`Agent ${id} is still readable after deletion.`);
}

function showCapabilities(agent: PlatformAgent) {
  return [
    `Tools: ${agent.tools?.flatMap((provider) => provider.selected_tools?.map((t) => t.display_name) ?? []).join(', ')}`,
    `Skills: ${agent.skills?.map((s) => s.display_name).join(', ')}`,
    `Subagents: ${agent.subagents?.map((s) => s.name).join(', ')}`,
    `Glean Search: ${agent.glean_search_config ? 'enabled' : 'disabled'}; trigger: ${agent.trigger?.type}`,
  ].join('\n');
}
