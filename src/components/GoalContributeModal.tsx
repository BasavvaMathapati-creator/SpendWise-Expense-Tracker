import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../services/api';
import type { SavingsGoal } from '../types';
import { formatCurrency } from '../utils/format';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';

interface GoalContributeModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  goal: SavingsGoal | null;
  currency: string;
}

export function GoalContributeModal({
  open,
  onClose,
  onSaved,
  goal,
  currency,
}: GoalContributeModalProps) {
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'add' | 'set'>('add');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAmount('');
      setMode('add');
      setError(null);
    }
  }, [open]);

  if (!goal) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric < 0 || (mode === 'add' && numeric <= 0)) {
      setError(
        mode === 'add'
          ? 'Enter a contribution amount greater than zero.'
          : 'Enter a valid non-negative balance.'
      );
      return;
    }

    const nextAmount =
      mode === 'add'
        ? Math.round((goal.currentAmount + numeric) * 100) / 100
        : Math.round(numeric * 100) / 100;

    setSubmitting(true);
    setError(null);
    try {
      await api.put(`/goals/${goal.id}`, { currentAmount: nextAmount });
      toast.success(`Progress updated for ${goal.title}.`);
      onSaved();
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Could not update goal progress.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Update goal progress"
      description={`${goal.title} · Current saved: ${formatCurrency(goal.currentAmount, currency)} of ${formatCurrency(goal.targetAmount, currency)}`}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('add');
              setError(null);
            }}
            className={`h-9 rounded-md text-sm font-medium transition-colors ${
              mode === 'add'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#121726] dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            Add contribution
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('set');
              setError(null);
            }}
            className={`h-9 rounded-md text-sm font-medium transition-colors ${
              mode === 'set'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#121726] dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            Set new balance
          </button>
        </div>

        <Input
          label={mode === 'add' ? 'Amount to add' : 'Total saved amount'}
          type="number"
          step="0.01"
          min="0"
          placeholder="e.g. 250.00"
          className="font-mono tabular-nums"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={error || undefined}
        />

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={submitting}>
            Update progress
          </Button>
        </div>
      </form>
    </Modal>
  );
}
