// All network settings live here so the security rules are easy to audit.

/** The backend only ever listens on the loopback address. Nothing outside this computer can reach it. */
export const HOST = '127.0.0.1';

export const CLIENT_PORT = 5173;

export function resolvePort(raw: string | undefined = process.env.EDITORA_PORT): number {
  if (raw === undefined || raw === '') return 8787;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error(`EDITORA_PORT must be a whole number between 1024 and 65535 (got "${raw}")`);
  }
  return port;
}

/** Host header values we accept. Anything else is rejected (protects against DNS-rebinding attacks). */
export function allowedHosts(port: number): string[] {
  return [`127.0.0.1:${port}`, `localhost:${port}`];
}

/** Browser origins we accept. Anything else is rejected (protects against other websites calling the API). */
export function allowedOrigins(port: number): string[] {
  return [
    `http://127.0.0.1:${CLIENT_PORT}`,
    `http://localhost:${CLIENT_PORT}`,
    `http://127.0.0.1:${port}`,
    `http://localhost:${port}`,
  ];
}
