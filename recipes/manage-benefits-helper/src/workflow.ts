import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import type { Glean } from '@gleanwork/api-client';
import { PlatformProblemDetailError } from '@gleanwork/api-client/models/errors';
import { definition } from './definition.js';

export const effectiveDate =
  'Start each answer with the policy’s effective date, if stated.';

export async function run(
  client: Glean,
  log: (s: string) => void,
  pause: (message: string) => Promise<void>,
) {
  const name = `Benefits Helper ${randomUUID().slice(0, 8)}`;
  log(
    `Creating ${name}. If the response is lost, inspect Builder before trying again.`,
  );
  const publish = { ...definition, name };
  log(`POST /api/agents\n${JSON.stringify(publish, null, 2)}`);
  const { agent } = await client.agents.create(publish);
  const id = agent.agent_id;
  assert.ok(
    id && agent.name === name,
    'Unexpected create response; inspect Builder before retrying.',
  );
  const path = `/api/agents/${encodeURIComponent(id)}`;
  log(`201 Created: ${name} (${id})`);
  try {
    const { agent: before } = await client.agents.get(id);
    assert.equal(before.agent_id, id);
    assert.equal(before.instructions, definition.instructions);
    log(`GET ${path} → 200 OK\nInstructions: ${before.instructions}`);
    log(
      `Capabilities: ${JSON.stringify({ tools: before.tools, skills: before.skills, subagents: before.subagents })}`,
    );
    await pause(
      `Open ${name} in Builder and compare Instructions and Capabilities.`,
    );
    const instructions = before.instructions + ' ' + effectiveDate;
    const patch = { instructions };
    await client.agents.update(patch, id);
    log(`PATCH ${path} → 200 OK\n${JSON.stringify(patch, null, 2)}`);
    const { agent: after } = await client.agents.get(id);
    assert.equal(after.agent_id, id);
    assert.equal(after.instructions, instructions);
    for (const field of ['tools', 'skills', 'subagents'] as const)
      assert.deepEqual(after[field], before[field]);
    log(
      `GET ${path} → 200 OK\nUpdated instructions: ${after.instructions}\nTools, skills and subagents are unchanged.`,
    );
    await pause('Refresh Builder and check the new sentence before deletion.');
  } finally {
    try {
      await client.agents.delete(id);
      log(`DELETE ${path} → 204 No Content`);
    } catch (error) {
      throw new Error(
        `Could not confirm deletion of ${name} (${id}). Check this ID in Builder. ${error instanceof Error ? error.message : ''}`,
      );
    }
  }
  await assert.rejects(
    client.agents.get(id),
    (error: unknown) =>
      error instanceof PlatformProblemDetailError &&
      error.status === 404 &&
      error.code === 'resource_not_found' &&
      error.detail.toLowerCase() === 'agent not found',
  );
  log(`GET ${path} → 404 Agent not found. Cleanup verified.`);
}
