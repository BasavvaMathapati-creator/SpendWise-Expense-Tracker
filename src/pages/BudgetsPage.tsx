import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { BudgetModal } from '../components/BudgetModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../services/api';
import type { Budget, BudgetListResponse } from '../types';
import { formatCurrency, formatMonthLabel } from '../utils/format';

interface BudgetsPageProps {
  refreshKey: number;
  onDataChanged: () => void;
}

export function BudgetsPage({ refreshKey, onDataChanged }: BudgetsPageProps) {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const now = new Date();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(now.getUTCFullYear());

  const [data, setData] = useState<BudgetListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<BudgetListResponse>('/budgets', {
        params: { month, year },
      });
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load budgets.'));
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    void fetchBudgets();
  }, [fetchBudgets, refreshKey]);

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    setMonth(d.getUTCMonth() + 1);
    setYear(d.getUTCFullYear());
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/budgets/${deleteTarget.id}`);
      toast.success('Budget deleted.');
      setDeleteTarget(null);
      onDataChanged();
      await fetchBudgets();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not delete budget.'));
    } finally {
      setDeleting(false);
    }
  };

  const usedCategories = data?.budgets.map((b) => b.category) || [];

  return (
    <div className="space-y-6">
      {/* Period switcher & primary action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121726] p-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-36 text-center text-sm font-medium text-slate-900 dark:text-white">
            {formatMonthLabel(month, year)}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <Button
          onClick={() => {
            setEditingBudget(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Create budget
        </Button>
      </div>

      {/* Budget Alert Banner */}
      {data && (data.summary.exceededCount > 0 || data.summary.warningCount > 0) && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm ${
            data.summary.exceededCount > 0
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">
              {data.summary.exceededCount > 0
                ? `${data.summary.exceededCount} ${data.summary.exceededCount === 1 ? 'budget exceeded' : 'budgets exceeded'} for ${formatMonthLabel(month, year)}`
                : `${data.summary.warningCount} ${data.summary.warningCount === 1 ? 'budget is' : 'budgets are'} approaching the monthly limit`}
            </p>
            <p className="mt-0.5 text-xs opacity-90">
              {data.summary.exceededCount > 0 && data.summary.warningCount > 0
                ? `${data.summary.warningCount} additional ${data.summary.warningCount === 1 ? 'category is' : 'categories are'} above 80% utilization.`
                : 'Actual spending is calculated automatically from your expense transactions.'}
            </p>
          </div>
        </div>
      )}

      {/* Summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total budgeted
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(data?.summary.totalBudgeted || 0, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Actual spent
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rose-700 dark:text-rose-400">
            {formatCurrency(data?.summary.totalSpent || 0, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Remaining
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              (data?.summary.remaining || 0) < 0
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatCurrency(data?.summary.remaining || 0, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Overall utilization
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
            {(data?.summary.utilization || 0).toFixed(1)}%
          </p>
        </Card>
      </div>

      {/* Category budget cards */}
      {loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-5 space-y-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-2.5 w-full" />
              <Skeleton className="h-4 w-28" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
          title="Could not load budgets"
          description={error}
          action={<Button onClick={fetchBudgets}>Try again</Button>}
        />
      ) : !data || data.budgets.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="h-5 w-5" />}
          title={`No budgets for ${formatMonthLabel(month, year)}`}
          description="Set monthly spending limits by category to track utilization and receive early overspending warnings."
          action={
            <Button
              onClick={() => {
                setEditingBudget(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create first budget
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {data.budgets.map((budget) => {
            const pctClamped = Math.min(100, budget.utilization);
            const barClass =
              budget.status === 'exceeded'
                ? 'bg-rose-600 dark:bg-rose-500'
                : budget.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-indigo-700 dark:bg-indigo-500';

            return (
              <Card key={budget.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {budget.category}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatMonthLabel(budget.month, budget.year)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBudget(budget);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${budget.category} budget`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(budget)}
                      aria-label={`Delete ${budget.category} budget`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(budget.spent, currency)}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      of {formatCurrency(budget.amount, currency)}
                    </span>
                  </div>

                  <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                      style={{ width: `${pctClamped}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 dark:border-slate-800/80 pt-3 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      budget.status === 'exceeded'
                        ? 'text-rose-600 dark:text-rose-400'
                        : budget.status === 'warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {budget.status === 'on_track' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {budget.status === 'exceeded'
                      ? `Overspent by ${formatCurrency(Math.abs(budget.remaining), currency)}`
                      : budget.status === 'warning'
                        ? `Approaching limit · ${formatCurrency(budget.remaining, currency)} left`
                        : `${formatCurrency(budget.remaining, currency)} remaining`}
                  </span>
                  <span className="font-mono font-medium tabular-nums text-slate-600 dark:text-slate-300">
                    {budget.utilization.toFixed(0)}%
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <BudgetModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingBudget(null);
        }}
        onSaved={() => {
          onDataChanged();
          void fetchBudgets();
        }}
        month={month}
        year={year}
        editingBudget={editingBudget}
        usedCategories={usedCategories}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Delete budget"
        description={
          deleteTarget
            ? `Remove the monthly budget limit for ${deleteTarget.category} (${formatMonthLabel(deleteTarget.month, deleteTarget.year)})? Your transactions will not be affected.`
            : ''
        }
      />
    </div>
  );
}
