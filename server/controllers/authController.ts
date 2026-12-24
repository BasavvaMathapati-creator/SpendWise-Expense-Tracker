import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { store } from '../services/store';
import {
  hashPassword,
  sanitizeUser,
  signAuthToken,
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
  res.status(201).json({
    token,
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
  res.status(200).json({
    token,
    user: sanitizeUser(user),
  });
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
    throw new HttpError(404, 'Account not found.');
  }
  res.status(200).json({ user: sanitizeUser(user) });
}
