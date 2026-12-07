import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { resolvePort } from './config.js';
import { startServer } from './server.js';
import { probeCommand, type ToolReport } from './tools.js';

const PORT = 8787;
const HOST_HEADER = `127.0.0.1:${PORT}`;

const fakeReport: ToolReport = {
  ffmpeg: { available: true, version: 'ffmpeg version test' },
  ffprobe: { available: false, error: 'not installed or not on PATH' },
  ollama: { available: false, serverRunning: false, error: 'not installed or not on PATH' },
};

function makeApp() {
  return createApp({ port: PORT, probe: async () => fakeReport, now: () => new Date('2026-01-02T03:04:05Z') });
}

describe('GET /api/health', () => {
  it('returns status, time and the tool report', async () => {
    const res = await request(makeApp()).get('/api/health').set('Host', HOST_HEADER);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', time: '2026-01-02T03:04:05.000Z', tools: fakeReport });
  });

  it('sets safe headers and hides the framework', async () => {
    const res = await request(makeApp()).get('/api/health').set('Host', HOST_HEADER);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('request protection', () => {
  it('rejects an unknown Host header (DNS rebinding)', async () => {
    const res = await request(makeApp()).get('/api/health').set('Host', 'evil.example.com');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'forbidden_host' });
  });

  it('rejects requests coming from an unknown website', async () => {
    const res = await request(makeApp())
      .get('/api/health')
      .set('Host', HOST_HEADER)
      .set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'forbidden_origin' });
  });

  it('accepts the Editora frontend origin', async () => {
    const res = await request(makeApp())
      .get('/api/health')
      .set('Host', HOST_HEADER)
      .set('Origin', 'http://127.0.0.1:5173');
    expect(res.status).toBe(200);
  });

  it('returns a JSON 404 for unknown API routes', async () => {
    const res = await request(makeApp()).get('/api/nope').set('Host', HOST_HEADER);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not_found' });
  });

  it('returns a clean 400 (no stack trace) for malformed JSON', async () => {
    const res = await request(makeApp())
      .post('/api/health')
      .set('Host', HOST_HEADER)
      .set('Content-Type', 'application/json')
      .send('{ not json');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'bad_request' });
  });
});

describe('startServer', () => {
  it('binds to 127.0.0.1 only', async () => {
    const server = await startServer({ port: 0, probe: async () => fakeReport });
    try {
      const address = server.address() as AddressInfo;
      expect(address.address).toBe('127.0.0.1');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe('resolvePort', () => {
  it('defaults to 8787', () => expect(resolvePort('')).toBe(8787));
  it('accepts a valid port', () => expect(resolvePort('9000')).toBe(9000));
  it('rejects invalid ports', () => {
    expect(() => resolvePort('80')).toThrow();
    expect(() => resolvePort('abc')).toThrow();
    expect(() => resolvePort('70000')).toThrow();
  });
});

describe('probeCommand (real processes)', () => {
  it('reports a missing program as not available', async () => {
    const status = await probeCommand('editora-definitely-not-a-real-program');
    expect(status).toEqual({ available: false, error: 'not installed or not on PATH' });
  });

  it('reads the version of a real program', async () => {
    const status = await probeCommand(process.execPath, ['--version']);
    expect(status.available).toBe(true);
    expect(status.version).toMatch(/^v\d+\./);
  });

  it('does not run shell metacharacters (arguments are not a shell string)', async () => {
    const status = await probeCommand(process.execPath, ['--version; echo INJECTED']);
    expect(status.available).toBe(false);
  });
});
