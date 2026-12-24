import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

const BCRYPT_ROUNDS = 10;

export interface JwtPayload {
  sub: string;
  email: string;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  currency: string;
  theme: 'light' | 'dark';
  createdAt: string;
  updatedAt: string;
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signAuthToken(userId: string, email: string): string {
  const jti = crypto.randomUUID();
  return jwt.sign({ sub: userId, email, jti }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
  });
  if (typeof decoded === 'string' || !decoded.sub || typeof decoded.sub !== 'string') {
    throw new Error('Invalid token payload');
  }
  return {
    sub: decoded.sub,
    email: typeof decoded.email === 'string' ? decoded.email : '',
    jti: typeof decoded.jti === 'string' ? decoded.jti : '',
    iat: decoded.iat,
    exp: decoded.exp,
  };
}

export function sanitizeUser(user: {
  id: string;
  name: string;
  email: string;
  currency: string;
  theme: 'light' | 'dark';
  createdAt: string;
  updatedAt: string;
}): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    currency: user.currency,
    theme: user.theme,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(id);
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizeDateKey(input: string | Date): string {
  if (input instanceof Date) {
    return input.toISOString().slice(0, 10);
  }
  return input.slice(0, 10);
}
