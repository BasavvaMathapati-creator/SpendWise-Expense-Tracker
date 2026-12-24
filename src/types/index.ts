export type TransactionType = 'income' | 'expense';
export type ThemeMode = 'light' | 'dark';

export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
  theme: ThemeMode;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  userId: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionListResponse {
  items: Transaction[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totals: {
    income: number;
    expense: number;
    net: number;
  };
}

export interface Budget {
  id: string;
  userId: string;
  category: string;
  amount: number;
  month: number;
  year: number;
  spent: number;
  remaining: number;
  utilization: number;
  status: 'on_track' | 'warning' | 'exceeded';
  createdAt: string;
  updatedAt: string;
}

export interface BudgetListResponse {
  period: { month: number; year: number };
  budgets: Budget[];
  summary: {
    totalBudgeted: number;
    totalSpent: number;
    remaining: number;
    utilization: number;
    exceededCount: number;
    warningCount: number;
  };
}

export interface SavingsGoal {
  id: string;
  userId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: string;
  notes: string;
  progress: number;
  remaining: number;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GoalListResponse {
  goals: SavingsGoal[];
  summary: {
    totalGoals: number;
    completedGoals: number;
    totalSaved: number;
    totalTarget: number;
    overallProgress: number;
  };
}

export interface MonthlyPoint {
  monthKey: string;
  label: string;
  shortLabel: string;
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

export interface FinancialInsight {
  id: string;
  kind: 'info' | 'positive' | 'warning' | 'alert';
  title: string;
  description: string;
  metric?: string;
}

export interface DashboardSummary {
  period: { month: number; year: number; monthKey: string; label: string };
  totals: {
    availableBalance: number;
    totalIncome: number;
    totalExpenses: number;
    currentMonthIncome: number;
    currentMonthExpenses: number;
    currentMonthSavings: number;
    currentSavingsRate: number;
    prevMonthIncome: number;
    prevMonthExpenses: number;
    incomeDeltaPct: number | null;
    expenseDeltaPct: number | null;
    transactionCount: number;
  };
  monthlySeries: MonthlyPoint[];
  categoryBreakdown: CategorySlice[];
  budgetOverview: {
    totalBudgeted: number;
    totalSpent: number;
    remaining: number;
    utilization: number;
    budgets: Budget[];
    alertsCount: number;
  };
  goalsOverview: {
    count: number;
    totalSaved: number;
    totalTarget: number;
    completionRate: number;
    items: SavingsGoal[];
  };
  recentTransactions: Transaction[];
  insights: FinancialInsight[];
}

export interface AnalyticsResponse {
  period: string;
  selectedYear: number;
  availableYears: number[];
  summary: {
    totalIncome: number;
    totalExpenses: number;
    netSavings: number;
    savingsRate: number;
    avgMonthlyIncome: number;
    avgMonthlyExpenses: number;
    highestCategory: CategorySlice | null;
    transactionCount: number;
    monthsCounted: number;
  };
  monthlyTrend: MonthlyPoint[];
  yearlyTrend: MonthlyPoint[];
  categorySpending: CategorySlice[];
  incomeByCategory: CategorySlice[];
}
