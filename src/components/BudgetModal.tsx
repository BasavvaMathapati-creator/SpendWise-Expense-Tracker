import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { api, extractApiError } from '../services/api';
import type { Budget } from '../types';
import { EXPENSE_CATEGORIES } from '../utils/categories';
import { formatMonthLabel } from '../utils/format';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';
import { Select } from './ui/Select';

const budgetFormSchema = z.object({
  category: z.string().min(1, 'Select a category'),
  amount: z
    .string()
    .trim()
    .refine((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 && n <= 1_000_000_000;
    }, 'Enter a budget limit greater than 0'),
});

type BudgetFormValues = z.infer<typeof budgetFormSchema>;

interface BudgetModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  month: number;
  year: number;
  editingBudget?: Budget | null;
  usedCategories?: string[];
}

export function BudgetModal({
  open,
  onClose,
  onSaved,
  month,
  year,
  editingBudget,
  usedCategories = [],
}: BudgetModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues: { category: 'Food', amount: '' },
  });

  useEffect(() => {
    if (!open) return;
    if (editingBudget) {
      reset({
        category: editingBudget.category,
        amount: String(editingBudget.amount),
      });
    } else {
      const firstAvailable =
        EXPENSE_CATEGORIES.find((c) => !usedCategories.includes(c)) || 'Food';
      reset({ category: firstAvailable, amount: '' });
    }
  }, [open, editingBudget, usedCategories, reset]);

  const onSubmit = async (values: BudgetFormValues) => {
    try {
      const payload = {
        category: values.category,
        amount: Number(values.amount),
        month,
        year,
      };
      if (editingBudget) {
        await api.put(`/budgets/${editingBudget.id}`, payload);
        toast.success('Budget updated.');
      } else {
        await api.post('/budgets', payload);
        toast.success('Monthly budget created.');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not save budget.'));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingBudget ? 'Edit monthly budget' : 'Create monthly budget'}
      description={`Set a spending target for ${formatMonthLabel(month, year)}.`}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Select
          label="Expense category"
          error={errors.category?.message}
          {...register('category')}
          disabled={Boolean(editingBudget)}
        >
          {EXPENSE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
              {!editingBudget && usedCategories.includes(cat) ? ' (already set)' : ''}
            </option>
          ))}
        </Select>

        <Input
          label="Monthly limit"
          type="number"
          step="0.01"
          min="0.01"
          placeholder="e.g. 500.00"
          className="font-mono tabular-nums"
          error={errors.amount?.message}
          {...register('amount')}
        />

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {editingBudget ? 'Save budget' : 'Create budget'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
