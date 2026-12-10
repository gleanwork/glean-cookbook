import type { Glean } from '@gleanwork/api-client';
import type { PlatformModel } from '@gleanwork/api-client/models/components';
import type { StructuredOutputBridge } from './structured-output-shim.js';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;

export async function listStructuredOutputModels(
  client: Glean,
  bridge: StructuredOutputBridge,
): Promise<PlatformModel[]> {
  const eligible: PlatformModel[] = [];
  let cursor: string | undefined;

  for (let pageIndex = 0; pageIndex < MAX_PAGES; pageIndex += 1) {
    const page = await client.models.list(PAGE_SIZE, cursor);
    for (const model of page.results) {
      if (model.endpoints.chat && bridge.supportsStructuredOutput(model.id)) {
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
  bridge: StructuredOutputBridge,
  requestedModel?: string,
): Promise<PlatformModel> {
  const eligible = await listStructuredOutputModels(client, bridge);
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
