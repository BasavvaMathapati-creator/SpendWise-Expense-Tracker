import type { NextFunction, Request, Response } from 'express';
import { store } from '../services/store';
import { verifyAuthToken } from '../utils/security';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    currency: string;
    theme: 'light' | 'dark';
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Authentication required. Please sign in to continue.',
      });
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({
        error: 'Authentication token is missing.',
      });
      return;
    }

    const payload = verifyAuthToken(token);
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
    next();
  } catch {
    res.status(401).json({
      error: 'Invalid or expired authentication token. Please sign in again.',
    });
  }
}
