# SpendWise — Smart Personal Finance Tracker

SpendWise is a full-stack personal finance management application built with React, Vite, Tailwind CSS, Express, built-in SQLite (`node:sqlite`), and JWT authentication. It runs locally with zero external database setup — the SQLite database file (`data/spendwise.sqlite`) and schema initialize automatically on startup.

## Key Features

- **Zero-Config Local Persistence**: Uses Node.js 22's built-in SQLite (`node:sqlite`) with WAL mode, foreign keys, unique constraints, indexes, and parameterized queries stored persistently in `data/spendwise.sqlite`.
- **Secure Authentication & Account Isolation**: Registration, login, bcrypt password hashing, JWT authentication (`Authorization: Bearer` held in browser memory), rate-limited auth endpoints, and strict `user_id` scoping on every database read, update, and deletion.
- **Dynamic Dashboard**: Real-time calculation of available balance, monthly income, monthly expenses, net savings rate, 6-month Income vs. Expense chart, monthly expense trend, category spending donut, budget overview, recent transactions, and rule-based financial insights.
- **Transactions Ledger**: Add, edit, and delete income/expense records with live search, type filter, category filter, date range filter, sortable columns, server-side pagination, and formula-safe CSV export.
- **Budget Management**: Monthly category-specific spending limits calculated against actual expense transactions, with progress bars, approaching-limit warnings (80%+), and overspending alerts (>100%).
- **Financial Analytics**: Selectable reporting periods (`3M`, `6M`, `12M`, `YTD`, `All`), calendar-year spending overview, income vs. expense vs. savings composed chart, category breakdowns, average monthly expenses, and income source tables.
- **Savings Goals**: Target amounts, current saved balances, deadlines, progress indicators, and quick contribution updates.
- **Settings & Personalization**: Profile updates, password-verified email changes, secure password rotation, multi-currency formatting (`USD`, `EUR`, `GBP`, `INR`, `CAD`, `AUD`, `JPY`, `SGD`), and persistent light/dark theme toggle.
- **Optional Starter Dataset**: Empty accounts start cleanly with zeroed metrics and offer an explicit one-click **Load starter dataset** button (`POST /api/dashboard/seed-sample`) that writes real entries into the authenticated user's database.

## Architecture & Folder Structure

```text
├── server.ts                       # Express entrypoint (Vite middleware in dev, static dist in prod)
├── server/
│   ├── config/
│   │   ├── env.ts                  # Minimal env config, secure JWT runtime fallback, CORS allowlist
│   │   └── db.ts                   # SQLite connection & automatic schema migrations
│   ├── middleware/
│   │   ├── auth.ts                 # Bearer JWT verification middleware
│   │   └── errorHandler.ts         # Centralized Zod & SQLite safe error handler
│   ├── services/
│   │   ├── store.ts                # Parameterized SQLite repository scoped by user_id
│   │   ├── analyticsService.ts     # Pure math engine for summaries, budgets, analytics, insights
│   │   └── seedService.ts          # Explicit per-user starter dataset writer
│   ├── controllers/                # REST route handlers
│   ├── routes/index.ts             # /api/* routes with express-rate-limit
│   └── utils/                      # Zod validators, bcrypt/JWT helpers, date & rounding utilities
├── src/
│   ├── components/                 # Reusable UI primitives and feature modals
│   ├── context/                    # AuthContext (in-memory JWT) & ThemeContext
│   ├── layouts/AppLayout.tsx       # Responsive sidebar, mobile drawer, top header
│   ├── pages/                      # Auth, Dashboard, Transactions, Budgets, Analytics, Goals, Settings
│   ├── services/api.ts             # Axios client with Bearer interceptor & safe error extractor
│   ├── types/index.ts              # Shared TypeScript interfaces
│   └── utils/                      # Currency/date formatters, categories, CSV escaping
├── tests/spendwise.test.ts         # Automated unit, API, and SQLite persistence tests
├── vercel.json                     # Vercel frontend deployment config
├── render.yaml                     # Render backend deployment blueprint
└── .env.example                    # Minimal documented environment variables
```

## Quick Start (No External Services Needed)

Requires **Node.js 22+**.

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Start the full-stack app** (no `.env` file required for local development):
   ```bash
   npm run dev
   ```
   On startup, SpendWise automatically creates `data/spendwise.sqlite`, runs schema migrations, enables local dev CORS for `localhost` / `127.0.0.1`, and generates a cryptographically strong ephemeral `JWT_SECRET` in memory if one is not set.
3. **Run automated tests**:
   ```bash
   npm test
   ```
4. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

## Environment Configuration

Local development requires **zero environment variables**. For production deployments, configure:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | Optional | Server port (defaults to `3000`). |
| `JWT_SECRET` | Recommended in production | Strong random secret used to sign JWTs so sessions stay valid across server restarts. In local development, a random in-memory secret is generated automatically. |
| `CORS_ORIGIN` | Optional | Comma-separated allowed frontend origins (e.g., `https://spendwise.vercel.app`). |
| `APP_URL` | Optional | Hosted app URL added to the CORS allowlist. |

## Security Approach

- Passwords are salted and hashed server-side using `bcryptjs`.
- JWT tokens (`HS256`, 7-day expiry) are stored strictly in `HttpOnly` cookies — never returned in JSON response bodies or written to `localStorage`/`sessionStorage`.
- Production and HTTPS responses emit `HttpOnly; Secure; SameSite=None; Partitioned` (supporting both HTTPS embedded frames and cross-origin deployments with `credentials: true`).
- `POST /api/auth/logout` revokes the token's `jti` in SQLite (`revoked_tokens`) and clears the cookie so logged-out sessions cannot be replayed.
- All state-changing API requests (`POST`, `PUT`, `PATCH`, `DELETE`) enforce CSRF protection requiring `X-Requested-With` and validating the `Origin` header against the server allowlist.
- All SQLite queries use parameterized placeholders (`?`) with strict allowlisted sort columns and foreign key enforcement.
- All API bodies are validated with Zod, protected routes enforce authenticated `user_id` ownership, and email updates require confirming the current password.
