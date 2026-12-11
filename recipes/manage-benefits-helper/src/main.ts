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
  // Unwind through run's finally instead of exiting while a demo still exists.
  // Don't abort an in-flight create or DELETE: wait for its ID or cleanup receipt.
  const stop = new AbortController();
  const interrupt = () => {
    process.exitCode = 130;
    stop.abort(new Error('Interrupted.'));
  };
  const terminate = () => {
    process.exitCode = 143;
    stop.abort(new Error('Terminated.'));
  };
  const closed = () => stop.abort(new Error('Inspection input closed.'));
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', terminate);
  terminal?.on('SIGINT', interrupt);
  terminal?.on('close', closed);
  try {
    await run(
      client,
      console.log,
      async (message) => {
        stop.signal.throwIfAborted();
        if (terminal)
          await terminal.question(message + ' Press Enter to continue. ', {
            signal: stop.signal,
          });
      },
      stop.signal,
    );
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
    terminal?.off('SIGINT', interrupt);
    terminal?.off('close', closed);
    terminal?.close();
  }
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Recipe failed.');
  process.exitCode ||= 1;
});
