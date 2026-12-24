import type { NextFunction, Request, Response } from 'express';
import { store } from '../services/store';
import { getSessionCookie } from '../utils/cookies';
import { verifyAuthToken } from '../utils/security';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    currency: string;
    theme: 'light' | 'dark';
  };
  sessionJti?: string;
  sessionExp?: number;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = getSessionCookie(req);
    if (!token) {
      res.status(401).json({
        error: 'Authentication required. Please sign in to continue.',
      });
      return;
    }

    const payload = verifyAuthToken(token);
    if (payload.jti) {
      const revoked = await store.isTokenRevoked(payload.jti);
      if (revoked) {
        res.status(401).json({
          error: 'Your session has been signed out. Please sign in again.',
        });
        return;
      }
    }

    const user = await store.findUserById(payload.sub);
    if (!user) {
      res.status(401).json({
        error: 'Your session is no longer valid. Please sign in again.',
      });
      return;
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      currency: user.currency,
      theme: user.theme,
    };
    req.sessionJti = payload.jti;
    req.sessionExp = payload.exp;
    next();
  } catch {
    res.status(401).json({
      error: 'Invalid or expired authentication session. Please sign in again.',
    });
  }
}
