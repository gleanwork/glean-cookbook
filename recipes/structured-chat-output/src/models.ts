import type { Glean } from '@gleanwork/api-client';
import type { PlatformModel } from '@gleanwork/api-client/models/components';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;

// GET /api/models is a beta endpoint and requires X-Glean-Include-Experimental: true.
const BETA_REQUEST_OPTIONS = {
  headers: { 'X-Glean-Include-Experimental': 'true' },
} as const;

export async function listStructuredOutputModels(
  client: Glean,
): Promise<PlatformModel[]> {
  const eligible: PlatformModel[] = [];
  let cursor: string | undefined;

  for (let pageIndex = 0; pageIndex < MAX_PAGES; pageIndex += 1) {
    const page = await client.models.list(
      PAGE_SIZE,
      cursor,
      BETA_REQUEST_OPTIONS,
    );
    for (const model of page.results) {
      if (model.endpoints.chat?.structured_output === true) {
        eligible.push(model);
      }
    }
    if (!page.has_more || !page.next_cursor) break;
    cursor = page.next_cursor;
  }

  return eligible;
}

export async function selectStructuredOutputModel(
  client: Glean,
  requestedModel?: string,
): Promise<PlatformModel> {
  const eligible = await listStructuredOutputModels(client);
  const firstEligible = eligible[0];
  if (!firstEligible) {
    throw new Error(
      'No Chat model in GET /api/models reports endpoints.chat.structured_output: true for this caller.',
    );
  }

  if (requestedModel) {
    const match = eligible.find((model) => model.id === requestedModel);
    if (!match) {
      const available = eligible.map((model) => model.id).join(', ');
      throw new Error(
        `Model "${requestedModel}" does not report endpoints.chat.structured_output: true. Available models: ${available}`,
      );
    }
    return match;
  }

  return firstEligible;
}
