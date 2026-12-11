import { starter, baseline, candidate } from './definition.js';
import {
  type Client,
  writerResponse,
  requireWriterState,
  readSnapshot,
  listVersions,
} from './versions.js';

export async function run(
  client: Client,
  log: (s: string) => void,
  pause: (message: string) => Promise<void>,
  cleanupAgent = false,
) {
  log(
    'Creating a new Release-Note Writer. If the create response is lost, inspect Builder before retrying.',
  );

  const { agent: created } = writerResponse.parse(
    await client.request('POST', [], { ...starter, draft: true }),
  );
  const id = created.agent_id;
  const versions = [id, 'versions'];
  log(
    `Created ${created.name} (${id}). Use this ID, not the name, to find this run.`,
  );

  try {
    requireWriterState(created, id, starter.instructions, true);

    const edit = writerResponse.parse(
      await client.request('PATCH', [id], {
        instructions: baseline.instructions,
        draft: true,
      }),
    ).agent;
    requireWriterState(edit, id, baseline.instructions, true);
    log(`Edited draft: ${edit.instructions}`);
    await pause('Inspect the edited draft before publishing.');

    const published = writerResponse.parse(
      await client.request('PATCH', [id], { draft: false }),
    ).agent;
    requireWriterState(published, id, baseline.instructions, false);
    log(`Published baseline: ${published.instructions}`);

    const save = async (display_name: string, agent: typeof starter) => {
      const response = await client.request('POST', versions, {
        display_name,
        agent,
      });
      const saved = readSnapshot(response, display_name, agent.instructions);
      return { display_name: saved.display_name, version_id: saved.version_id };
    };

    const older = await save('Component summaries', baseline);
    const newer = await save('Component summaries with impact', candidate);
    if (older.version_id === newer.version_id)
      throw new Error(
        'Both snapshots returned the same ID; cannot identify an older version to delete.',
      );

    const listed = await listVersions(client, versions, [newer, older]);
    log(
      `Saved versions (newest first): ${listed.map((v) => `${v.display_name} (${v.version_id})`).join(', ')}`,
    );

    const response = await client.request('GET', [
      ...versions,
      newer.version_id,
    ]);
    const version = readSnapshot(
      response,
      newer.display_name,
      candidate.instructions,
      newer.version_id,
    );
    log(
      `Saved snapshot (${version.display_name}): ${version.agent.instructions}`,
    );
    await pause(
      `Inspect both versions before deleting only ${older.display_name} (${older.version_id}).`,
    );

    await client.request('DELETE', [...versions, older.version_id]);
    const remaining = await listVersions(client, versions, [newer]);
    log(
      `Remaining snapshot: ${remaining.map((v) => v.display_name).join(', ')}`,
    );

    const { agent: live } = await client.sdk.agents.get(id);
    if (
      live.agent_id !== id ||
      live.name !== created.name ||
      live.instructions !== published.instructions
    )
      throw new Error(
        'The live writer no longer matches the published baseline.',
      );
    log(`Still published (${id}): ${live.instructions}`);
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
