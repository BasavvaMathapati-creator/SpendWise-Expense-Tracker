import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Database,
  Info,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api, extractApiError } from '../services/api';
import type { DashboardSummary, FinancialInsight, Transaction } from '../types';
import { getCategoryColor } from '../utils/categories';
import { formatCurrency, formatDateCompact } from '../utils/format';

interface DashboardPageProps {
  refreshKey: number;
  onAddTransaction: (type?: 'income' | 'expense') => void;
  onEditTransaction: (tx: Transaction) => void;
  onDataChanged: () => void;
}

export function DashboardPage({
  refreshKey,
  onAddTransaction,
  onEditTransaction,
  onDataChanged,
}: DashboardPageProps) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const currency = user?.currency || 'USD';

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipBg = isDark ? '#161c2e' : '#ffffff';
  const tooltipBorder = isDark ? '#334155' : '#e2e8f0';
  const tooltipText = isDark ? '#f1f5f9' : '#0f172a';

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<DashboardSummary>('/dashboard/summary');
      setSummary(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load dashboard summary.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary, refreshKey]);

  const handleLoadSampleData = async () => {
    setSeeding(true);
    try {
      const res = await api.post<{
        transactionsCreated: number;
        budgetsCreated: number;
        goalsCreated: number;
      }>('/dashboard/seed-sample');
      toast.success(
        `Added ${res.data.transactionsCreated} transactions, ${res.data.budgetsCreated} budgets, and ${res.data.goalsCreated} goals.`
      );
      onDataChanged();
      await fetchSummary();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not load sample data.'));
    } finally {
      setSeeding(false);
    }
  };

  const renderInsightIcon = (kind: FinancialInsight['kind']) => {
    switch (kind) {
      case 'alert':
        return (
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
        );
      case 'warning':
        return (
          <TrendingUp className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
        );
      case 'positive':
        return (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
        );
      default:
        return (
          <Info className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400 mt-0.5" />
        );
    }
  };

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="p-5 space-y-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-36" />
              <Skeleton className="h-3 w-24" />
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 p-6">
            <Skeleton className="h-72 w-full" />
          </Card>
          <Card className="lg:col-span-5 p-6">
            <Skeleton className="h-72 w-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
        title="Could not load dashboard"
        description={error || 'Something went wrong while fetching your summary.'}
        action={<Button onClick={fetchSummary}>Try again</Button>}
      />
    );
  }

  const isEmpty = summary.totals.transactionCount === 0;

  return (
    <div className="space-y-6">
      {/* Subtle welcome strip */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Reporting period · {summary.period.label}
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user?.name?.split(' ')[0] || 'there'}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAddTransaction('income')}
          >
            <ArrowDownRight className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Log income
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAddTransaction('expense')}
          >
            <ArrowUpRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            Log expense
          </Button>
        </div>
      </div>

      {/* First-run empty onboarding banner */}
      {isEmpty && (
        <EmptyState
          icon={<Wallet className="h-5 w-5 text-indigo-700 dark:text-indigo-300" />}
          title="Your financial ledger is ready"
          description="Add your first income or expense transaction to see real calculations, charts, budgets, and rule-based insights — or load a starter dataset of real records into your account to explore every chart immediately."
          action={
            <Button onClick={() => onAddTransaction('expense')}>
              <Plus className="h-4 w-4" />
              Add first transaction
            </Button>
          }
          secondaryAction={
            <Button
              variant="outline"
              onClick={handleLoadSampleData}
              isLoading={seeding}
            >
              <Database className="h-4 w-4" />
              Load starter dataset
            </Button>
          }
        />
      )}

      {/* 4-column KPI Strip */}
      <section
        aria-label="Key financial metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Available balance</span>
            <Wallet className="h-4 w-4 text-indigo-700 dark:text-indigo-400" />
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(summary.totals.availableBalance, currency)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.totals.transactionCount} recorded{' '}
            {summary.totals.transactionCount === 1 ? 'entry' : 'entries'}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Income ({summary.period.label.split(' ')[0]})</span>
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(summary.totals.currentMonthIncome, currency)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.totals.incomeDeltaPct === null
              ? `All-time: ${formatCurrency(summary.totals.totalIncome, currency, { compact: true })}`
              : `${summary.totals.incomeDeltaPct >= 0 ? '+' : ''}${summary.totals.incomeDeltaPct.toFixed(1)}% vs prior month`}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Expenses ({summary.period.label.split(' ')[0]})</span>
            <TrendingDown className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-rose-700 dark:text-rose-400">
            {formatCurrency(summary.totals.currentMonthExpenses, currency)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.totals.expenseDeltaPct === null
              ? `All-time: ${formatCurrency(summary.totals.totalExpenses, currency, { compact: true })}`
              : `${summary.totals.expenseDeltaPct >= 0 ? '+' : ''}${summary.totals.expenseDeltaPct.toFixed(1)}% vs prior month`}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Savings overview</span>
            <CheckCircle2 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(summary.totals.currentMonthSavings, currency)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.totals.currentMonthIncome > 0
              ? `${summary.totals.currentSavingsRate.toFixed(1)}% savings rate this month`
              : `${summary.goalsOverview.count} active savings ${summary.goalsOverview.count === 1 ? 'goal' : 'goals'}`}
          </p>
        </Card>
      </section>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Card className="lg:col-span-7 p-5 sm:p-6 flex flex-col">
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Income vs expense
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Last 6 months of recorded cash flow
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-700 dark:bg-indigo-400" />
                Expense
              </span>
            </div>
          </div>

          <div className="h-64 w-full mt-auto">
            {isEmpty ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400 dark:text-slate-500">
                No cash flow data recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={summary.monthlySeries}
                  margin={{ top: 4, right: 8, left: -8, bottom: 0 }}
                  barGap={6}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      formatCurrency(v, currency, { compact: true })
                    }
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark
                        ? 'rgba(148,163,184,0.08)'
                        : 'rgba(15,23,42,0.04)',
                    }}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      border: `1px solid ${tooltipBorder}`,
                      borderRadius: '8px',
                      color: tooltipText,
                      fontSize: '12px',
                    }}
                    formatter={(value, name) => [
                      formatCurrency(Number(value ?? 0), currency),
                      String(name) === 'income' ? 'Income' : 'Expense',
                    ]}
                  />
                  <Bar
                    dataKey="income"
                    fill={isDark ? '#10B981' : '#059669'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    dataKey="expense"
                    fill={isDark ? '#818CF8' : '#3730A3'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5 p-5 sm:p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Category spending
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Expense distribution for {summary.period.label}
            </p>
          </div>

          {summary.categoryBreakdown.length === 0 ? (
            <div className="flex flex-1 min-h-64 items-center justify-center text-sm text-slate-400 dark:text-slate-500">
              No expenses recorded this month.
            </div>
          ) : (
            <div className="flex flex-1 flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
              <div className="h-52 w-52 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.categoryBreakdown}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {summary.categoryBreakdown.map((entry, i) => (
                        <Cell
                          key={entry.category}
                          fill={getCategoryColor(entry.category, i)}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        border: `1px solid ${tooltipBorder}`,
                        borderRadius: '8px',
                        color: tooltipText,
                        fontSize: '12px',
                      }}
                      formatter={(val) =>
                        formatCurrency(Number(val ?? 0), currency)
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="w-full min-w-0 space-y-2.5 text-sm">
                {summary.categoryBreakdown.slice(0, 6).map((item, i) => (
                  <li
                    key={item.category}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{ backgroundColor: getCategoryColor(item.category, i) }}
                      />
                      <span className="truncate text-slate-700 dark:text-slate-200">
                        {item.category}
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {item.percentage.toFixed(0)}% ·{' '}
                      {formatCurrency(item.amount, currency, { compact: true })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      {/* Expense Trend + Smart Financial Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Card className="lg:col-span-7 p-5 sm:p-6 flex flex-col">
          <div className="mb-5">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Monthly expense trend
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Outflow trajectory over the past six months
            </p>
          </div>
          <div className="h-60 w-full mt-auto">
            {isEmpty ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400 dark:text-slate-500">
                Add expense entries to track monthly momentum.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={summary.monthlySeries}
                  margin={{ top: 6, right: 12, left: -8, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="expenseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={isDark ? '#8B5CF6' : '#7C3AED'}
                        stopOpacity={0.28}
                      />
                      <stop
                        offset="95%"
                        stopColor={isDark ? '#8B5CF6' : '#7C3AED'}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      formatCurrency(v, currency, { compact: true })
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      border: `1px solid ${tooltipBorder}`,
                      borderRadius: '8px',
                      color: tooltipText,
                      fontSize: '12px',
                    }}
                    formatter={(val) => [
                      formatCurrency(Number(val ?? 0), currency),
                      'Expenses',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    stroke={isDark ? '#A78BFA' : '#7C3AED'}
                    strokeWidth={2}
                    fill="url(#expenseAreaGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5 p-5 sm:p-6 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Financial insights
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calculated from your real spending records
              </p>
            </div>
          </div>

          <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/80 flex-1">
            {summary.insights.map((insight) => (
              <li key={insight.id} className="py-3.5 first:pt-1 last:pb-0 flex gap-3">
                {renderInsightIcon(insight.kind)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {insight.title}
                    </p>
                    {insight.metric && (
                      <span
                        className={`font-mono text-xs font-medium tabular-nums shrink-0 ${
                          insight.kind === 'alert'
                            ? 'text-rose-600 dark:text-rose-400'
                            : insight.kind === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : insight.kind === 'positive'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {insight.metric}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {insight.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Recent Transactions + Budget Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Card className="lg:col-span-7 p-5 sm:p-6 flex flex-col">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recent transactions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Latest activity in your account
              </p>
            </div>
            <Link
              to="/transactions"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 whitespace-nowrap shrink-0"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {summary.recentTransactions.length === 0 ? (
            <div className="flex flex-1 min-h-40 items-center justify-center text-sm text-slate-400 dark:text-slate-500">
              Your latest transactions will appear here.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {summary.recentTransactions.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {tx.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {tx.category} · {formatDateCompact(tx.date)} · {tx.paymentMethod}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-medium tabular-nums shrink-0 ${
                      tx.type === 'income'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount, currency)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 p-5 sm:p-6 flex flex-col">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Budget overview
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {summary.budgetOverview.budgets.length > 0
                  ? `${summary.budgetOverview.utilization.toFixed(0)}% of ${formatCurrency(summary.budgetOverview.totalBudgeted, currency)} used`
                  : 'Monthly category limits'}
              </p>
            </div>
            <Link
              to="/budgets"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 whitespace-nowrap shrink-0"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {summary.budgetOverview.budgets.length === 0 ? (
            <div className="flex flex-1 min-h-40 flex-col items-center justify-center text-center gap-3">
              <p className="text-sm text-slate-400 dark:text-slate-500">
                No budgets configured for {summary.period.label}.
              </p>
              <Link to="/budgets">
                <Button variant="outline" size="sm">
                  Create a budget
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {summary.budgetOverview.budgets.slice(0, 5).map((b) => {
                const barWidth = Math.min(100, b.utilization);
                const barColor =
                  b.status === 'exceeded'
                    ? 'bg-rose-600 dark:bg-rose-500'
                    : b.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-indigo-700 dark:bg-indigo-500';

                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {b.category}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {formatCurrency(b.spent, currency, { compact: true })} /{' '}
                        {formatCurrency(b.amount, currency, { compact: true })}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={
                          b.status === 'exceeded'
                            ? 'text-rose-600 dark:text-rose-400 font-medium'
                            : b.status === 'warning'
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {b.status === 'exceeded'
                          ? `Over by ${formatCurrency(Math.abs(b.remaining), currency)}`
                          : b.status === 'warning'
                            ? `Approaching limit (${b.utilization.toFixed(0)}%)`
                            : `${formatCurrency(b.remaining, currency)} remaining`}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {b.utilization.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
