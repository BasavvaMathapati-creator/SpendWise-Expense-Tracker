import type { NextFunction, Request, Response } from 'express';
import { env, getAllowedOrigins } from '../config/env';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function isOriginAllowed(origin: string | undefined, req?: Request): boolean {
  if (!origin) return true;
  const normalized = origin.replace(/\/$/, '').toLowerCase();

  if (req) {
    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const host = String(req.headers.host || '').trim().toLowerCase();
    const targetHost = forwardedHost || host;
    if (targetHost) {
      try {
        const parsed = new URL(normalized);
        if (parsed.host.toLowerCase() === targetHost) {
          return true;
        }
      } catch {
        return false;
      }
    }
  }

  const allowed = getAllowedOrigins().map((o) => o.toLowerCase());
  if (allowed.includes(normalized)) return true;

  if (
    env.NODE_ENV !== 'production' &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
  ) {
    return true;
  }

  if (
    /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(normalized) ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)
  ) {
    return true;
  }

  return false;
}

/**
 * CSRF protection for cookie-authenticated state-changing endpoints:
 * 1. Verifies Origin header (when present) matches same host or configured allowlist.
 * 2. Requires X-Requested-With header (cannot be set by cross-origin HTML forms).
 */
export function csrfProtection(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (origin && !isOriginAllowed(origin, req)) {
    res.status(403).json({
      error: 'Request blocked by origin security policy.',
    });
    return;
  }

  const requestedWith = String(req.headers['x-requested-with'] || '').trim();
  if (!requestedWith) {
    res.status(403).json({
      error: 'Missing required CSRF protection header.',
    });
    return;
  }

  next();
}
