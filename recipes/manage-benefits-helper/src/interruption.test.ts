import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { expect, test } from 'vitest';
import { definition } from './definition.js';

test.each([
  ['SIGINT', 130],
  ['SIGTERM', 143],
] as const)(
  'cleans up the returned ID on %s at the inspection prompt',
  async (signal, expectedCode) => {
    const id = 'disposable-fixture';
    const calls: string[] = [];
    let published: typeof definition | undefined;
    const envelope = () =>
      JSON.stringify({
        request_id: 'fixture',
        agent: { ...published, capabilities: {}, agent_id: id },
      });
    const server = createServer((req, res) => {
      calls.push(`${req.method} ${req.url}`);
      if (req.method === 'POST' && req.url === '/api/agents') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
          body += chunk;
        });
        req.on('end', () => {
          published = JSON.parse(body) as typeof definition;
          res
            .writeHead(201, { 'Content-Type': 'application/json' })
            .end(envelope());
        });
      } else if (req.method === 'GET' && req.url === `/api/agents/${id}`) {
        res
          .writeHead(200, { 'Content-Type': 'application/json' })
          .end(envelope());
      } else if (req.method === 'DELETE' && req.url === `/api/agents/${id}`) {
        res.writeHead(204).end();
      } else res.writeHead(404).end();
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string')
      throw Error('Expected TCP address');
    // Simulate TTY stdin without a platform-specific PTY dependency. Signals, readline,
    // the CLI process and the HTTP socket are real; no interactive input is needed.
    const child = spawn(
      process.execPath,
      [
        '--import',
        'tsx',
        '--import',
        'data:text/javascript,Object.defineProperty(process.stdin,"isTTY",{value:true})',
        'src/main.ts',
        '--yes',
        '--inspect',
        '--server-url',
        `http://127.0.0.1:${address.port}`,
      ],
      {
        stdio: 'pipe',
        env: { ...process.env, GLEAN_API_TOKEN: 'fixture-only' },
      },
    );
    const closed = new Promise<number | null>((resolve, reject) => {
      child.once('error', reject);
      child.once('close', resolve);
    });
    const timeout = setTimeout(() => child.kill('SIGKILL'), 8000);
    let output = '',
      interrupted = false;
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      output += chunk;
    });
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      output += chunk;
      if (!interrupted && output.includes('Press Enter to continue')) {
        interrupted = true;
        child.kill(signal);
      }
    });
    try {
      const code = await closed;
      expect(interrupted, output).toBe(true);
      expect(code, output).toBe(expectedCode);
      expect(calls).toEqual([
        'POST /api/agents',
        `GET /api/agents/${id}`,
        `DELETE /api/agents/${id}`,
      ]);
    } finally {
      clearTimeout(timeout);
      child.stdin.destroy();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  },
  10000,
);
