import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getStorageBackend } from '../config/db';
import { getAnalytics } from '../controllers/analyticsController';
import { login, logout, me, register } from '../controllers/authController';
import {
  createBudget,
  deleteBudget,
  listBudgets,
  updateBudget,
} from '../controllers/budgetController';
import { getSummary, seedSample } from '../controllers/dashboardController';
import {
  createGoal,
  deleteGoal,
  listGoals,
  updateGoal,
} from '../controllers/goalController';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} from '../controllers/transactionController';
import { changePassword, updateProfile } from '../controllers/userController';
import { requireAuth } from '../middleware/auth';
import { csrfProtection } from '../middleware/csrf';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// General API rate limit
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

// Strict rate limit for auth attempts
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

router.use(apiLimiter);
router.use(csrfProtection);

router.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    storage: getStorageBackend(),
  });
});

// Authentication (HttpOnly cookie session)
router.post('/auth/register', authLimiter, asyncHandler(register));
router.post('/auth/login', authLimiter, asyncHandler(login));
router.post('/auth/logout', asyncHandler(logout));
router.get('/auth/me', requireAuth, asyncHandler(me));

// Protected API routes
router.get('/dashboard/summary', requireAuth, asyncHandler(getSummary));
router.post('/dashboard/seed-sample', requireAuth, asyncHandler(seedSample));

router.get('/transactions', requireAuth, asyncHandler(listTransactions));
router.post('/transactions', requireAuth, asyncHandler(createTransaction));
router.put('/transactions/:id', requireAuth, asyncHandler(updateTransaction));
router.delete('/transactions/:id', requireAuth, asyncHandler(deleteTransaction));

router.get('/budgets', requireAuth, asyncHandler(listBudgets));
router.post('/budgets', requireAuth, asyncHandler(createBudget));
router.put('/budgets/:id', requireAuth, asyncHandler(updateBudget));
router.delete('/budgets/:id', requireAuth, asyncHandler(deleteBudget));

router.get('/analytics', requireAuth, asyncHandler(getAnalytics));

router.get('/goals', requireAuth, asyncHandler(listGoals));
router.post('/goals', requireAuth, asyncHandler(createGoal));
router.put('/goals/:id', requireAuth, asyncHandler(updateGoal));
router.delete('/goals/:id', requireAuth, asyncHandler(deleteGoal));

router.put('/users/profile', requireAuth, asyncHandler(updateProfile));
router.put('/users/password', requireAuth, asyncHandler(changePassword));

export default router;
