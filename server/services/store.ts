import crypto from 'crypto';
import { getDb } from '../config/db';
import { normalizeDateKey, round2 } from '../utils/security';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  currency: string;
  theme: 'light' | 'dark';
  createdAt: string;
  updatedAt: string;
}

export interface StoredTransaction {
  id: string;
  userId: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredBudget {
  id: string;
  userId: string;
  category: string;
  amount: number;
  month: number;
  year: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredGoal {
  id: string;
  userId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  category: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionQuery {
  search?: string;
  type?: 'income' | 'expense';
  category?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: 'date' | 'amount' | 'title';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

function generateId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function mapUserRow(row: any): StoredUser {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    currency: String(row.currency),
    theme: row.theme === 'dark' ? 'dark' : 'light',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTxRow(row: any): StoredTransaction {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    amount: round2(Number(row.amount)),
    type: row.type === 'income' ? 'income' : 'expense',
    category: String(row.category),
    date: normalizeDateKey(String(row.date)),
    paymentMethod: String(row.payment_method),
    description: String(row.description ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapBudgetRow(row: any): StoredBudget {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    category: String(row.category),
    amount: round2(Number(row.amount)),
    month: Number(row.month),
    year: Number(row.year),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapGoalRow(row: any): StoredGoal {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    targetAmount: round2(Number(row.target_amount)),
    currentAmount: round2(Number(row.current_amount)),
    targetDate: normalizeDateKey(String(row.target_date)),
    category: String(row.category),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function createConflictError(message: string): Error & { statusCode: number } {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = 409;
  return err;
}

function isUniqueConstraintError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('UNIQUE constraint failed');
}

export const store = {
  // ---------------- USERS ----------------
  async findUserByEmail(
    email: string,
    _includePassword = false
  ): Promise<StoredUser | null> {
    const db = getDb();
    const row = db
      .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE LIMIT 1')
      .get(email.trim().toLowerCase());
    return row ? mapUserRow(row) : null;
  },

  async findUserById(
    id: string,
    _includePassword = false
  ): Promise<StoredUser | null> {
    const db = getDb();
    const row = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id);
    return row ? mapUserRow(row) : null;
  },

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    currency?: string;
    theme?: 'light' | 'dark';
  }): Promise<StoredUser> {
    const db = getDb();
    const now = new Date().toISOString();
    const id = generateId();
    const normalizedEmail = input.email.trim().toLowerCase();
    const currency = input.currency || 'USD';
    const theme = input.theme === 'dark' ? 'dark' : 'light';

    try {
      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, currency, theme, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, input.name.trim(), normalizedEmail, input.passwordHash, currency, theme, now, now);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw createConflictError('An account with this email already exists.');
      }
      throw err;
    }

    return {
      id,
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash: input.passwordHash,
      currency,
      theme,
      createdAt: now,
      updatedAt: now,
    };
  },

  async updateUser(
    id: string,
    patch: Partial<Pick<StoredUser, 'name' | 'email' | 'currency' | 'theme' | 'passwordHash'>>
  ): Promise<StoredUser | null> {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const nextName = patch.name !== undefined ? patch.name.trim() : String(existing.name);
    const nextEmail =
      patch.email !== undefined
        ? patch.email.trim().toLowerCase()
        : String(existing.email);
    const nextCurrency =
      patch.currency !== undefined ? patch.currency : String(existing.currency);
    const nextTheme =
      patch.theme !== undefined
        ? patch.theme
        : existing.theme === 'dark'
          ? 'dark'
          : 'light';
    const nextPasswordHash =
      patch.passwordHash !== undefined
        ? patch.passwordHash
        : String(existing.password_hash);

    try {
      db.prepare(
        `UPDATE users
         SET name = ?, email = ?, password_hash = ?, currency = ?, theme = ?, updated_at = ?
         WHERE id = ?`
      ).run(nextName, nextEmail, nextPasswordHash, nextCurrency, nextTheme, now, id);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw createConflictError('Email address is already in use.');
      }
      throw err;
    }

    const updated = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id);
    return updated ? mapUserRow(updated) : null;
  },

  // ---------------- TRANSACTIONS ----------------
  async listAllTransactions(userId: string): Promise<StoredTransaction[]> {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT * FROM transactions
         WHERE user_id = ?
         ORDER BY date DESC, created_at DESC`
      )
      .all(userId);
    return rows.map(mapTxRow);
  },

  async queryTransactions(
    userId: string,
    query: TransactionQuery
  ): Promise<{
    items: StoredTransaction[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    totals: { income: number; expense: number; net: number };
  }> {
    const db = getDb();
    const conditions: string[] = ['user_id = ?'];
    const params: (string | number)[] = [userId];

    if (query.type === 'income' || query.type === 'expense') {
      conditions.push('type = ?');
      params.push(query.type);
    }
    if (query.category) {
      conditions.push('category = ?');
      params.push(query.category);
    }
    if (query.startDate) {
      conditions.push('date >= ?');
      params.push(query.startDate);
    }
    if (query.endDate) {
      conditions.push('date <= ?');
      params.push(query.endDate);
    }
    if (query.search && query.search.trim()) {
      const pattern = `%${query.search.trim().toLowerCase()}%`;
      conditions.push(
        `(lower(title) LIKE ? OR lower(category) LIKE ? OR lower(payment_method) LIKE ? OR lower(description) LIKE ?)`
      );
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.join(' AND ');

    // Strict allowlist for ORDER BY columns (never interpolate raw user input)
    const dir = query.sortOrder === 'asc' ? 'ASC' : 'DESC';
    let orderClause = `date ${dir}, created_at ${dir}`;
    if (query.sortBy === 'amount') {
      orderClause = `amount ${dir}, date DESC`;
    } else if (query.sortBy === 'title') {
      orderClause = `lower(title) ${dir}, date DESC`;
    }

    const aggRow = db
      .prepare(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
           COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
         FROM transactions
         WHERE ${whereClause}`
      )
      .get(...params) as { total: number; income: number; expense: number };

    const total = Number(aggRow?.total ?? 0);
    const income = round2(Number(aggRow?.income ?? 0));
    const expense = round2(Number(aggRow?.expense ?? 0));
    const limit = Math.min(Math.max(query.limit || 12, 1), 200);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(query.page || 1, 1), totalPages);
    const offset = (page - 1) * limit;

