import type { ChatJsonSchemaFormat } from './structured-output-shim.js';

export interface TopicSummary {
  topic: string;
  summary: string;
  key_points: string[];
  owner: string | null;
  needs_follow_up: boolean;
}

/**
 * Dialect-compliant JSON Schema for POST /api/chat `text.format`:
 * - Root `type: "object"` with `additionalProperties: false`
 * - Every property declared in `required`
 * - OpenAPI 3.0 `nullable: true` instead of JSON Schema type arrays
 */
export const TOPIC_SUMMARY_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['topic', 'summary', 'key_points', 'owner', 'needs_follow_up'],
  properties: {
    topic: {
      type: 'string',
      description: 'Short label for the topic answered.',
    },
    summary: {
      type: 'string',
      description: 'Concise factual summary grounded in retrieved documents.',
    },
    key_points: {
      type: 'array',
      description: 'Key factual takeaways from the retrieved documents.',
      items: {
        type: 'string',
      },
    },
    owner: {
      type: 'string',
      nullable: true,
      description:
        'Owning team or person if stated in the retrieved documents; null otherwise.',
    },
    needs_follow_up: {
      type: 'boolean',
      description:
        'True when the retrieved documents leave open questions or require follow-up.',
    },
  },
};

export const TOPIC_SUMMARY_FORMAT: ChatJsonSchemaFormat = {
  type: 'JSON_SCHEMA',
  name: 'topic_summary',
  description: 'Structured summary of a company topic grounded in Glean.',
  schema: TOPIC_SUMMARY_SCHEMA,
  strict: true,
};
