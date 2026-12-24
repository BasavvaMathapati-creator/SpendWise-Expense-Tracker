import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Generate a cryptographically strong ephemeral secret in memory for local
// development when JWT_SECRET is not provided in the environment.
// No secret is ever hardcoded in source code or written to disk.
const runtimeDevSecret = crypto.randomBytes(32).toString('hex');
const configuredJwtSecret = (process.env.JWT_SECRET || '').trim();

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number.parseInt(process.env.PORT || '3000', 10) || 3000,
  JWT_SECRET: configuredJwtSecret || runtimeDevSecret,
  JWT_EXPIRES_IN: '7d',
  HAS_CUSTOM_JWT_SECRET: Boolean(configuredJwtSecret),
  APP_URL: (process.env.APP_URL || '').trim(),
  CORS_ORIGINS: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};

export function getAllowedOrigins(): string[] {
  const localDevOrigins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ];
  const configured = [...env.CORS_ORIGINS];
  if (env.APP_URL) {
    configured.push(env.APP_URL.replace(/\/$/, ''));
  }
  return Array.from(new Set([...localDevOrigins, ...configured]));
}
