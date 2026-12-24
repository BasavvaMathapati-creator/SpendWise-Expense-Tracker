import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { store } from '../services/store';
import {
  clearSessionCookie,
  getSessionCookie,
  SESSION_MAX_AGE_SECONDS,
  setSessionCookie,
} from '../utils/cookies';
import {
  hashPassword,
  sanitizeUser,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from '../utils/security';
import { loginSchema, registerSchema } from '../utils/validators';

export async function register(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const data = registerSchema.parse(req.body);
  const existing = await store.findUserByEmail(data.email);
  if (existing) {
    throw new HttpError(409, 'An account with this email already exists.');
  }

  const passwordHash = await hashPassword(data.password);
  const user = await store.createUser({
    name: data.name,
    email: data.email,
    passwordHash,
    currency: data.currency || 'USD',
    theme: 'light',
  });

  const token = signAuthToken(user.id, user.email);
  setSessionCookie(req, res, token);

  res.status(201).json({
    user: sanitizeUser(user),
  });
}

export async function login(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const data = loginSchema.parse(req.body);
  const user = await store.findUserByEmail(data.email, true);
  if (!user || !user.passwordHash) {
    throw new HttpError(401, 'Invalid email or password.');
  }

  const valid = await verifyPassword(data.password, user.passwordHash);
  if (!valid) {
    throw new HttpError(401, 'Invalid email or password.');
  }

  const token = signAuthToken(user.id, user.email);
  setSessionCookie(req, res, token);

  res.status(200).json({
    user: sanitizeUser(user),
  });
}

export async function logout(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const token = getSessionCookie(req);
  if (token) {
    try {
      const payload = verifyAuthToken(token);
      if (payload.jti) {
        const exp =
          payload.exp || Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
        await store.revokeToken(payload.jti, exp);
      }
    } catch {
      // Even if token is already expired or invalid, still clear the cookie
    }
  }

  clearSessionCookie(req, res);
  res.status(200).json({ message: 'Signed out successfully.' });
}

export async function me(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required.');
  }
  const user = await store.findUserById(req.user.id);
  if (!user) {
    clearSessionCookie(req, res);
    throw new HttpError(404, 'Account not found.');
  }
  res.status(200).json({ user: sanitizeUser(user) });
}