    const rows = db
      .prepare(
        `SELECT * FROM transactions
         WHERE ${whereClause}
         ORDER BY ${orderClause}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    return {
      items: rows.map(mapTxRow),
      total,
      page,
      limit,
      totalPages,
      totals: {
        income,
        expense,
        net: round2(income - expense),
      },
    };
  },

  async findTransactionById(
    userId: string,
    txId: string
  ): Promise<StoredTransaction | null> {
    const db = getDb();
    const row = db
      .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ? LIMIT 1')
      .get(txId, userId);
    return row ? mapTxRow(row) : null;
  },

  async createTransaction(
    userId: string,
    input: Omit<StoredTransaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<StoredTransaction> {
    const db = getDb();
    const id = generateId();
    const now = new Date().toISOString();
    const cleanDate = normalizeDateKey(input.date);
    const cleanAmount = round2(input.amount);
    const cleanTitle = input.title.trim();
    const cleanDesc = input.description || '';

    db.prepare(
      `INSERT INTO transactions (id, user_id, title, amount, type, category, date, payment_method, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      userId,
      cleanTitle,
      cleanAmount,
      input.type,
      input.category,
      cleanDate,
      input.paymentMethod,
      cleanDesc,
      now,
      now
    );

    return {
      id,
      userId,
      title: cleanTitle,
      amount: cleanAmount,
      type: input.type,
      category: input.category,
      date: cleanDate,
      paymentMethod: input.paymentMethod,
      description: cleanDesc,
      createdAt: now,
      updatedAt: now,
    };
  },

