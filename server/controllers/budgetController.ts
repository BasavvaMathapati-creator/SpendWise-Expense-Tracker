import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import {
  computeBudgetsWithUsage,
  getCurrentMonthYear,
} from '../services/analyticsService';
import { store } from '../services/store';
import { isValidId, round2 } from '../utils/security';
import { budgetCreateSchema, budgetUpdateSchema } from '../utils/validators';

export async function listBudgets(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');

  const { month: currMonth, year: currYear } = getCurrentMonthYear();
  const month =
    typeof req.query.month === 'string'
      ? Number.parseInt(req.query.month, 10)
      : currMonth;
  const year =
    typeof req.query.year === 'string'
      ? Number.parseInt(req.query.year, 10)
      : currYear;

  const validMonth =
    Number.isFinite(month) && month >= 1 && month <= 12 ? month : currMonth;
  const validYear =
    Number.isFinite(year) && year >= 2000 && year <= 2100 ? year : currYear;

  const [budgets, transactions] = await Promise.all([
    store.listBudgets(req.user.id, { month: validMonth, year: validYear }),
    store.listAllTransactions(req.user.id),
  ]);

  const enriched = computeBudgetsWithUsage(budgets, transactions);
  const totalBudgeted = round2(enriched.reduce((acc, b) => acc + b.amount, 0));
  const totalSpent = round2(enriched.reduce((acc, b) => acc + b.spent, 0));

  res.status(200).json({
    period: { month: validMonth, year: validYear },
    budgets: enriched,
    summary: {
      totalBudgeted,
      totalSpent,
      remaining: round2(totalBudgeted - totalSpent),
      utilization:
        totalBudgeted > 0 ? round2((totalSpent / totalBudgeted) * 100) : 0,
      exceededCount: enriched.filter((b) => b.status === 'exceeded').length,
      warningCount: enriched.filter((b) => b.status === 'warning').length,
    },
  });
}

export async function createBudget(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const payload = {
    ...req.body,
    amount:
      typeof req.body?.amount === 'string'
        ? Number(req.body.amount)
        : req.body?.amount,
    month:
      typeof req.body?.month === 'string'
        ? Number.parseInt(req.body.month, 10)
        : req.body?.month,
    year:
      typeof req.body?.year === 'string'
        ? Number.parseInt(req.body.year, 10)
        : req.body?.year,
  };
  const data = budgetCreateSchema.parse(payload);
  const created = await store.createBudget(req.user.id, data);
  const transactions = await store.listAllTransactions(req.user.id);
  const [enriched] = computeBudgetsWithUsage([created], transactions);
  res.status(201).json({ budget: enriched });
}

export async function updateBudget(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const id = req.params.id;
  if (!isValidId(id)) {
    throw new HttpError(400, 'Invalid budget identifier.');
  }
  const payload = {
    ...req.body,
    amount:
      req.body?.amount !== undefined && typeof req.body.amount === 'string'
        ? Number(req.body.amount)
        : req.body?.amount,
    month:
      req.body?.month !== undefined && typeof req.body.month === 'string'
        ? Number.parseInt(req.body.month, 10)
        : req.body?.month,
    year:
      req.body?.year !== undefined && typeof req.body.year === 'string'
        ? Number.parseInt(req.body.year, 10)
        : req.body?.year,
  };
  const patch = budgetUpdateSchema.parse(payload);
  const updated = await store.updateBudget(req.user.id, id, patch);
  if (!updated) {
    throw new HttpError(404, 'Budget not found.');
  }
  const transactions = await store.listAllTransactions(req.user.id);
  const [enriched] = computeBudgetsWithUsage([updated], transactions);
  res.status(200).json({ budget: enriched });
}

export async function deleteBudget(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const id = req.params.id;
  if (!isValidId(id)) {
    throw new HttpError(400, 'Invalid budget identifier.');
  }
  const deleted = await store.deleteBudget(req.user.id, id);
  if (!deleted) {
    throw new HttpError(404, 'Budget not found.');
  }
  res.status(200).json({ message: 'Budget deleted.' });
}
