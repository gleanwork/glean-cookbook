import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);

export const sideEffects = 'writes';
export const requiredEnv = ['GLEAN_API_TOKEN', 'GLEAN_SERVER_URL'];

export async function run(_query, { repoRoot, recipeId }) {
  try {
    await execute(
      'npm',
      ['start', '--', '--server-url', process.env.GLEAN_SERVER_URL, '--yes'],
      { cwd: path.join(repoRoot, 'recipes', recipeId) },
    );
    return null;
  } catch (error) {
    return error.stderr?.trim() || error.message;
  }
}