  async createTransactionsBulk(
    userId: string,
    items: Omit<StoredTransaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[]
  ): Promise<StoredTransaction[]> {
    if (items.length === 0) return [];
    const db = getDb();
    const now = new Date().toISOString();
    const created: StoredTransaction[] = [];

    const insertStmt = db.prepare(
      `INSERT INTO transactions (id, user_id, title, amount, type, category, date, payment_method, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    db.exec('BEGIN IMMEDIATE');
    try {
      for (const input of items) {
        const id = generateId();
        const cleanDate = normalizeDateKey(input.date);
        const cleanAmount = round2(input.amount);
        const cleanTitle = input.title.trim();
        const cleanDesc = input.description || '';
        insertStmt.run(
          id,
          userId,
          cleanTitle,
          cleanAmount,
          input.type,
          input.category,
          cleanDate,
          input.paymentMethod,
          cleanDesc,
          now,
          now
        );
        created.push({
          id,
          userId,
          title: cleanTitle,
          amount: cleanAmount,
          type: input.type,
          category: input.category,
          date: cleanDate,
          paymentMethod: input.paymentMethod,
          description: cleanDesc,
          createdAt: now,
          updatedAt: now,
        });
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return created;
  },

  async updateTransaction(
    userId: string,
    txId: string,
    patch: Partial<Omit<StoredTransaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<StoredTransaction | null> {
    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ? LIMIT 1')
      .get(txId, userId);
    if (!existing) return null;

    const now = new Date().toISOString();
    const nextTitle = patch.title !== undefined ? patch.title.trim() : String(existing.title);
    const nextAmount =
      typeof patch.amount === 'number' ? round2(patch.amount) : round2(Number(existing.amount));
    const nextType = patch.type ?? (existing.type === 'income' ? 'income' : 'expense');
    const nextCategory = patch.category ?? String(existing.category);
    const nextDate = patch.date ? normalizeDateKey(patch.date) : String(existing.date);
    const nextPayment = patch.paymentMethod ?? String(existing.payment_method);
    const nextDesc =
      patch.description !== undefined ? patch.description : String(existing.description ?? '');

    db.prepare(
      `UPDATE transactions
       SET title = ?, amount = ?, type = ?, category = ?, date = ?, payment_method = ?, description = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      nextTitle,
      nextAmount,
      nextType,
      nextCategory,
      nextDate,
      nextPayment,
      nextDesc,
      now,
      txId,
      userId
    );

    const updated = db
      .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ? LIMIT 1')
      .get(txId, userId);
    return updated ? mapTxRow(updated) : null;
  },

  async deleteTransaction(userId: string, txId: string): Promise<boolean> {
    const db = getDb();
    const res = db
      .prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
      .run(txId, userId);
    return Number(res.changes) > 0;
  },

  // ---------------- BUDGETS ----------------
  async listBudgets(
    userId: string,
    filter?: { month?: number; year?: number }
  ): Promise<StoredBudget[]> {
    const db = getDb();
    const conditions: string[] = ['user_id = ?'];
    const params: (string | number)[] = [userId];

    if (filter?.month) {
      conditions.push('month = ?');
      params.push(filter.month);
    }
    if (filter?.year) {
      conditions.push('year = ?');
      params.push(filter.year);
    }

    const rows = db
      .prepare(
        `SELECT * FROM budgets
         WHERE ${conditions.join(' AND ')}
         ORDER BY category ASC`
      )
      .all(...params);
    return rows.map(mapBudgetRow);
  },

  async createBudget(
    userId: string,
    input: { category: string; amount: number; month: number; year: number }
  ): Promise<StoredBudget> {
    const db = getDb();
    const id = generateId();
    const now = new Date().toISOString();
    const cleanAmount = round2(input.amount);

    try {
      db.prepare(
        `INSERT INTO budgets (id, user_id, category, amount, month, year, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, userId, input.category, cleanAmount, input.month, input.year, now, now);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw createConflictError(
          `A budget for ${input.category} already exists for this month.`
        );
      }
      throw err;
    }

    return {
      id,
      userId,
      category: input.category,
      amount: cleanAmount,
      month: input.month,
      year: input.year,
      createdAt: now,
      updatedAt: now,
    };
  },

  async updateBudget(
    userId: string,
    budgetId: string,
    patch: Partial<{ category: string; amount: number; month: number; year: number }>
  ): Promise<StoredBudget | null> {
    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM budgets WHERE id = ? AND user_id = ? LIMIT 1')
      .get(budgetId, userId);
    if (!existing) return null;

    const now = new Date().toISOString();
    const nextCategory = patch.category ?? String(existing.category);
    const nextAmount =
      typeof patch.amount === 'number' ? round2(patch.amount) : round2(Number(existing.amount));
    const nextMonth = patch.month ?? Number(existing.month);
    const nextYear = patch.year ?? Number(existing.year);

    try {
      db.prepare(
        `UPDATE budgets
         SET category = ?, amount = ?, month = ?, year = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      ).run(nextCategory, nextAmount, nextMonth, nextYear, now, budgetId, userId);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw createConflictError(
          `A budget for ${nextCategory} already exists for this month.`
        );
      }
      throw err;
    }

