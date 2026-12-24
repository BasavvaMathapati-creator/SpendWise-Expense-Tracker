import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of err.issues) {
      const path = issue.path.join('.') || 'body';
      if (!fieldErrors[path]) {
        fieldErrors[path] = issue.message;
      }
    }
    res.status(400).json({
      error: err.issues[0]?.message || 'Validation failed',
      fieldErrors,
    });
    return;
  }

  // SQLite unique constraint error
  if (typeof err?.message === 'string' && err.message.includes('UNIQUE constraint failed')) {
    res.status(409).json({
      error: 'A record with those values already exists.',
    });
    return;
  }

  // SQLite CHECK constraint error
  if (typeof err?.message === 'string' && err.message.includes('CHECK constraint failed')) {
    res.status(400).json({
      error: 'Invalid request data provided.',
    });
    return;
  }

  // Malformed JSON body
  if (err && err.type === 'entity.parse.failed') {
    res.status(400).json({
      error: 'Malformed JSON request body.',
    });
    return;
  }

  const statusCode =
    typeof err?.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error('[SpendWise API Error]', err?.message || err);
    res.status(500).json({
      error: 'An unexpected server error occurred. Please try again.',
    });
    return;
  }

  res.status(statusCode).json({
    error: err?.message || 'Request failed.',
  });
}
