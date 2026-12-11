import assert from 'node:assert/strict';
import type { PlatformAgent } from '@gleanwork/api-client/models/components';
import type { definition } from './definition.js';

type Definition = typeof definition;

function searchScope(config: PlatformAgent['glean_search_config']) {
  return (
    config &&
    Object.fromEntries(
      Object.entries(config).filter(
        ([, value]) =>
          value !== undefined && !(Array.isArray(value) && value.length === 0),
      ),
    )
  );
}

export function verifyPublished(
  saved: PlatformAgent,
  sent: Definition,
  id: string,
) {
  assert.equal(saved.agent_id, id);
  const fields = {
    ...saved,
    skills: saved.skills?.map(({ display_name, main_content }) => ({
      display_name,
      main_content,
    })),
    subagents: saved.subagents?.map(
      ({ name, description, instructions, glean_search_config }) => ({
        name,
        description,
        instructions,
        glean_search_config: searchScope(glean_search_config),
      }),
    ),
    glean_search_config: searchScope(saved.glean_search_config),
    trigger: saved.trigger && { type: saved.trigger.type },
  };

  for (const key of Object.keys(sent) as (keyof Definition)[])
    assert.deepEqual(
      fields[key],
      sent[key],
      `agent.${key} differs from the submitted definition`,
    );
}

export function verifyEdit(
  before: PlatformAgent,
  after: PlatformAgent,
  instructions: string,
) {
  const unchanged = (agent: PlatformAgent) => ({
    ...agent,
    instructions: undefined,
    metadata: undefined,
    updated_at: undefined,
    updated_by: undefined,
  });

  assert.equal(
    after.instructions,
    instructions,
    'The instruction edit was not saved.',
  );
  assert.deepEqual(
    unchanged(after),
    unchanged(before),
    'PATCH changed fields other than instructions.',
  );
}
