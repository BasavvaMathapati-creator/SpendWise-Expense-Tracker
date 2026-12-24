import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const configuredJwtSecret = (process.env.JWT_SECRET || '').trim();

if (configuredJwtSecret && configuredJwtSecret.length < 32) {
  console.warn(
    '[SpendWise] Warning: JWT_SECRET is shorter than 32 characters. Use a 64-character hex string from crypto.randomBytes(32).'
  );
}

// Generate a cryptographically strong ephemeral secret in memory only when
// JWT_SECRET is not provided in the environment. Never hardcoded or saved to disk.
const resolvedJwtSecret =
  configuredJwtSecret || crypto.randomBytes(32).toString('hex');

const isRenderRuntime = Boolean(process.env.RENDER);
const resolvedNodeEnv =
  (process.env.NODE_ENV || '').trim() || (isRenderRuntime ? 'production' : 'development');

export const env = {
  NODE_ENV: resolvedNodeEnv,
  IS_PRODUCTION: resolvedNodeEnv === 'production' || isRenderRuntime,
  PORT: Number.parseInt(process.env.PORT || '3000', 10) || 3000,
  JWT_SECRET: resolvedJwtSecret,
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
