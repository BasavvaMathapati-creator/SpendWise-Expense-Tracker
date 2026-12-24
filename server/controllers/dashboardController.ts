import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import {
  computeDashboardSummary,
  getCurrentMonthYear,
} from '../services/analyticsService';
import { seedSampleDataForUser } from '../services/seedService';
import { store } from '../services/store';

export async function getSummary(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');

  const { month: currMonth, year: currYear } = getCurrentMonthYear();
  const qMonth =
    typeof req.query.month === 'string'
      ? Number.parseInt(req.query.month, 10)
      : currMonth;
  const qYear =
    typeof req.query.year === 'string'
      ? Number.parseInt(req.query.year, 10)
      : currYear;

  const refDate =
    Number.isFinite(qMonth) &&
    qMonth >= 1 &&
    qMonth <= 12 &&
    Number.isFinite(qYear) &&
    qYear >= 2000 &&
    qYear <= 2100
      ? new Date(Date.UTC(qYear, qMonth - 1, 15))
      : new Date();

  const [transactions, budgets, goals] = await Promise.all([
    store.listAllTransactions(req.user.id),
    store.listBudgets(req.user.id),
    store.listGoals(req.user.id),
  ]);

  const summary = computeDashboardSummary(transactions, budgets, goals, refDate);
  res.status(200).json(summary);
}

export async function seedSample(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const result = await seedSampleDataForUser(req.user.id);
  res.status(201).json({
    message: 'Sample financial records created.',
    ...result,
  });
}
