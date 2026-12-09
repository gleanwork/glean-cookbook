import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { createGleanClient } from './client.js';
import { run } from './workflow.js';

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      'server-url': { type: 'string' },
      yes: { type: 'boolean' },
      inspect: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(
      'npm start -- [--email <work-email> | --server-url <origin>] --yes [--inspect]',
    );
    return;
  }
  if (!values.yes)
    throw new Error(
      'Pass --yes to publish and delete a new disposable agent. No existing agent is targeted.',
    );
  if (values.inspect && !process.stdin.isTTY)
    throw new Error('--inspect requires an interactive terminal.');
  const client = await createGleanClient({
    email: values.email,
    serverUrl: values['server-url'],
  });
  const terminal = values.inspect
    ? createInterface({ input: process.stdin, output: process.stdout })
    : undefined;
  try {
    await run(client, console.log, async (message) => {
      if (terminal)
        await terminal.question(message + ' Press Enter to continue. ');
    });
  } finally {
    terminal?.close();
  }
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Recipe failed.');
  process.exitCode = 1;
});
