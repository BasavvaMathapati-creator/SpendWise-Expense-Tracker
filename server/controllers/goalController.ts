import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { store } from '../services/store';
import { isValidId, round2 } from '../utils/security';
import { goalCreateSchema, goalUpdateSchema } from '../utils/validators';

function enrichGoal(g: {
  id: string;
  userId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}) {
  const progress =
    g.targetAmount > 0
      ? Math.min(100, round2((g.currentAmount / g.targetAmount) * 100))
      : 0;
  const remaining = Math.max(0, round2(g.targetAmount - g.currentAmount));
  const completed = g.currentAmount >= g.targetAmount;
  return {
    ...g,
    progress,
    remaining,
    completed,
  };
}

export async function listGoals(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const goals = await store.listGoals(req.user.id);
  const enriched = goals.map(enrichGoal);
  const totalSaved = round2(goals.reduce((acc, g) => acc + g.currentAmount, 0));
  const totalTarget = round2(goals.reduce((acc, g) => acc + g.targetAmount, 0));

  res.status(200).json({
    goals: enriched,
    summary: {
      totalGoals: goals.length,
      completedGoals: enriched.filter((g) => g.completed).length,
      totalSaved,
      totalTarget,
      overallProgress:
        totalTarget > 0
          ? Math.min(100, round2((totalSaved / totalTarget) * 100))
          : 0,
    },
  });
}

export async function createGoal(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const payload = {
    ...req.body,
    targetAmount:
      typeof req.body?.targetAmount === 'string'
        ? Number(req.body.targetAmount)
        : req.body?.targetAmount,
    currentAmount:
      req.body?.currentAmount !== undefined &&
      typeof req.body.currentAmount === 'string'
        ? Number(req.body.currentAmount)
        : req.body?.currentAmount,
  };
  const data = goalCreateSchema.parse(payload);
  const created = await store.createGoal(req.user.id, data);
  res.status(201).json({ goal: enrichGoal(created) });
}

export async function updateGoal(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const id = req.params.id;
  if (!isValidId(id)) {
    throw new HttpError(400, 'Invalid savings goal identifier.');
  }
  const payload = {
    ...req.body,
    targetAmount:
      req.body?.targetAmount !== undefined &&
      typeof req.body.targetAmount === 'string'
        ? Number(req.body.targetAmount)
        : req.body?.targetAmount,
    currentAmount:
      req.body?.currentAmount !== undefined &&
      typeof req.body.currentAmount === 'string'
        ? Number(req.body.currentAmount)
        : req.body?.currentAmount,
  };
  const patch = goalUpdateSchema.parse(payload);
  const updated = await store.updateGoal(req.user.id, id, patch);
  if (!updated) {
    throw new HttpError(404, 'Savings goal not found.');
  }
  res.status(200).json({ goal: enrichGoal(updated) });
}

export async function deleteGoal(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const id = req.params.id;
  if (!isValidId(id)) {
    throw new HttpError(400, 'Invalid savings goal identifier.');
  }
  const deleted = await store.deleteGoal(req.user.id, id);
  if (!deleted) {
    throw new HttpError(404, 'Savings goal not found.');
  }
  res.status(200).json({ message: 'Savings goal deleted.' });
}
