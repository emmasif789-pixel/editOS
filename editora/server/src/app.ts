import express, { type ErrorRequestHandler } from 'express';
import { allowedHosts, allowedOrigins, resolvePort } from './config.js';
import { hostGuard, originGuard, safeHeaders } from './security.js';
import { probeTools, type ToolReport } from './tools.js';

export interface AppOptions {
  port?: number;
  probe?: () => Promise<ToolReport>;
  now?: () => Date;
}

export function createApp(options: AppOptions = {}) {
  const port = options.port ?? resolvePort();
  const probe = options.probe ?? probeTools;
  const now = options.now ?? (() => new Date());

  const app = express();
  app.disable('x-powered-by');
  app.use(hostGuard(allowedHosts(port)));
  app.use(originGuard(allowedOrigins(port)));
  app.use(safeHeaders);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    res.json({ status: 'ok', time: now().toISOString(), tools: await probe() });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    const status = typeof error?.status === 'number' && error.status >= 400 && error.status < 500 ? error.status : 500;
    // Never leak stack traces or file paths to the client.
    res.status(status).json({ error: status === 500 ? 'internal_error' : 'bad_request' });
    if (status === 500) console.error('Unhandled error:', error);
  };
  app.use(onError);

  return app;
}
