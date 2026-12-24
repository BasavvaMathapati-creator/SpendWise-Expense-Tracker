import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { store } from '../services/store';
import { isValidId } from '../utils/security';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  transactionCreateSchema,
  transactionUpdateSchema,
} from '../utils/validators';

export async function listTransactions(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');

  const q = req.query;
  const type =
    q.type === 'income' || q.type === 'expense' ? q.type : undefined;
  const sortBy =
    q.sortBy === 'amount' || q.sortBy === 'title' || q.sortBy === 'date'
      ? q.sortBy
      : 'date';
  const sortOrder = q.sortOrder === 'asc' ? 'asc' : 'desc';

  const startDate =
    typeof q.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.startDate)
      ? q.startDate
      : undefined;
  const endDate =
    typeof q.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.endDate)
      ? q.endDate
      : undefined;

  const pageRaw = typeof q.page === 'string' ? Number.parseInt(q.page, 10) : 1;
  const limitRaw = typeof q.limit === 'string' ? Number.parseInt(q.limit, 10) : 12;

  const result = await store.queryTransactions(req.user.id, {
    search: typeof q.search === 'string' ? q.search.slice(0, 120) : undefined,
    type,
    category:
      typeof q.category === 'string' && q.category.trim() && q.category !== 'all'
        ? q.category.trim().slice(0, 60)
        : undefined,
    startDate,
    endDate,
    sortBy,
    sortOrder,
    page: Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1,
    limit: Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 12,
  });

  res.status(200).json(result);
}

export async function createTransaction(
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
  };
  const data = transactionCreateSchema.parse(payload);
  const created = await store.createTransaction(req.user.id, data);
  res.status(201).json({ transaction: created });
}

export async function updateTransaction(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const id = req.params.id;
  if (!isValidId(id)) {
    throw new HttpError(400, 'Invalid transaction identifier.');
  }

  const existing = await store.findTransactionById(req.user.id, id);
  if (!existing) {
    throw new HttpError(404, 'Transaction not found.');
  }

  const rawPatch = {
    ...req.body,
    amount:
      req.body?.amount !== undefined && typeof req.body.amount === 'string'
        ? Number(req.body.amount)
        : req.body?.amount,
  };
  const patch = transactionUpdateSchema.parse(rawPatch);

  const nextType = patch.type ?? existing.type;
  const nextCategory = patch.category ?? existing.category;
  const validCat =
    nextType === 'income'
      ? (INCOME_CATEGORIES as readonly string[]).includes(nextCategory)
      : (EXPENSE_CATEGORIES as readonly string[]).includes(nextCategory);
  if (!validCat) {
    throw new HttpError(400, `Category '${nextCategory}' does not match type '${nextType}'.`);
  }

  const updated = await store.updateTransaction(req.user.id, id, patch);
  if (!updated) {
    throw new HttpError(404, 'Transaction not found.');
  }
  res.status(200).json({ transaction: updated });
}

export async function deleteTransaction(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const id = req.params.id;
  if (!isValidId(id)) {
    throw new HttpError(400, 'Invalid transaction identifier.');
  }
  const deleted = await store.deleteTransaction(req.user.id, id);
  if (!deleted) {
    throw new HttpError(404, 'Transaction not found.');
  }
  res.status(200).json({ message: 'Transaction deleted.' });
}
