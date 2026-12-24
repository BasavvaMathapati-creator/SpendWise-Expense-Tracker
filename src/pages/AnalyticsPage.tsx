import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api, extractApiError } from '../services/api';
import type { AnalyticsResponse } from '../types';
import { getCategoryColor } from '../utils/categories';
import { formatCurrency } from '../utils/format';

const PERIODS = [
  { id: '3m', label: '3M' },
  { id: '6m', label: '6M' },
  { id: '12m', label: '12M' },
  { id: 'ytd', label: 'YTD' },
  { id: 'all', label: 'All' },
] as const;

export function AnalyticsPage({ refreshKey }: { refreshKey: number }) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const currency = user?.currency || 'USD';

  const [period, setPeriod] = useState<string>('6m');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getUTCFullYear());
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipBg = isDark ? '#161c2e' : '#ffffff';
  const tooltipBorder = isDark ? '#334155' : '#e2e8f0';
  const tooltipText = isDark ? '#f1f5f9' : '#0f172a';

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<AnalyticsResponse>('/analytics', {
        params: { period, year: selectedYear },
      });
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load financial analytics.'));
    } finally {
      setLoading(false);
    }
  }, [period, selectedYear]);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics, refreshKey]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="p-5 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-32" />
            </Card>
          ))}
        </div>
        <Card className="p-6">
          <Skeleton className="h-72 w-full" />
        </Card>
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
        title="Could not load analytics"
        description={error || 'Unable to compute financial charts.'}
        action={<Button onClick={fetchAnalytics}>Try again</Button>}
      />
    );
  }

  const hasData = data.summary.transactionCount > 0;

  return (
    <div className="space-y-6">
      {/* Reporting controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div
          role="group"
          aria-label="Reporting period"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-1 self-start"
        >
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`h-8 px-3 rounded-md text-xs font-medium transition-colors ${
                period === p.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#121726] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <label htmlFor="analytics-year">Yearly trend:</label>
          <select
            id="analytics-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121726] px-3 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {data.availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Analytics KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Average monthly expense
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(data.summary.avgMonthlyExpenses, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Across {data.summary.monthsCounted} active{' '}
            {data.summary.monthsCounted === 1 ? 'month' : 'months'}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Average monthly income
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(data.summary.avgMonthlyIncome, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Total: {formatCurrency(data.summary.totalIncome, currency, { compact: true })}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Net savings & rate
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
            {formatCurrency(data.summary.netSavings, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.summary.savingsRate.toFixed(1)}% of period income saved
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Highest spending category
          </p>
          <p className="mt-2 font-display text-xl font-semibold truncate text-slate-900 dark:text-white">
            {data.summary.highestCategory?.category || 'None'}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.summary.highestCategory
              ? `${formatCurrency(data.summary.highestCategory.amount, currency)} · ${data.summary.highestCategory.percentage.toFixed(1)}%`
              : 'No expenses in selected period'}
          </p>
        </Card>
      </div>

      {!hasData ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="No records in this reporting window"
          description="Try selecting a wider timeframe or add income and expense transactions to generate dynamic visualizations."
        />
      ) : (
        <>
          {/* Income vs Expense & Net Savings Trend */}
          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Monthly income, expenses & net savings
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Comparison across the selected reporting window
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                  Income
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" />
                  Expenses
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-3.5 bg-indigo-600 dark:bg-indigo-400" />
                  Net savings
                </span>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={data.monthlyTrend}
                  margin={{ top: 8, right: 12, left: -4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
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
                    formatter={(val, name) => [
                      formatCurrency(Number(val ?? 0), currency),
                      String(name) === 'income'
                        ? 'Income'
                        : String(name) === 'expense'
                          ? 'Expenses'
                          : 'Net savings',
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
                    fill={isDark ? '#FB7185' : '#E11D48'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                  <Line
                    type="monotone"
                    dataKey="savings"
                    stroke={isDark ? '#818CF8' : '#3730A3'}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Category Breakdown + Yearly Spending Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <Card className="lg:col-span-6 p-5 sm:p-6 flex flex-col">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Category-wise spending
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Total outflow broken down by expense category
                </p>
              </div>
              {data.categorySpending.length === 0 ? (
                <div className="flex flex-1 min-h-60 items-center justify-center text-sm text-slate-400">
                  No expenses in this period.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center flex-1">
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.categorySpending}
                          dataKey="amount"
                          nameKey="category"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {data.categorySpending.map((entry, idx) => (
                            <Cell
                              key={entry.category}
                              fill={getCategoryColor(entry.category, idx)}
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
                  <ul className="space-y-2 text-xs">
                    {data.categorySpending.map((cat, idx) => (
                      <li
                        key={cat.category}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: getCategoryColor(cat.category, idx) }}
                          />
                          <span className="truncate text-slate-700 dark:text-slate-200">
                            {cat.category}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {cat.percentage.toFixed(1)}% ·{' '}
                          {formatCurrency(cat.amount, currency, { compact: true })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            <Card className="lg:col-span-6 p-5 sm:p-6 flex flex-col">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Monthly savings trend
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Net amount retained each month (income minus expenses)
                </p>
              </div>
              <div className="h-60 w-full mt-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data.monthlyTrend}
                    margin={{ top: 8, right: 10, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="savingsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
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
                        'Net savings',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="savings"
                      stroke={isDark ? '#818CF8' : '#3730A3'}
                      strokeWidth={2}
                      fill="url(#savingsGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Yearly Spending Trend */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {selectedYear} annual spending overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calendar-year monthly expense totals for {selectedYear}
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.yearlyTrend}
                  margin={{ top: 6, right: 8, left: -8, bottom: 0 }}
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
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      border: `1px solid ${tooltipBorder}`,
                      borderRadius: '8px',
                      color: tooltipText,
                      fontSize: '12px',
                    }}
                    formatter={(val) => [
                      formatCurrency(Number(val ?? 0), currency),
                      'Expense',
                    ]}
                  />
                  <Bar
                    dataKey="expense"
                    fill={isDark ? '#A78BFA' : '#7C3AED'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Income Sources Table */}
          {data.incomeByCategory.length > 0 && (
            <Card className="overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Income sources breakdown
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="px-5 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Entries</th>
                      <th className="px-4 py-3 text-right">Share</th>
                      <th className="px-5 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {data.incomeByCategory.map((item) => (
                      <tr key={item.category}>
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {item.category}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {item.count}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {item.percentage.toFixed(1)}%
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(item.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
