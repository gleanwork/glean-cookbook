import assert from 'node:assert/strict';
import { z } from 'zod';
import type { createGleanClient } from './client.js';
import { starter, baseline, candidate } from './definition.js';

const writer = z.object({ name: z.string(), instructions: z.string() });
const agent = z.object({
  agent: writer.extend({
    agent_id: z.string().min(1),
    is_draft: z.boolean().optional(),
  }),
});
const summary = z.object({
  version_id: z.string().min(1),
  display_name: z.string(),
});
const snapshot = z.object({ version: summary.extend({ agent: writer }) });
const page = z.object({
  results: summary.array(),
  has_more: z.boolean(),
  next_cursor: z.string().nullish(),
});
type Client = Awaited<ReturnType<typeof createGleanClient>>;

async function listVersions(client: Client, path: string[]) {
  const rows: z.infer<typeof summary>[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (;;) {
    const result = page.parse(
      await client.request('GET', path, undefined, cursor),
    );
    rows.push(...result.results);
    if (!result.has_more) return rows;
    assert.ok(
      result.next_cursor && !seen.has(result.next_cursor),
      'Invalid version pagination cursor.',
    );
    cursor = result.next_cursor;
    seen.add(cursor);
  }
}

export async function run(
  client: Client,
  log: (s: string) => void,
  pause: (message: string) => Promise<void>,
  cleanupAgent = false,
) {
  log(
    'Creating a new Release-Note Writer. If the create response is lost, inspect Builder before retrying.',
  );
  const created = agent.parse(
    await client.request('POST', [], { ...starter, draft: true }),
  ).agent;
  assert.equal(created.name, starter.name);
  const id = created.agent_id;
  const versions = [id, 'versions'];
  log(
    `Created ${created.name} (${id}). Use this ID, not the name, to find this run.`,
  );
  try {
    assert.equal(created.is_draft, true, 'Create did not return a draft.');
    assert.equal(created.instructions, starter.instructions);
    const edit = agent.parse(
      await client.request('PATCH', [id], {
        instructions: baseline.instructions,
        draft: true,
      }),
    ).agent;
    assert.equal(edit.agent_id, id);
    assert.equal(edit.is_draft, true);
    assert.equal(edit.instructions, baseline.instructions);
    log(`Draft instructions: ${edit.instructions}`);
    await pause('Inspect the edited draft before publishing.');

    const published = agent.parse(
      await client.request('PATCH', [id], { draft: false }),
    ).agent;
    assert.equal(published.agent_id, id);
    assert.notEqual(published.is_draft, true);
    assert.equal(published.instructions, baseline.instructions);
    log(`Published the component-summary baseline (${id}).`);

    // Save full definitions. Omitted fields are not inherited from the live agent.
    const save = async (display_name: string, definition: typeof starter) => {
      const { version } = snapshot.parse(
        await client.request('POST', versions, {
          display_name,
          agent: definition,
        }),
      );
      assert.equal(version.display_name, display_name);
      assert.equal(version.agent.name, definition.name);
      assert.equal(version.agent.instructions, definition.instructions);
      return { display_name, version_id: version.version_id };
    };
    const older = await save('Component summaries', baseline);
    const newer = await save('Component summaries with impact', candidate);
    assert.notEqual(older.version_id, newer.version_id);
    const listed = await listVersions(client, versions);
    assert.deepEqual(
      listed,
      [newer, older],
      'Expected only the two new snapshots, newest first.',
    );
    log(
      `Saved versions (newest first): ${listed.map((v) => `${v.display_name} (${v.version_id})`).join(', ')}`,
    );

    const { version } = snapshot.parse(
      await client.request('GET', [...versions, newer.version_id]),
    );
    assert.equal(version.version_id, newer.version_id);
    assert.equal(version.display_name, newer.display_name);
    assert.equal(version.agent.name, starter.name);
    assert.equal(version.agent.instructions, candidate.instructions);
    log(`Newer snapshot: ${version.agent.instructions}`);
    await pause(
      `Inspect both versions before deleting only ${older.display_name} (${older.version_id}).`,
    );

    await client.request('DELETE', [...versions, older.version_id]);
    assert.deepEqual(
      await listVersions(client, versions),
      [newer],
      'Expected only the newer snapshot after deletion.',
    );
    const { agent: live } = await client.sdk.agents.get(id);
    assert.equal(live.agent_id, id);
    assert.equal(live.name, starter.name);
    assert.equal(
      live.instructions,
      published.instructions,
      'The live instructions changed.',
    );
    log(
      `Only ${newer.display_name} (${newer.version_id}) remains saved. Live instructions are unchanged: ${live.instructions}`,
    );
  } finally {
    if (cleanupAgent) {
      log(
        `Cleanup requested: deleting only this run’s agent (${id}). If deletion fails, check that ID in Builder.`,
      );
      await client.sdk.agents.delete(id);
      log(`Deleted verification agent ${id}.`);
    }
  }
}
