import type { RequestHandler } from 'express';

/** Rejects requests whose Host header is not one of our own local addresses. */
export function hostGuard(allowed: string[]): RequestHandler {
  return (req, res, next) => {
    if (!allowed.includes(req.headers.host ?? '')) {
      res.status(403).json({ error: 'forbidden_host' });
      return;
    }
    next();
  };
}

/**
 * Rejects browser requests that come from a website we don't know.
 * Requests with no Origin header (curl, same-origin GETs) are allowed because they cannot come from another site.
 */
export function originGuard(allowed: string[]): RequestHandler {
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin !== undefined && !allowed.includes(origin)) {
      res.status(403).json({ error: 'forbidden_origin' });
      return;
    }
    next();
  };
}

/** Basic safe response headers for an API. */
export const safeHeaders: RequestHandler = (_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
  next();
};
