import { parseCliOptions } from './cli.js';
import { runStructuredChat } from './chat.js';
import { formatSdkError } from './errors.js';

try {
  await runStructuredChat(parseCliOptions());
} catch (error) {
  console.error(formatSdkError(error));
  process.exitCode = 1;
}
