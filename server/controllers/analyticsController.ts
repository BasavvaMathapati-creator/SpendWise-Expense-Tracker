import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { computeAnalytics } from '../services/analyticsService';
import { store } from '../services/store';

export async function getAnalytics(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');

  const allowedPeriods = new Set(['3m', '6m', '12m', 'ytd', 'all']);
  const rawPeriod = typeof req.query.period === 'string' ? req.query.period : '6m';
  const period = allowedPeriods.has(rawPeriod) ? rawPeriod : '6m';
  const year =
    typeof req.query.year === 'string'
      ? Number.parseInt(req.query.year, 10)
      : undefined;

  const transactions = await store.listAllTransactions(req.user.id);
  const analytics = computeAnalytics(transactions, {
    period,
    year: year && Number.isFinite(year) ? year : undefined,
  });

  res.status(200).json(analytics);
}
