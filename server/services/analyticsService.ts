import { round2 } from '../utils/security';
import type { StoredBudget, StoredGoal, StoredTransaction } from './store';

export interface MonthlyPoint {
  monthKey: string; // YYYY-MM
  label: string; // e.g. Dec 2026
  shortLabel: string; // e.g. Dec
  income: number;
  expense: number;
  savings: number;
  savingsRate: number;
}

export interface CategorySlice {
  category: string;
  amount: number;
  percentage: number;
  count: number;
}

export interface BudgetWithUsage extends StoredBudget {
  spent: number;
  remaining: number;
  utilization: number;
  status: 'on_track' | 'warning' | 'exceeded';
}

export interface FinancialInsight {
  id: string;
  kind: 'info' | 'positive' | 'warning' | 'alert';
  title: string;
  description: string;
  metric?: string;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getCurrentMonthYear(reference = new Date()): {
  year: number;
  month: number;
  monthKey: string;
} {
  const year = reference.getUTCFullYear();
  const month = reference.getUTCMonth() + 1;
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  return { year, month, monthKey };
}

export function getPreviousMonthKey(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getMonthKeyOffset(year: number, month: number, offset: number): {
  year: number;
  month: number;
  monthKey: string;
  label: string;
  shortLabel: string;
} {
  const d = new Date(Date.UTC(year, month - 1 + offset, 1));
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const shortLabel = MONTH_NAMES[m - 1];
  return {
    year: y,
    month: m,
    monthKey: `${y}-${String(m).padStart(2, '0')}`,
    label: `${shortLabel} ${y}`,
    shortLabel,
  };
}

export function computeBudgetsWithUsage(
  budgets: StoredBudget[],
  transactions: StoredTransaction[]
): BudgetWithUsage[] {
  // Pre-aggregate expense transactions by YYYY-MM + category
  const spentMap = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const mk = tx.date.slice(0, 7);
    const key = `${mk}::${tx.category}`;
    spentMap.set(key, (spentMap.get(key) || 0) + tx.amount);
  }

  return budgets.map((b) => {
    const mk = `${b.year}-${String(b.month).padStart(2, '0')}`;
    const spent = round2(spentMap.get(`${mk}::${b.category}`) || 0);
    const remaining = round2(b.amount - spent);
    const utilization = b.amount > 0 ? round2((spent / b.amount) * 100) : 0;
    let status: BudgetWithUsage['status'] = 'on_track';
    if (utilization > 100) status = 'exceeded';
    else if (utilization >= 80) status = 'warning';

    return {
      ...b,
      spent,
      remaining,
      utilization,
      status,
    };
  });
}

export function generateInsights(params: {
  currentMonthKey: string;
  prevMonthKey: string;
  currentExpenses: number;
  prevExpenses: number;
  currentIncome: number;
  currentSavings: number;
  categoryTotalsCurrent: Map<string, number>;
  categoryTotalsPrev: Map<string, number>;
  budgets: BudgetWithUsage[];
  monthlySeries: MonthlyPoint[];
  totalTransactions: number;
}): FinancialInsight[] {
  const insights: FinancialInsight[] = [];

  if (params.totalTransactions === 0) {
    return [
      {
        id: 'empty-start',
        kind: 'info',
        title: 'Start logging your cash flow',
        description:
          'Add your first income or expense transactions to unlock personalized spending patterns, budget alerts, and savings trends.',
      },
    ];
  }

  // 1. Budget overspending & approaching-limit alerts
  const exceeded = params.budgets.filter((b) => b.status === 'exceeded');
  const warning = params.budgets.filter((b) => b.status === 'warning');

  if (exceeded.length > 0) {
    const worst = [...exceeded].sort((a, b) => b.utilization - a.utilization)[0];
    insights.push({
      id: `budget-over-${worst.id}`,
      kind: 'alert',
      title: `${worst.category} budget exceeded`,
      description: `You have used ${worst.utilization.toFixed(0)}% of your ${worst.category} limit this month across ${exceeded.length} over-budget ${exceeded.length === 1 ? 'category' : 'categories'}.`,
      metric: `${worst.utilization.toFixed(0)}%`,
    });
  } else if (warning.length > 0) {
    const closest = [...warning].sort((a, b) => b.utilization - a.utilization)[0];
    insights.push({
      id: `budget-warn-${closest.id}`,
      kind: 'warning',
      title: `${closest.category} approaching limit`,
      description: `You have spent ${closest.utilization.toFixed(0)}% of your ${closest.category} budget this month. Keep remaining spending disciplined.`,
      metric: `${closest.utilization.toFixed(0)}%`,
    });
  }

  // 2. Highest expense category this month
  if (params.currentExpenses > 0 && params.categoryTotalsCurrent.size > 0) {
    const sorted = Array.from(params.categoryTotalsCurrent.entries()).sort(
      (a, b) => b[1] - a[1]
    );
    const [topCategory, topAmount] = sorted[0];
    const share = (topAmount / params.currentExpenses) * 100;
    insights.push({
      id: 'top-expense-category',
      kind: 'info',
      title: `${topCategory} is your largest expense`,
      description: `${topCategory} represents ${share.toFixed(1)}% of this month's total spending.`,
      metric: `${share.toFixed(0)}%`,
    });
  }

  // 3. Month-over-month expense comparison
  if (params.prevExpenses > 0 && params.currentExpenses > 0) {
    const diff = params.currentExpenses - params.prevExpenses;
    const pct = (diff / params.prevExpenses) * 100;
    if (pct > 5) {
      insights.push({
        id: 'mom-spend-up',
        kind: 'warning',
        title: 'Spending increased vs last month',
        description: `Total expenses are up ${pct.toFixed(1)}% compared to the prior month. Review discretionary categories to bring monthly outflow back down.`,
        metric: `+${pct.toFixed(1)}%`,
      });
    } else if (pct < -5) {
      insights.push({
        id: 'mom-spend-down',
        kind: 'positive',
        title: 'Spending reduced vs last month',
        description: `Expenses are down ${Math.abs(pct).toFixed(1)}% compared to last month, freeing up additional room for savings.`,
        metric: `${pct.toFixed(1)}%`,
      });
    } else {
      insights.push({
        id: 'mom-spend-steady',
        kind: 'positive',
        title: 'Consistent monthly spending',
        description: `Your expenses are tracking within ${Math.abs(pct).toFixed(1)}% of last month's total.`,
        metric: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
      });
    }
  }

  // 4. Biggest category increase vs previous month
  let maxIncreaseCat = '';
  let maxIncreaseAmt = 0;
  let maxIncreasePct = 0;
  for (const [cat, curr] of params.categoryTotalsCurrent.entries()) {
    const prev = params.categoryTotalsPrev.get(cat) || 0;
    if (prev > 0 && curr > prev) {
      const delta = curr - prev;
      const pct = (delta / prev) * 100;
      if (delta > maxIncreaseAmt && pct >= 10) {
        maxIncreaseAmt = delta;
        maxIncreaseCat = cat;
        maxIncreasePct = pct;
      }
    }
  }
  if (maxIncreaseCat) {
    insights.push({
      id: `cat-jump-${maxIncreaseCat}`,
      kind: 'warning',
      title: `${maxIncreaseCat} rose the most`,
      description: `Compared with last month, ${maxIncreaseCat} spending increased by ${maxIncreasePct.toFixed(0)}%. Consider setting or tightening a category budget.`,
      metric: `+${maxIncreasePct.toFixed(0)}%`,
    });
  }

  // 5. Monthly savings rate trend
  if (params.currentIncome > 0) {
    const rate = (params.currentSavings / params.currentIncome) * 100;
    if (rate >= 20) {
      insights.push({
        id: 'savings-rate-strong',
        kind: 'positive',
        title: 'Strong monthly savings rate',
        description: `You saved ${rate.toFixed(1)}% of your income this month, meeting the widely used 20% savings benchmark.`,
        metric: `${rate.toFixed(0)}%`,
      });
    } else if (rate > 0) {
      insights.push({
        id: 'savings-rate-building',
        kind: 'info',
        title: 'Room to raise your savings rate',
        description: `You are currently saving ${rate.toFixed(1)}% of your monthly income. Shifting a small portion of discretionary expenses can help reach 20%.`,
        metric: `${rate.toFixed(0)}%`,
      });
    } else {
      insights.push({
        id: 'savings-rate-negative',
        kind: 'alert',
        title: 'Expenses exceed income this month',
        description:
          'Your outflow is currently above your recorded income for this month. Pause non-essential spending or verify all income entries are logged.',
        metric: `${rate.toFixed(0)}%`,
      });
    }
  }

  return insights.slice(0, 5);
}

export function computeDashboardSummary(
  transactions: StoredTransaction[],
  budgets: StoredBudget[],
  goals: StoredGoal[],
  reference = new Date()
) {
  const { year, month, monthKey } = getCurrentMonthYear(reference);
  const prevMonthKey = getPreviousMonthKey(year, month);

  let totalIncome = 0;
  let totalExpense = 0;
  let currentMonthIncome = 0;
  let currentMonthExpense = 0;
  let prevMonthIncome = 0;
  let prevMonthExpense = 0;

  const monthlyMap = new Map<string, { income: number; expense: number }>();
  const currentCatMap = new Map<string, { amount: number; count: number }>();
  const prevCatMap = new Map<string, number>();

  for (const tx of transactions) {
    const mk = tx.date.slice(0, 7);
    const bucket = monthlyMap.get(mk) || { income: 0, expense: 0 };

    if (tx.type === 'income') {
      totalIncome += tx.amount;
      bucket.income += tx.amount;
      if (mk === monthKey) currentMonthIncome += tx.amount;
      if (mk === prevMonthKey) prevMonthIncome += tx.amount;
    } else {
      totalExpense += tx.amount;
      bucket.expense += tx.amount;
      if (mk === monthKey) {
        currentMonthExpense += tx.amount;
        const curr = currentCatMap.get(tx.category) || { amount: 0, count: 0 };
        curr.amount += tx.amount;
        curr.count += 1;
        currentCatMap.set(tx.category, curr);
      }
      if (mk === prevMonthKey) {
        prevMonthExpense += tx.amount;
        prevCatMap.set(tx.category, (prevCatMap.get(tx.category) || 0) + tx.amount);
      }
    }

    monthlyMap.set(mk, bucket);
  }

  const totalBalance = round2(totalIncome - totalExpense);
  const currentMonthSavings = round2(currentMonthIncome - currentMonthExpense);
  const currentSavingsRate =
    currentMonthIncome > 0
      ? round2((currentMonthSavings / currentMonthIncome) * 100)
      : 0;

  const incomeDeltaPct =
    prevMonthIncome > 0
      ? round2(((currentMonthIncome - prevMonthIncome) / prevMonthIncome) * 100)
      : null;
  const expenseDeltaPct =
    prevMonthExpense > 0
      ? round2(((currentMonthExpense - prevMonthExpense) / prevMonthExpense) * 100)
      : null;

  // Build trailing 6-month series
  const monthlySeries: MonthlyPoint[] = [];
  for (let i = -5; i <= 0; i++) {
    const info = getMonthKeyOffset(year, month, i);
    const bucket = monthlyMap.get(info.monthKey) || { income: 0, expense: 0 };
    const inc = round2(bucket.income);
    const exp = round2(bucket.expense);
    const sav = round2(inc - exp);
    monthlySeries.push({
      monthKey: info.monthKey,
      label: info.label,
      shortLabel: info.shortLabel,
      income: inc,
      expense: exp,
      savings: sav,
      savingsRate: inc > 0 ? round2((sav / inc) * 100) : 0,
    });
  }

  const categoryBreakdown: CategorySlice[] = Array.from(currentCatMap.entries())
    .map(([category, data]) => ({
      category,
      amount: round2(data.amount),
      count: data.count,
      percentage:
        currentMonthExpense > 0
          ? round2((data.amount / currentMonthExpense) * 100)
          : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const currentMonthBudgets = budgets.filter(
    (b) => b.month === month && b.year === year
  );
  const budgetsWithUsage = computeBudgetsWithUsage(currentMonthBudgets, transactions);
  const totalBudgeted = round2(
    budgetsWithUsage.reduce((acc, b) => acc + b.amount, 0)
  );
  const totalBudgetSpent = round2(
    budgetsWithUsage.reduce((acc, b) => acc + b.spent, 0)
  );
  const overallBudgetUtilization =
    totalBudgeted > 0 ? round2((totalBudgetSpent / totalBudgeted) * 100) : 0;

  const totalSavedGoals = round2(goals.reduce((acc, g) => acc + g.currentAmount, 0));
  const totalTargetGoals = round2(goals.reduce((acc, g) => acc + g.targetAmount, 0));

  const currentCatTotalsOnly = new Map<string, number>();
  for (const [k, v] of currentCatMap.entries()) {
    currentCatTotalsOnly.set(k, round2(v.amount));
  }

  const insights = generateInsights({
    currentMonthKey: monthKey,
    prevMonthKey,
    currentExpenses: round2(currentMonthExpense),
    prevExpenses: round2(prevMonthExpense),
    currentIncome: round2(currentMonthIncome),
    currentSavings: currentMonthSavings,
    categoryTotalsCurrent: currentCatTotalsOnly,
    categoryTotalsPrev: prevCatMap,
    budgets: budgetsWithUsage,
    monthlySeries,
    totalTransactions: transactions.length,
  });

  return {
    period: { month, year, monthKey, label: `${MONTH_NAMES[month - 1]} ${year}` },
    totals: {
      availableBalance: totalBalance,
      totalIncome: round2(totalIncome),
      totalExpenses: round2(totalExpense),
      currentMonthIncome: round2(currentMonthIncome),
      currentMonthExpenses: round2(currentMonthExpense),
      currentMonthSavings,
      currentSavingsRate,
      prevMonthIncome: round2(prevMonthIncome),
      prevMonthExpenses: round2(prevMonthExpense),
      incomeDeltaPct,
      expenseDeltaPct,
      transactionCount: transactions.length,
    },
    monthlySeries,
    categoryBreakdown,
    budgetOverview: {
      totalBudgeted,
      totalSpent: totalBudgetSpent,
      remaining: round2(totalBudgeted - totalBudgetSpent),
      utilization: overallBudgetUtilization,
      budgets: budgetsWithUsage.sort((a, b) => b.utilization - a.utilization),
      alertsCount: budgetsWithUsage.filter((b) => b.status !== 'on_track').length,
    },
    goalsOverview: {
      count: goals.length,
      totalSaved: totalSavedGoals,
      totalTarget: totalTargetGoals,
      completionRate:
        totalTargetGoals > 0
          ? round2((totalSavedGoals / totalTargetGoals) * 100)
          : 0,
      items: goals.slice(0, 3),
    },
    recentTransactions: transactions.slice(0, 6),
    insights,
  };
}

export function computeAnalytics(
  transactions: StoredTransaction[],
  options: { period?: string; year?: number },
  reference = new Date()
) {
  const { year: currYear, month: currMonth } = getCurrentMonthYear(reference);
  const selectedYear =
    options.year && options.year >= 2000 && options.year <= 2100
      ? options.year
      : currYear;
  const period = options.period || '6m';

  let startMonthKey = '';
  const endMonthKey = `${currYear}-${String(currMonth).padStart(2, '0')}`;
  let monthKeysInWindow: {
    monthKey: string;
    label: string;
    shortLabel: string;
  }[] = [];

  if (period === '3m') {
    for (let i = -2; i <= 0; i++) {
      monthKeysInWindow.push(getMonthKeyOffset(currYear, currMonth, i));
    }
    startMonthKey = monthKeysInWindow[0].monthKey;
  } else if (period === '12m') {
    for (let i = -11; i <= 0; i++) {
      monthKeysInWindow.push(getMonthKeyOffset(currYear, currMonth, i));
    }
    startMonthKey = monthKeysInWindow[0].monthKey;
  } else if (period === 'ytd') {
    for (let m = 1; m <= currMonth; m++) {
      monthKeysInWindow.push({
        monthKey: `${currYear}-${String(m).padStart(2, '0')}`,
        label: `${MONTH_NAMES[m - 1]} ${currYear}`,
        shortLabel: MONTH_NAMES[m - 1],
      });
    }
    startMonthKey = `${currYear}-01`;
  } else if (period === 'all') {
    const uniqueKeys = Array.from(
      new Set(transactions.map((t) => t.date.slice(0, 7)))
    ).sort();
    monthKeysInWindow = uniqueKeys.map((mk) => {
      const [y, m] = mk.split('-').map(Number);
      return {
        monthKey: mk,
        label: `${MONTH_NAMES[(m || 1) - 1]} ${y}`,
        shortLabel: MONTH_NAMES[(m || 1) - 1],
      };
    });
    startMonthKey = uniqueKeys[0] || endMonthKey;
  } else {
    // default 6m
    for (let i = -5; i <= 0; i++) {
      monthKeysInWindow.push(getMonthKeyOffset(currYear, currMonth, i));
    }
    startMonthKey = monthKeysInWindow[0].monthKey;
  }

  const monthlyMap = new Map<string, { income: number; expense: number }>();
  const expenseCatMap = new Map<string, { amount: number; count: number }>();
  const incomeCatMap = new Map<string, { amount: number; count: number }>();
  const yearlyMap = new Map<number, { income: number; expense: number }>();

  let totalIncome = 0;
  let totalExpense = 0;
  let matchedCount = 0;

  for (const tx of transactions) {
    const mk = tx.date.slice(0, 7);
    const txYear = Number(tx.date.slice(0, 4));
    const txMonth = Number(tx.date.slice(5, 7));

    // Yearly chart for selected calendar year
    if (txYear === selectedYear) {
      const yBucket = yearlyMap.get(txMonth) || { income: 0, expense: 0 };
      if (tx.type === 'income') yBucket.income += tx.amount;
      else yBucket.expense += tx.amount;
      yearlyMap.set(txMonth, yBucket);
    }

    // Windowed metrics
    if (period !== 'all' && (mk < startMonthKey || mk > endMonthKey)) {
      continue;
    }

    matchedCount += 1;
    const mBucket = monthlyMap.get(mk) || { income: 0, expense: 0 };
    if (tx.type === 'income') {
      totalIncome += tx.amount;
      mBucket.income += tx.amount;
      const c = incomeCatMap.get(tx.category) || { amount: 0, count: 0 };
      c.amount += tx.amount;
      c.count += 1;
      incomeCatMap.set(tx.category, c);
    } else {
      totalExpense += tx.amount;
      mBucket.expense += tx.amount;
      const c = expenseCatMap.get(tx.category) || { amount: 0, count: 0 };
      c.amount += tx.amount;
      c.count += 1;
      expenseCatMap.set(tx.category, c);
    }
    monthlyMap.set(mk, mBucket);
  }

  const monthlyTrend: MonthlyPoint[] = monthKeysInWindow.map((info) => {
    const b = monthlyMap.get(info.monthKey) || { income: 0, expense: 0 };
    const inc = round2(b.income);
    const exp = round2(b.expense);
    const sav = round2(inc - exp);
    return {
      monthKey: info.monthKey,
      label: info.label,
      shortLabel: info.shortLabel,
      income: inc,
      expense: exp,
      savings: sav,
      savingsRate: inc > 0 ? round2((sav / inc) * 100) : 0,
    };
  });

  const activeMonths = Math.max(
    1,
    monthlyTrend.filter((m) => m.income > 0 || m.expense > 0).length ||
      monthKeysInWindow.length ||
      1
  );

  const categorySpending: CategorySlice[] = Array.from(expenseCatMap.entries())
    .map(([category, v]) => ({
      category,
      amount: round2(v.amount),
      count: v.count,
      percentage: totalExpense > 0 ? round2((v.amount / totalExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const incomeByCategory: CategorySlice[] = Array.from(incomeCatMap.entries())
    .map(([category, v]) => ({
      category,
      amount: round2(v.amount),
      count: v.count,
      percentage: totalIncome > 0 ? round2((v.amount / totalIncome) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const yearlyTrend: MonthlyPoint[] = MONTH_NAMES.map((shortLabel, idx) => {
    const m = idx + 1;
    const b = yearlyMap.get(m) || { income: 0, expense: 0 };
    const inc = round2(b.income);
    const exp = round2(b.expense);
    const sav = round2(inc - exp);
    return {
      monthKey: `${selectedYear}-${String(m).padStart(2, '0')}`,
      label: `${shortLabel} ${selectedYear}`,
      shortLabel,
      income: inc,
      expense: exp,
      savings: sav,
      savingsRate: inc > 0 ? round2((sav / inc) * 100) : 0,
    };
  });

  const netSavings = round2(totalIncome - totalExpense);
  const availableYears = Array.from(
    new Set([currYear, ...transactions.map((t) => Number(t.date.slice(0, 4)))])
  )
    .filter((y) => Number.isFinite(y) && y >= 2000)
    .sort((a, b) => b - a);

  return {
    period,
    selectedYear,
    availableYears,
    summary: {
      totalIncome: round2(totalIncome),
      totalExpenses: round2(totalExpense),
      netSavings,
      savingsRate: totalIncome > 0 ? round2((netSavings / totalIncome) * 100) : 0,
      avgMonthlyIncome: round2(totalIncome / activeMonths),
      avgMonthlyExpenses: round2(totalExpense / activeMonths),
      highestCategory: categorySpending[0] || null,
      transactionCount: matchedCount,
      monthsCounted: activeMonths,
    },
    monthlyTrend,
    yearlyTrend,
    categorySpending,
    incomeByCategory,
  };
}
