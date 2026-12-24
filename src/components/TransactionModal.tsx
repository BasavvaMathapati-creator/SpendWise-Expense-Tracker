import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { api, extractApiError } from '../services/api';
import type { Transaction, TransactionType } from '../types';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../utils/categories';
import { todayIsoDate } from '../utils/format';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';
import { Select } from './ui/Select';

const txFormSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(120, 'Title is too long'),
  amount: z
    .string()
    .trim()
    .refine((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 && n <= 1_000_000_000;
    }, 'Enter an amount greater than 0'),
  type: z.enum(['income', 'expense']),
  category: z.string().min(1, 'Select a category'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid date'),
  paymentMethod: z.string().min(1, 'Select a payment method'),
  description: z.string().max(500, 'Description is too long').optional(),
});

type TxFormValues = z.infer<typeof txFormSchema>;

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingTransaction?: Transaction | null;
  defaultType?: TransactionType;
}

export function TransactionModal({
  open,
  onClose,
  onSaved,
  editingTransaction,
  defaultType = 'expense',
}: TransactionModalProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TxFormValues>({
    resolver: zodResolver(txFormSchema),
    defaultValues: {
      title: '',
      amount: '',
      type: defaultType,
      category: defaultType === 'income' ? 'Salary' : 'Food',
      date: todayIsoDate(),
      paymentMethod: 'Bank Transfer',
      description: '',
    },
  });

  const currentType = watch('type');
  const categoryList =
    currentType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      reset({
        title: editingTransaction.title,
        amount: String(editingTransaction.amount),
        type: editingTransaction.type,
        category: editingTransaction.category,
        date: editingTransaction.date.slice(0, 10),
        paymentMethod: editingTransaction.paymentMethod,
        description: editingTransaction.description || '',
      });
    } else {
      reset({
        title: '',
        amount: '',
        type: defaultType,
        category: defaultType === 'income' ? 'Salary' : 'Food',
        date: todayIsoDate(),
        paymentMethod: 'Bank Transfer',
        description: '',
      });
    }
  }, [open, editingTransaction, defaultType, reset]);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setValue('type', nextType);
    const nextList: readonly string[] =
      nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const currentCat = watch('category');
    if (!nextList.includes(currentCat)) {
      setValue('category', nextList[0]);
    }
  };

  const onSubmit = async (values: TxFormValues) => {
    try {
      const payload = {
        title: values.title,
        amount: Number(values.amount),
        type: values.type,
        category: values.category,
        date: values.date,
        paymentMethod: values.paymentMethod,
        description: (values.description || '').trim(),
      };
      if (editingTransaction) {
        await api.put(`/transactions/${editingTransaction.id}`, payload);
        toast.success('Transaction updated.');
      } else {
        await api.post('/transactions', payload);
        toast.success(
          values.type === 'income' ? 'Income recorded.' : 'Expense recorded.'
        );
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not save transaction.'));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTransaction ? 'Edit transaction' : 'Add transaction'}
      description={
        editingTransaction
          ? 'Update the details below to recalculate your summaries.'
          : 'Record an income or expense entry in your personal ledger.'
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {/* Type segmented control */}
        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Transaction type
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`h-9 rounded-md text-sm font-medium transition-colors ${
                currentType === 'expense'
                  ? 'bg-white text-rose-700 shadow-xs dark:bg-[#121726] dark:text-rose-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`h-9 rounded-md text-sm font-medium transition-colors ${
                currentType === 'income'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-[#121726] dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Income
            </button>
          </div>
        </div>

        <Input
          label="Title"
          placeholder={
            currentType === 'income' ? 'e.g. Monthly Salary' : 'e.g. Weekly Groceries'
          }
          error={errors.title?.message}
          {...register('title')}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            className="font-mono tabular-nums"
            error={errors.amount?.message}
            {...register('amount')}
          />
          <Input
            label="Date"
            type="date"
            error={errors.date?.message}
            {...register('date')}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Category"
            error={errors.category?.message}
            {...register('category')}
          >
            {categoryList.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>

          <Select
            label="Payment method"
            error={errors.paymentMethod?.message}
            {...register('paymentMethod')}
          >
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="tx-description"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Description <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <textarea
            id="tx-description"
            rows={2}
            placeholder="Add context or receipt notes..."
            className="flex w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0E1320] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
            {...register('description')}
          />
          {errors.description && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {editingTransaction ? 'Save changes' : 'Add transaction'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
