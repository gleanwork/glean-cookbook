import type { PlatformChatCompletedResponse } from '@gleanwork/api-client/models/components';
import { createGleanClient, type GleanClientTarget } from './client.js';
import { selectStructuredOutputModel } from './models.js';
import { TOPIC_SUMMARY_FORMAT } from './schema.js';

export interface OutputTarget {
  write(chunk: string): unknown;
}

export interface StructuredChatOptions extends GleanClientTarget {
  json?: boolean;
  model?: string;
  prompt: string;
}

export interface CitationSource {
  title?: string;
  url?: string;
  snippet?: string;
}

export interface StructuredChatResult {
  model: string;
  structuredOutput: Record<string, unknown>;
  citations: CitationSource[];
}

function extractStructuredOutput(
  response: PlatformChatCompletedResponse,
): Record<string, unknown> | undefined {
  for (const message of response.output) {
    if (message.type !== 'MESSAGE' || message.role !== 'ASSISTANT') continue;
    for (const content of message.content) {
      if (content.type === 'OUTPUT_TEXT' && content.structured_output) {
        return content.structured_output;
      }
    }
  }
  return undefined;
}

function extractCitations(
  response: PlatformChatCompletedResponse,
): CitationSource[] {
  const citations: CitationSource[] = [];
  const seen = new Set<string>();

  for (const message of response.output) {
    for (const content of message.content) {
      for (const annotation of content.annotations ?? []) {
        const snippet = (annotation.snippets ?? [])
          .map((item) => item.text.trim())
          .filter(Boolean)
          .join(' ');
        for (const source of annotation.sources) {
          const title =
            'title' in source && typeof source.title === 'string'
              ? source.title
              : undefined;
          const url =
            'url' in source && typeof source.url === 'string'
              ? source.url
              : undefined;
          const key = url ?? title ?? source.type;
          if (seen.has(key)) continue;
          seen.add(key);
          citations.push({
            ...(title ? { title } : {}),
            ...(url ? { url } : {}),
            ...(snippet ? { snippet } : {}),
          });
        }
      }
    }
  }

  return citations;
}

function formatCitations(citations: CitationSource[]): string {
  if (citations.length === 0) return '';
  let text = '\nSources:\n';
  for (const [index, citation] of citations.entries()) {
    text += `  ${index + 1}. ${citation.title ?? citation.url ?? 'Source'}\n`;
    if (citation.url) text += `     ${citation.url}\n`;
    if (citation.snippet) text += `     ${citation.snippet}\n`;
  }
  return text;
}

export async function runStructuredChat(
  {
    email,
    json,
    model: requestedModel,
    prompt,
    serverUrl,
  }: StructuredChatOptions,
  target: OutputTarget = process.stdout,
): Promise<StructuredChatResult> {
  const client = await createGleanClient({ email, serverUrl });
  const selectedModel = await selectStructuredOutputModel(
    client,
    requestedModel,
  );

  const response = await client.chat.create({
    input: prompt,
    model: selectedModel.id,
    store: false,
    text: {
      format: TOPIC_SUMMARY_FORMAT,
    },
  });

  const parsed = extractStructuredOutput(response);
  if (!parsed) {
    throw new Error(
      'Platform Chat completed without a structured_output object in the response.',
    );
  }

  const citations = extractCitations(response);
  if (json) {
    target.write(`${JSON.stringify(parsed, null, 2)}\n`);
  } else {
    target.write(
      `Model: ${selectedModel.id}\n\n${JSON.stringify(parsed, null, 2)}\n`,
    );
    const sourceText = formatCitations(citations);
    if (sourceText) target.write(sourceText);
  }

  return {
    model: selectedModel.id,
    structuredOutput: parsed,
    citations,
  };
}
