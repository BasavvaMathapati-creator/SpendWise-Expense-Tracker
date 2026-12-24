import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { connectDatabase, disconnectDatabase } from '../server/config/db';
import {
  computeAnalytics,
  computeBudgetsWithUsage,
  computeDashboardSummary,
  getCurrentMonthYear,
} from '../server/services/analyticsService';
import { createApp } from '../server';

const tempDbPath = path.join(os.tmpdir(), `spendwise-test-${Date.now()}.sqlite`);
let server: Server;
let baseUrl = '';
let cookieA = '';
let cookieB = '';
let txIdA = '';
let budgetIdA = '';
let goalIdA = '';

before(async () => {
  connectDatabase(tempDbPath);
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
  disconnectDatabase();
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${tempDbPath}${suffix}`;
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }
});

function extractCookiePair(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  return setCookieHeader.split(';')[0]?.trim() || '';
}

async function req(
  method: string,
  route: string,
  opts?: {
    cookie?: string;
    body?: unknown;
    headers?: Record<string, string>;
    omitCsrf?: boolean;
  }
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts?.headers || {}),
  };
  if (!opts?.omitCsrf) {
    headers['X-Requested-With'] = 'XMLHttpRequest';
  }
  if (opts?.cookie) {
    headers.Cookie = opts.cookie;
  }
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return {
    status: res.status,
    data: json as any,
    setCookie: res.headers.get('set-cookie'),
    headers: res.headers,
  };
}

describe('Financial Calculation Engine', () => {
  it('computes dashboard totals, budgets, and insights accurately from real records', () => {
    const ref = new Date(Date.UTC(2026, 11, 20)); // Dec 2026
    const txs = [
      {
        id: 't1',
        userId: 'u1',
        title: 'Salary',
        amount: 5000,
        type: 'income' as const,
        category: 'Salary',
        date: '2026-12-01',
        paymentMethod: 'Bank Transfer',
        description: '',
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 't2',
        userId: 'u1',
        title: 'Rent',
        amount: 1500,
        type: 'expense' as const,
        category: 'Housing',
        date: '2026-12-02',
        paymentMethod: 'Bank Transfer',
        description: '',
        createdAt: '2026-12-02T10:00:00Z',
        updatedAt: '2026-12-02T10:00:00Z',
      },
      {
        id: 't3',
        userId: 'u1',
        title: 'Groceries',
        amount: 450,
        type: 'expense' as const,
        category: 'Food',
        date: '2026-12-08',
        paymentMethod: 'Credit Card',
        description: '',
        createdAt: '2026-12-08T10:00:00Z',
        updatedAt: '2026-12-08T10:00:00Z',
      },
      {
        id: 't4',
        userId: 'u1',
        title: 'Prev Groceries',
        amount: 300,
        type: 'expense' as const,
        category: 'Food',
        date: '2026-11-10',
        paymentMethod: 'Credit Card',
        description: '',
        createdAt: '2026-11-10T10:00:00Z',
        updatedAt: '2026-11-10T10:00:00Z',
      },
    ];

    const budgets = [
      {
        id: 'b1',
        userId: 'u1',
        category: 'Food',
        amount: 400,
        month: 12,
        year: 2026,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ];

    const summary = computeDashboardSummary(txs, budgets, [], ref);
    assert.equal(summary.totals.availableBalance, 2750);
    assert.equal(summary.totals.currentMonthIncome, 5000);
    assert.equal(summary.totals.currentMonthExpenses, 1950);
    assert.equal(summary.totals.currentMonthSavings, 3050);
    assert.equal(summary.totals.currentSavingsRate, 61);
    assert.equal(summary.budgetOverview.budgets[0].status, 'exceeded');
    assert.equal(summary.budgetOverview.budgets[0].utilization, 112.5);
    assert.equal(summary.categoryBreakdown[0].category, 'Housing');
    assert.ok(summary.insights.some((i) => i.kind === 'alert'));

    const usage = computeBudgetsWithUsage(budgets, txs);
    assert.equal(usage[0].spent, 450);
    assert.equal(usage[0].remaining, -50);

    const analytics = computeAnalytics(txs, { period: '6m', year: 2026 }, ref);
    assert.equal(analytics.summary.totalIncome, 5000);
    assert.equal(analytics.summary.totalExpenses, 2250);
    assert.equal(analytics.summary.highestCategory?.category, 'Housing');
  });

  it('handles empty datasets safely without NaN values', () => {
    const summary = computeDashboardSummary([], [], []);
    assert.equal(summary.totals.availableBalance, 0);
    assert.equal(summary.totals.currentSavingsRate, 0);
    assert.equal(summary.budgetOverview.utilization, 0);
    assert.equal(summary.insights.length, 1);

    const analytics = computeAnalytics([], { period: '6m' });
    assert.equal(analytics.summary.avgMonthlyExpenses, 0);
    assert.equal(analytics.summary.savingsRate, 0);
  });
});

describe('SpendWise HttpOnly Cookie Auth & REST API', () => {
  it('blocks unauthenticated and invalid/tampered cookie requests', async () => {
    assert.equal((await req('GET', '/auth/me')).status, 401);
    assert.equal((await req('GET', '/dashboard/summary')).status, 401);
    assert.equal((await req('GET', '/transactions')).status, 401);
    assert.equal(
      (await req('GET', '/auth/me', { cookie: 'spendwise_session=invalid.jwt.token' }))
        .status,
      401
    );
  });

  it('enforces CSRF protection on state-changing routes', async () => {
    const missingHeader = await req('POST', '/auth/login', {
      omitCsrf: true,
      body: { email: 'nobody@example.com', password: 'Password123' },
    });
    assert.equal(missingHeader.status, 403);

    const badOrigin = await req('POST', '/auth/login', {
      headers: { Origin: 'https://evil-attacker.example' },
      body: { email: 'nobody@example.com', password: 'Password123' },
    });
    assert.equal(badOrigin.status, 403);
  });

  it('sets HttpOnly cookie on register/login without exposing JWT in JSON body', async () => {
    const regA = await req('POST', '/auth/register', {
      body: {
        name: 'Alice Mercer',
        email: 'alice@example.com',
        password: 'Password123',
        currency: 'USD',
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.data.token, undefined); // Never exposed to JS
    assert.equal(regA.data.user.passwordHash, undefined);
    assert.ok(regA.setCookie?.includes('HttpOnly'));
    assert.ok(regA.setCookie?.includes('Max-Age=604800'));
    cookieA = extractCookiePair(regA.setCookie);
    assert.ok(cookieA.startsWith('spendwise_session='));

    // Duplicate email rejected
    const dup = await req('POST', '/auth/register', {
      body: {
        name: 'Alice Two',
        email: 'alice@example.com',
        password: 'Password123',
      },
    });
    assert.equal(dup.status, 409);

    // Invalid login rejected
    const badLogin = await req('POST', '/auth/login', {
      body: { email: 'alice@example.com', password: 'WrongPassword1' },
    });
    assert.equal(badLogin.status, 401);

    // HTTPS proxy login emits Secure; SameSite=None; Partitioned
    const httpsLogin = await req('POST', '/auth/login', {
      headers: { 'X-Forwarded-Proto': 'https' },
      body: { email: 'alice@example.com', password: 'Password123' },
    });
    assert.equal(httpsLogin.status, 200);
    assert.equal(httpsLogin.data.token, undefined);
    assert.ok(httpsLogin.setCookie?.includes('HttpOnly'));
    assert.ok(httpsLogin.setCookie?.includes('Secure'));
    assert.ok(httpsLogin.setCookie?.includes('SameSite=None'));
    assert.ok(httpsLogin.setCookie?.includes('Partitioned'));
    cookieA = extractCookiePair(httpsLogin.setCookie);

    // /api/auth/me restores session from cookie (simulating browser refresh)
    const meRes = await req('GET', '/auth/me', { cookie: cookieA });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, 'alice@example.com');

    // Register Bob for isolation tests
    const regB = await req('POST', '/auth/register', {
      body: {
        name: 'Bob Rivera',
        email: 'bob@example.com',
        password: 'Password456',
        currency: 'EUR',
      },
    });
    assert.equal(regB.status, 201);
    cookieB = extractCookiePair(regB.setCookie);
  });

  it('creates, updates, filters, and isolates user transactions via cookie auth', async () => {
    const { month, year } = getCurrentMonthYear();
    const today = `${year}-${String(month).padStart(2, '0')}-10`;

    // Reject invalid negative amount
    const badTx = await req('POST', '/transactions', {
      cookie: cookieA,
      body: {
        title: 'Negative',
        amount: -50,
        type: 'expense',
        category: 'Food',
        date: today,
        paymentMethod: 'Cash',
      },
    });
    assert.equal(badTx.status, 400);

    // Reject mismatched category/type
    const mismatch = await req('POST', '/transactions', {
      cookie: cookieA,
      body: {
        title: 'Mismatch',
        amount: 50,
        type: 'income',
        category: 'Food',
        date: today,
        paymentMethod: 'Cash',
      },
    });
    assert.equal(mismatch.status, 400);

    // Create income + expense for Alice
    const inc = await req('POST', '/transactions', {
      cookie: cookieA,
      body: {
        title: 'Paycheck',
        amount: 4000,
        type: 'income',
        category: 'Salary',
        date: today,
        paymentMethod: 'Bank Transfer',
      },
    });
    assert.equal(inc.status, 201);

    const exp = await req('POST', '/transactions', {
      cookie: cookieA,
      body: {
        title: 'Grocery Store',
        amount: 320.5,
        type: 'expense',
        category: 'Food',
        date: today,
        paymentMethod: 'Credit Card',
      },
    });
    assert.equal(exp.status, 201);
    txIdA = exp.data.transaction.id;

    // Update Alice's expense
    const upd = await req('PUT', `/transactions/${txIdA}`, {
      cookie: cookieA,
      body: { amount: 425 },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.transaction.amount, 425);

    // Ensure Bob CANNOT see, update, or delete Alice's records
    const bobList = await req('GET', '/transactions', { cookie: cookieB });
    assert.equal(bobList.status, 200);
    assert.equal(bobList.data.total, 0);

    const bobEdit = await req('PUT', `/transactions/${txIdA}`, {
      cookie: cookieB,
      body: { amount: 1 },
    });
    assert.equal(bobEdit.status, 404);

    const bobDelete = await req('DELETE', `/transactions/${txIdA}`, {
      cookie: cookieB,
    });
    assert.equal(bobDelete.status, 404);

    // Filter search for Alice
    const filtered = await req('GET', '/transactions?search=grocery&type=expense', {
      cookie: cookieA,
    });
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.total, 1);
    assert.equal(filtered.data.totals.expense, 425);
  });

  it('tracks monthly budgets, analytics, savings goals, and profile security', async () => {
    const { month, year } = getCurrentMonthYear();
    const createBudget = await req('POST', '/budgets', {
      cookie: cookieA,
      body: { category: 'Food', amount: 400, month, year },
    });
    assert.equal(createBudget.status, 201);
    budgetIdA = createBudget.data.budget.id;
    assert.equal(createBudget.data.budget.spent, 425);
    assert.equal(createBudget.data.budget.status, 'exceeded');

    // Duplicate budget in same period returns 409
    const dupBudget = await req('POST', '/budgets', {
      cookie: cookieA,
      body: { category: 'Food', amount: 500, month, year },
    });
    assert.equal(dupBudget.status, 409);

    // Dashboard summary reflects exact numbers
    const summary = await req('GET', '/dashboard/summary', { cookie: cookieA });
    assert.equal(summary.status, 200);
    assert.equal(summary.data.totals.availableBalance, 3575);
    assert.equal(summary.data.budgetOverview.alertsCount, 1);

    // Analytics
    const analytics = await req('GET', `/analytics?period=6m&year=${year}`, {
      cookie: cookieA,
    });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.data.summary.totalIncome, 4000);
    assert.equal(analytics.data.summary.totalExpenses, 425);

    // Savings goals
    const createGoal = await req('POST', '/goals', {
      cookie: cookieA,
      body: {
        title: 'Emergency Fund',
        targetAmount: 1000,
        currentAmount: 250,
        targetDate: `${year + 1}-06-01`,
        category: 'Safety Net',
      },
    });
    assert.equal(createGoal.status, 201);
    goalIdA = createGoal.data.goal.id;
    assert.equal(createGoal.data.goal.progress, 25);

    const updGoal = await req('PUT', `/goals/${goalIdA}`, {
      cookie: cookieA,
      body: { currentAmount: 1000 },
    });
    assert.equal(updGoal.status, 200);
    assert.equal(updGoal.data.goal.completed, true);

    // Email change requires current password
    const badEmailChange = await req('PUT', '/users/profile', {
      cookie: cookieA,
      body: { email: 'alice.new@example.com' },
    });
    assert.equal(badEmailChange.status, 400);

    // Clean up created records
    assert.equal(
      (await req('DELETE', `/goals/${goalIdA}`, { cookie: cookieA })).status,
      200
    );
    assert.equal(
      (await req('DELETE', `/budgets/${budgetIdA}`, { cookie: cookieA })).status,
      200
    );
    assert.equal(
      (await req('DELETE', `/transactions/${txIdA}`, { cookie: cookieA })).status,
      200
    );
  });

  it('persists SQLite records across reconnect and revokes session on logout', async () => {
    const { month, year } = getCurrentMonthYear();
    const health = await req('GET', '/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.storage, 'sqlite');

    const txRes = await req('POST', '/transactions', {
      cookie: cookieB,
      body: {
        title: 'Persistence Check Salary',
        amount: 2750,
        type: 'income',
        category: 'Salary',
        date: `${year}-${String(month).padStart(2, '0')}-05`,
        paymentMethod: 'Bank Transfer',
      },
    });
    assert.equal(txRes.status, 201);

    // Close and reopen SQLite file to simulate server restart
    disconnectDatabase();
    connectDatabase(tempDbPath);

    const summaryAfterRestart = await req('GET', '/dashboard/summary', {
      cookie: cookieB,
    });
    assert.equal(summaryAfterRestart.status, 200);
    assert.equal(summaryAfterRestart.data.totals.availableBalance, 2750);
    assert.equal(summaryAfterRestart.data.totals.transactionCount, 1);

    // Verify credentialed local dev CORS
    const corsRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    assert.equal(
      corsRes.headers.get('access-control-allow-origin'),
      'http://localhost:5173'
    );
    assert.equal(corsRes.headers.get('access-control-allow-credentials'), 'true');

    // Verify session cookie remains valid across fresh Express app instances sharing the same JWT_SECRET and SQLite DB
    const secondApp = createApp();
    let secondServer: Server | undefined;
    try {
      const secondUrl = await new Promise<string>((resolve) => {
        secondServer = secondApp.listen(0, '127.0.0.1', () => {
          const addr = secondServer!.address() as AddressInfo;
          resolve(`http://127.0.0.1:${addr.port}/api`);
        });
      });
      const restartMe = await fetch(`${secondUrl}/auth/me`, {
        headers: { Cookie: cookieB },
      });
      assert.equal(restartMe.status, 200);
      const restartJson = (await restartMe.json()) as { user: { email: string } };
      assert.equal(restartJson.user.email, 'bob@example.com');
    } finally {
      if (secondServer) {
        await new Promise<void>((resolve, reject) => {
          secondServer!.close((err) => (err ? reject(err) : resolve()));
        });
      }
    }

    // Verify logout clears cookie and revokes JWT server-side (even if replayed!)
    const logoutRes = await req('POST', '/auth/logout', { cookie: cookieA });
    assert.equal(logoutRes.status, 200);
    assert.ok(logoutRes.setCookie?.includes('Max-Age=0'));

    const replayAfterLogout = await req('GET', '/auth/me', { cookie: cookieA });
    assert.equal(replayAfterLogout.status, 401);
  });
});
