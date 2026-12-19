import meow from 'meow';

export function parseCliOptions(argv = process.argv.slice(2)) {
  const cli = meow(
    `
      Usage
        $ npm start -- --prompt <text> [options]

      Options
        --email        Work email used to discover the Glean backend
        --server-url   Complete Glean backend origin; overrides --email
        --prompt, -p   Question or extraction prompt for Glean Chat
        --model, -m    Optional model ID (must support structured output)
        --json         Write only the validated JSON object to stdout

      Example
        $ npm start -- --email you@example.com --prompt "Summarize our PTO policy" --json
    `,
    {
      importMeta: import.meta,
      argv,
      flags: {
        email: { type: 'string' },
        serverUrl: { type: 'string' },
        prompt: { type: 'string', shortFlag: 'p', isRequired: true },
        model: { type: 'string', shortFlag: 'm' },
        json: { type: 'boolean', default: false },
      },
    },
  );

  if (cli.input.length > 0) {
    throw new Error(`Unexpected argument: ${cli.input[0]}`);
  }

  const email = cli.flags.email?.trim();
  const serverUrl = cli.flags.serverUrl?.trim();
  const prompt = cli.flags.prompt.trim();
  const model = cli.flags.model?.trim();

  if (cli.flags.email !== undefined && !email) {
    throw new Error('--email must not be blank.');
  }
  if (cli.flags.serverUrl !== undefined && !serverUrl) {
    throw new Error('--server-url must not be blank.');
  }
  if (!prompt) throw new Error('--prompt must not be blank.');
  if (cli.flags.model !== undefined && !model) {
    throw new Error('--model must not be blank.');
  }

  return {
    email,
    json: cli.flags.json,
    model,
    prompt,
    serverUrl,
  };
}
