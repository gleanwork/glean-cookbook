import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { createGleanClient } from './client.js';
import { starter } from './definition.js';

export type Client = Awaited<ReturnType<typeof createGleanClient>>;

const writer = z.object({
  name: z.literal(starter.name),
  instructions: z.string(),
});

export const writerResponse = z.object({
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

type Summary = z.infer<typeof summary>;

export function requireWriterState(
  agent: z.infer<typeof writerResponse>['agent'],
  id: string,
  instructions: string,
  draft: boolean,
) {
  if (
    agent.agent_id !== id ||
    agent.instructions !== instructions ||
    (agent.is_draft ?? false) !== draft
  )
    throw new Error(
      `The API did not return the expected ${draft ? 'draft' : 'published'} writer for ${id}.`,
    );
}

export function readSnapshot(
  response: unknown,
  displayName: string,
  instructions: string,
  id?: string,
) {
  const { version } = snapshot.parse(response);

  if (
    version.display_name !== displayName ||
    version.agent.instructions !== instructions ||
    (id !== undefined && version.version_id !== id)
  )
    throw new Error(
      `The API returned a different snapshot than ${displayName}.`,
    );

  return version;
}

export async function listVersions(
  client: Client,
  path: string[],
  expected: Summary[],
) {
  const rows: Summary[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;

  for (;;) {
    const result = page.parse(
      await client.request('GET', path, undefined, cursor),
    );
    rows.push(...result.results);
    if (!result.has_more) break;
    if (!result.next_cursor || seen.has(result.next_cursor))
      throw new Error('Invalid version pagination cursor.');
    cursor = result.next_cursor;
    seen.add(cursor);
  }

  if (!isDeepStrictEqual(rows, expected))
    throw new Error(
      'The saved versions differ from the expected list; check this writer in Builder.',
    );

  return rows;
}
