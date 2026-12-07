import type { Server } from 'node:http';
import { createApp, type AppOptions } from './app.js';
import { HOST, resolvePort } from './config.js';

/** Starts the API bound to 127.0.0.1 ONLY. Pass port 0 in tests to get a free port. */
export function startServer(options: AppOptions = {}): Promise<Server> {
  const port = options.port ?? resolvePort();
  const app = createApp({ ...options, port });
  return new Promise((resolve, reject) => {
    const server = app.listen(port, HOST, () => resolve(server));
    server.once('error', reject);
  });
}