    const updated = db
      .prepare('SELECT * FROM budgets WHERE id = ? AND user_id = ? LIMIT 1')
      .get(budgetId, userId);
    return updated ? mapBudgetRow(updated) : null;
  },

  async deleteBudget(userId: string, budgetId: string): Promise<boolean> {
    const db = getDb();
    const res = db
      .prepare('DELETE FROM budgets WHERE id = ? AND user_id = ?')
      .run(budgetId, userId);
    return Number(res.changes) > 0;
  },

  // ---------------- SAVINGS GOALS ----------------
  async listGoals(userId: string): Promise<StoredGoal[]> {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT * FROM savings_goals
         WHERE user_id = ?
         ORDER BY target_date ASC, created_at DESC`
      )
      .all(userId);
    return rows.map(mapGoalRow);
  },

  async createGoal(
    userId: string,
    input: Omit<StoredGoal, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<StoredGoal> {
    const db = getDb();
    const id = generateId();
    const now = new Date().toISOString();
    const cleanTitle = input.title.trim();
    const cleanTarget = round2(input.targetAmount);
    const cleanCurrent = round2(input.currentAmount);
    const cleanDate = normalizeDateKey(input.targetDate);
    const cleanCat = input.category || 'General';
    const cleanNotes = input.notes || '';

    db.prepare(
      `INSERT INTO savings_goals (id, user_id, title, target_amount, current_amount, target_date, category, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      userId,
      cleanTitle,
      cleanTarget,
      cleanCurrent,
      cleanDate,
      cleanCat,
      cleanNotes,
      now,
      now
    );

    return {
      id,
      userId,
      title: cleanTitle,
      targetAmount: cleanTarget,
      currentAmount: cleanCurrent,
      targetDate: cleanDate,
      category: cleanCat,
      notes: cleanNotes,
      createdAt: now,
      updatedAt: now,
    };
  },

  async updateGoal(
    userId: string,
    goalId: string,
    patch: Partial<Omit<StoredGoal, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<StoredGoal | null> {
    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ? LIMIT 1')
      .get(goalId, userId);
    if (!existing) return null;

    const now = new Date().toISOString();
    const nextTitle = patch.title !== undefined ? patch.title.trim() : String(existing.title);
    const nextTarget =
      typeof patch.targetAmount === 'number'
        ? round2(patch.targetAmount)
        : round2(Number(existing.target_amount));
    const nextCurrent =
      typeof patch.currentAmount === 'number'
        ? round2(patch.currentAmount)
        : round2(Number(existing.current_amount));
    const nextDate = patch.targetDate
      ? normalizeDateKey(patch.targetDate)
      : String(existing.target_date);
    const nextCat = patch.category ?? String(existing.category);
    const nextNotes =
      patch.notes !== undefined ? patch.notes : String(existing.notes ?? '');

    db.prepare(
      `UPDATE savings_goals
       SET title = ?, target_amount = ?, current_amount = ?, target_date = ?, category = ?, notes = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      nextTitle,
      nextTarget,
      nextCurrent,
      nextDate,
      nextCat,
      nextNotes,
      now,
      goalId,
      userId
    );

    const updated = db
      .prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ? LIMIT 1')
      .get(goalId, userId);
    return updated ? mapGoalRow(updated) : null;
  },

  async deleteGoal(userId: string, goalId: string): Promise<boolean> {
    const db = getDb();
    const res = db
      .prepare('DELETE FROM savings_goals WHERE id = ? AND user_id = ?')
      .run(goalId, userId);
    return Number(res.changes) > 0;
  },

  // ---------------- REVOKED TOKENS ----------------
  async revokeToken(jti: string, expiresAtUnixSeconds: number): Promise<void> {
    if (!jti) return;
    const db = getDb();
    db.prepare(
      'INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)'
    ).run(jti, Math.floor(expiresAtUnixSeconds));
    const nowUnix = Math.floor(Date.now() / 1000);
    db.prepare('DELETE FROM revoked_tokens WHERE expires_at <= ?').run(nowUnix);
  },

  async isTokenRevoked(jti: string): Promise<boolean> {
    if (!jti) return false;
    const db = getDb();
    const row = db
      .prepare('SELECT 1 FROM revoked_tokens WHERE jti = ? LIMIT 1')
      .get(jti);
    return Boolean(row);
  },
};
