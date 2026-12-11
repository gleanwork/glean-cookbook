import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import type { Glean } from '@gleanwork/api-client';
import { PlatformProblemDetailError } from '@gleanwork/api-client/models/errors';
import { definition } from './definition.js';

export const effectiveDate =
  'Start each answer with the policy’s effective date, if stated.';

// Compare the submitted JSON, allowing the server to add fields (e.g. subagent_id).
function assertSaved(actual: unknown, expected: unknown, path = 'agent'): void {
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), path);
    assert.equal(actual.length, expected.length, path);
    expected.forEach((value: unknown, i) =>
      assertSaved(actual[i], value, `${path}[${i}]`),
    );
  } else if (expected !== null && typeof expected === 'object') {
    assert.ok(
      actual !== null && typeof actual === 'object' && !Array.isArray(actual),
      path,
    );
    // In this definition, {} enables unrestricted Glean Search. Empty lists
    // returned by the server are equivalent; populated restrictions are not.
    if (
      path.endsWith('.glean_search_config') &&
      !Object.keys(expected).length
    ) {
      assert.ok(
        Object.values(actual).every(
          (v: unknown) => v === undefined || (Array.isArray(v) && !v.length),
        ),
        path,
      );
    }
    for (const [key, value] of Object.entries(expected)) {
      assertSaved(
        (actual as Record<string, unknown>)[key],
        value,
        `${path}.${key}`,
      );
    }
  } else {
    assert.deepEqual(actual, expected, path);
  }
}

// A fresh GET may carry new audit metadata. All definition fields must survive PATCH.
function unchangedFields(
  agent: Awaited<ReturnType<Glean['agents']['get']>>['agent'],
) {
  return Object.fromEntries(
    Object.entries(agent).filter(
      ([key]) =>
        !['instructions', 'metadata', 'updated_at', 'updated_by'].includes(key),
    ),
  );
}

export async function run(
  client: Glean,
  log: (s: string) => void,
  pause: (message: string) => Promise<void>,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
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
  log(
    `If cleanup is interrupted, open Builder and delete only the demo with ID ${id}.`,
  );
  try {
    signal?.throwIfAborted();
    const { agent: before } = await client.agents.get(id);
    assert.equal(before.agent_id, id);
    assertSaved(before, publish);
    log(`GET ${path} → 200 OK\nInstructions: ${before.instructions}`);
    log(
      `Capabilities: ${JSON.stringify({ tools: before.tools, skills: before.skills, subagents: before.subagents })}`,
    );
    await pause(
      `Open ${name} in Builder and compare Instructions and Capabilities.`,
    );
    signal?.throwIfAborted();
    const instructions = publish.instructions + ' ' + effectiveDate;
    const patch = { instructions };
    await client.agents.update(patch, id);
    log(`PATCH ${path} → 200 OK\n${JSON.stringify(patch, null, 2)}`);
    const { agent: after } = await client.agents.get(id);
    assert.equal(after.agent_id, id);
    assert.equal(after.instructions, instructions);
    assert.deepEqual(
      unchangedFields(after),
      unchangedFields(before),
      'PATCH changed fields other than instructions.',
    );
    log(
      `GET ${path} → 200 OK\nUpdated instructions: ${after.instructions}\nTools, skills and subagents are unchanged.`,
    );
    signal?.throwIfAborted();
    await pause('Refresh Builder and check the new sentence before deletion.');
  } finally {
    try {
      await client.agents.delete(id);
      log(`DELETE ${path} → 204 No Content`);
    } catch (error) {
      throw new Error(
        `Could not confirm deletion of ${name} (${id}). If it still exists in Builder, manually delete only that ID. ${error instanceof Error ? error.message : ''}`,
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
