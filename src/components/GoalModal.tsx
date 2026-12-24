import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { api, extractApiError } from '../services/api';
import type { SavingsGoal } from '../types';
import { GOAL_CATEGORIES } from '../utils/categories';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';
import { Select } from './ui/Select';

const goalFormSchema = z.object({
  title: z.string().trim().min(1, 'Enter a goal name').max(100),
  targetAmount: z
    .string()
    .trim()
    .refine((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 && n <= 1_000_000_000;
    }, 'Target must be greater than 0'),
  currentAmount: z
    .string()
    .trim()
    .refine((v) => {
      const n = Number(v || '0');
      return Number.isFinite(n) && n >= 0 && n <= 1_000_000_000;
    }, 'Saved amount cannot be negative'),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid target date'),
  category: z.string().min(1),
  notes: z.string().max(400).optional(),
});

type GoalFormValues = z.infer<typeof goalFormSchema>;

interface GoalModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingGoal?: SavingsGoal | null;
}

function defaultTargetDate(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 6);
  return d.toISOString().slice(0, 10);
}

export function GoalModal({
  open,
  onClose,
  onSaved,
  editingGoal,
}: GoalModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: {
      title: '',
      targetAmount: '',
      currentAmount: '0',
      targetDate: defaultTargetDate(),
      category: 'Safety Net',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      reset({
        title: editingGoal.title,
        targetAmount: String(editingGoal.targetAmount),
        currentAmount: String(editingGoal.currentAmount),
        targetDate: editingGoal.targetDate.slice(0, 10),
        category: editingGoal.category || 'General',
        notes: editingGoal.notes || '',
      });
    } else {
      reset({
        title: '',
        targetAmount: '',
        currentAmount: '0',
        targetDate: defaultTargetDate(),
        category: 'Safety Net',
        notes: '',
      });
    }
  }, [open, editingGoal, reset]);

  const onSubmit = async (values: GoalFormValues) => {
    try {
      const payload = {
        title: values.title,
        targetAmount: Number(values.targetAmount),
        currentAmount: Number(values.currentAmount || '0'),
        targetDate: values.targetDate,
        category: values.category,
        notes: (values.notes || '').trim(),
      };
      if (editingGoal) {
        await api.put(`/goals/${editingGoal.id}`, payload);
        toast.success('Savings goal updated.');
      } else {
        await api.post('/goals', payload);
        toast.success('Savings goal created.');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not save goal.'));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingGoal ? 'Edit savings goal' : 'Create savings goal'}
      description="Set a target amount and deadline to track your savings momentum."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Goal name"
          placeholder="e.g. Emergency Reserve"
          error={errors.title?.message}
          {...register('title')}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Target amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="10000.00"
            className="font-mono tabular-nums"
            error={errors.targetAmount?.message}
            {...register('targetAmount')}
          />
          <Input
            label="Current saved"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            className="font-mono tabular-nums"
            error={errors.currentAmount?.message}
            {...register('currentAmount')}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Target date"
            type="date"
            error={errors.targetDate?.message}
            {...register('targetDate')}
          />
          <Select label="Category" {...register('category')}>
            {GOAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="goal-notes"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Notes <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            id="goal-notes"
            rows={2}
            placeholder="Why this goal matters or where funds are held..."
            className="flex w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0E1320] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            {...register('notes')}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {editingGoal ? 'Save changes' : 'Create goal'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
