import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';

export type StorageBackend = 'sqlite';

const DEFAULT_SQLITE_PATH = path.resolve(process.cwd(), 'data', 'spendwise.sqlite');

let dbInstance: DatabaseSync | null = null;
let activeDbPath: string = DEFAULT_SQLITE_PATH;

export function getStorageBackend(): StorageBackend {
  return 'sqlite';
}

export function getDatabasePath(): string {
  return activeDbPath;
}

function runMigrations(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK(length(trim(name)) >= 2),
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD'
        CHECK(currency IN ('USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY', 'SGD')),
      theme TEXT NOT NULL DEFAULT 'light'
        CHECK(theme IN ('light', 'dark')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL CHECK(length(trim(title)) >= 1),
      amount REAL NOT NULL CHECK(amount > 0),
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_user_date
      ON transactions(user_id, date DESC, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_transactions_user_type_category
      ON transactions(user_id, type, category);

    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount > 0),
      month INTEGER NOT NULL CHECK(month >= 1 AND month <= 12),
      year INTEGER NOT NULL CHECK(year >= 2000 AND year <= 2100),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, category, month, year),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_budgets_user_period
      ON budgets(user_id, year, month);

    CREATE TABLE IF NOT EXISTS savings_goals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL CHECK(length(trim(title)) >= 1),
      target_amount REAL NOT NULL CHECK(target_amount > 0),
      current_amount REAL NOT NULL DEFAULT 0 CHECK(current_amount >= 0),
      target_date TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_goals_user_target
      ON savings_goals(user_id, target_date ASC);

    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_revoked_tokens_exp
      ON revoked_tokens(expires_at);
  `);
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    connectDatabase();
  }
  return dbInstance!;
}

export function connectDatabase(customFilePath?: string): StorageBackend {
  const targetPath = customFilePath
    ? path.resolve(customFilePath)
    : DEFAULT_SQLITE_PATH;

  if (dbInstance && activeDbPath === targetPath) {
    return 'sqlite';
  }

  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  runMigrations(db);
  dbInstance = db;
  activeDbPath = targetPath;

  if (!customFilePath) {
    console.log(`[SpendWise] SQLite database ready at ${targetPath}`);
  }
  return 'sqlite';
}

export function disconnectDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
