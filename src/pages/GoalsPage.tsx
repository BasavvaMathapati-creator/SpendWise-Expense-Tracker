import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Pencil,
  Plus,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { GoalContributeModal } from '../components/GoalContributeModal';
import { GoalModal } from '../components/GoalModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../services/api';
import type { GoalListResponse, SavingsGoal } from '../types';
import { formatCurrency, formatDateShort } from '../utils/format';

interface GoalsPageProps {
  refreshKey: number;
  onDataChanged: () => void;
}

export function GoalsPage({ refreshKey, onDataChanged }: GoalsPageProps) {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [data, setData] = useState<GoalListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contributeGoal, setContributeGoal] = useState<SavingsGoal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchGoals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<GoalListResponse>('/goals');
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load savings goals.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchGoals();
  }, [fetchGoals, refreshKey]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/goals/${deleteTarget.id}`);
      toast.success('Savings goal deleted.');
      setDeleteTarget(null);
      onDataChanged();
      await fetchGoals();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not delete savings goal.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Set clear savings targets, monitor progress indicators, and record ongoing contributions.
        </p>
        <Button
          onClick={() => {
            setEditingGoal(null);
            setGoalModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New goal
        </Button>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active goals
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {data?.summary.totalGoals || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {data?.summary.completedGoals || 0} completed
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total saved
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(data?.summary.totalSaved || 0, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Combined targets
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(data?.summary.totalTarget || 0, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Overall progress
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
            {(data?.summary.overallProgress || 0).toFixed(1)}%
          </p>
        </Card>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-5 space-y-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-8 w-36" />
              <Skeleton className="h-2.5 w-full" />
              <Skeleton className="h-9 w-full" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
          title="Could not load savings goals"
          description={error}
          action={<Button onClick={fetchGoals}>Try again</Button>}
        />
      ) : !data || data.goals.length === 0 ? (
        <EmptyState
          icon={<Target className="h-5 w-5" />}
          title="No savings goals yet"
          description="Create your first goal — such as an emergency fund, upcoming trip, or home down payment — to track your progress over time."
          action={
            <Button
              onClick={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create first goal
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {data.goals.map((goal) => (
            <Card key={goal.id} className="p-5 flex flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-base font-semibold text-slate-900 dark:text-white">
                    {goal.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {goal.category} · Target {formatDateShort(goal.targetDate)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGoal(goal);
                      setGoalModalOpen(true);
                    }}
                    aria-label={`Edit ${goal.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(goal)}
                    aria-label={`Delete ${goal.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(goal.currentAmount, currency)}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    of {formatCurrency(goal.targetAmount, currency)}
                  </span>
                </div>

                <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      goal.completed
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-indigo-700 dark:bg-indigo-500'
                    }`}
                    style={{ width: `${Math.min(100, goal.progress)}%` }}
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      goal.completed
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {goal.completed ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Goal reached
                      </>
                    ) : (
                      <>
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {formatCurrency(goal.remaining, currency)} to go
                      </>
                    )}
                  </span>
                  <span className="font-mono font-medium tabular-nums text-slate-600 dark:text-slate-300">
                    {goal.progress.toFixed(0)}%
                  </span>
                </div>

                {goal.notes && (
                  <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {goal.notes}
                  </p>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setContributeGoal(goal)}
              >
                <TrendingUp className="h-4 w-4" />
                Update progress
              </Button>
            </Card>
          ))}
        </div>
      )}

      <GoalModal
        open={goalModalOpen}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
        onSaved={() => {
          onDataChanged();
          void fetchGoals();
        }}
        editingGoal={editingGoal}
      />

      <GoalContributeModal
        open={Boolean(contributeGoal)}
        onClose={() => setContributeGoal(null)}
        onSaved={() => {
          onDataChanged();
          void fetchGoals();
        }}
        goal={contributeGoal}
        currency={currency}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Delete savings goal"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? This removes the goal tracking entry permanently.`
            : ''
        }
      />
    </div>
  );
}
