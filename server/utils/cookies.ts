import type { Request, Response } from 'express';
import { env } from '../config/env';

export const SESSION_COOKIE_NAME = 'spendwise_session';
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    const rawValue = pair.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

export function getSessionCookie(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const val = cookies[SESSION_COOKIE_NAME];
  return val && val.length > 0 ? val : null;
}

function isSecureContext(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || forwardedProto === 'https' || env.NODE_ENV === 'production';
}

function buildCookieHeader(
  req: Request,
  value: string,
  maxAgeSeconds: number,
  clear = false
): string {
  const secure = isSecureContext(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];

  if (clear) {
    parts.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  }

  if (secure) {
    // SameSite=None; Secure; Partitioned supports HTTPS cross-origin (Vercel <-> Render)
    // as well as HTTPS embedded preview iframes (CHIPS compliant).
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    // Over plain HTTP local dev (http://localhost or http://127.0.0.1), omit Secure
    // so non-HTTPS local tooling/tests receive and persist the HttpOnly cookie.
    parts.push('SameSite=Lax');
  }

  return parts.join('; ');
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const header = buildCookieHeader(req, token, SESSION_MAX_AGE_SECONDS, false);
  res.append('Set-Cookie', header);
}

export function clearSessionCookie(req: Request, res: Response): void {
  const header = buildCookieHeader(req, '', 0, true);
  res.append('Set-Cookie', header);
}
