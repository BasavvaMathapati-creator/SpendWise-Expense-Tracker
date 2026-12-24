import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../services/api';
import type { Transaction, TransactionListResponse } from '../types';
import { ALL_CATEGORIES } from '../utils/categories';
import { csvCell, formatCurrency, formatDateShort } from '../utils/format';

interface TransactionsPageProps {
  refreshKey: number;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDataChanged: () => void;
}

export function TransactionsPage({
  refreshKey,
  onAddTransaction,
  onEditTransaction,
  onDataChanged,
}: TransactionsPageProps) {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [data, setData] = useState<TransactionListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'title'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = {
        sortBy,
        sortOrder,
        page,
        limit: 12,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (typeFilter !== 'all') params.type = typeFilter;
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await api.get<TransactionListResponse>('/transactions', { params });
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load transactions.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, typeFilter, categoryFilter, startDate, endDate, sortBy, sortOrder, page]);

  useEffect(() => {
    void fetchTransactions();
  }, [fetchTransactions, refreshKey]);

  const hasFilters = Boolean(
    search.trim() ||
      typeFilter !== 'all' ||
      categoryFilter !== 'all' ||
      startDate ||
      endDate
  );

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStartDate('');
    setEndDate('');
    setSortBy('date');
    setSortOrder('desc');
    setPage(1);
  };

  const handleSortToggle = (field: 'date' | 'amount' | 'title') => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'title' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/transactions/${deleteTarget.id}`);
      toast.success('Transaction deleted.');
      setDeleteTarget(null);
      onDataChanged();
      await fetchTransactions();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not delete transaction.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get<TransactionListResponse>('/transactions', {
        params: {
          sortBy,
          sortOrder,
          page: 1,
          limit: 200,
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
          ...(typeFilter !== 'all' ? { type: typeFilter } : {}),
          ...(categoryFilter !== 'all' ? { category: categoryFilter } : {}),
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        },
      });
      const rows = res.data.items;
      if (rows.length === 0) {
        toast.error('No transactions to export.');
        return;
      }
      const headers = [
        'Date',
        'Title',
        'Type',
        'Category',
        'Payment Method',
        'Amount',
        'Description',
      ];
      const csvLines = [
        headers.map(csvCell).join(','),
        ...rows.map((tx) =>
          [
            tx.date,
            tx.title,
            tx.type,
            tx.category,
            tx.paymentMethod,
            tx.amount.toFixed(2),
            tx.description,
          ]
            .map(csvCell)
            .join(',')
        ),
      ];
      const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spendwise-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${rows.length} transactions.`);
    } catch (err) {
      toast.error(extractApiError(err, 'Could not export CSV.'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Filtered totals summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Matching income
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(data?.totals.income || 0, currency)}
          </p>
        </Card>
        <Card className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Matching expenses
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-700 dark:text-rose-400">
            {formatCurrency(data?.totals.expense || 0, currency)}
          </p>
        </Card>
        <Card className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Net flow ({data?.total ?? 0} entries)
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(data?.totals.net || 0, currency, { signed: true })}
          </p>
        </Card>
      </div>

      {/* Filters & Controls Card */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search input */}
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, category, method, or notes..."
              aria-label="Search transactions"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0E1320] pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>

          {/* Segmented type filter */}
          <div
            role="group"
            aria-label="Filter by transaction type"
            className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1 shrink-0"
          >
            {(['all', 'income', 'expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTypeFilter(t);
                  setPage(1);
                }}
                className={`h-8 px-3 rounded-md text-xs font-medium capitalize transition-colors ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#121726] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="md"
            onClick={handleExportCsv}
            disabled={!data || data.total === 0}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0E1320] px-3 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="all">All categories</option>
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <label htmlFor="tx-start" className="shrink-0">
              From
            </label>
            <input
              id="tx-start"
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0E1320] px-2.5 text-xs text-slate-700 dark:text-slate-200"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <label htmlFor="tx-end" className="shrink-0">
              To
            </label>
            <input
              id="tx-end"
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0E1320] px-2.5 text-xs text-slate-700 dark:text-slate-200"
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-medium text-indigo-700 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              <X className="h-3.5 w-3.5" />
              Reset filters
            </button>
          )}
        </div>
      </Card>

      {/* Transactions Ledger Table */}
      <Card className="overflow-hidden">
        {loading && !data ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
            <Button variant="outline" size="sm" onClick={fetchTransactions} className="mt-4">
              Retry
            </Button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ArrowLeftRight className="h-5 w-5" />}
              title={hasFilters ? 'No matching transactions' : 'No transactions yet'}
              description={
                hasFilters
                  ? 'Try adjusting or clearing your search and filter criteria.'
                  : 'Record your first income or expense entry to build your personal ledger.'
              }
              action={
                hasFilters ? (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button onClick={onAddTransaction}>
                    <Plus className="h-4 w-4" />
                    Add transaction
                  </Button>
                )
              }
              className="border-none py-8"
            />
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => handleSortToggle('title')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Transaction
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleSortToggle('date')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Date
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortToggle('amount')}
                        className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-100 ml-auto"
                      >
                        Amount
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-sm">
                  {data.items.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="px-5 py-3.5 max-w-xs">
                        <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {tx.title}
                        </p>
                        {tx.description && (
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {tx.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {tx.category}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                        {tx.paymentMethod}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDateShort(tx.date)}
                      </td>
                      <td
                        className={`px-4 py-3.5 whitespace-nowrap text-right font-mono text-sm font-medium tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`Edit ${tx.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tx)}
                            aria-label={`Delete ${tx.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked rows */}
            <div className="md:hidden divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {data.items.map((tx) => (
                <div key={tx.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {tx.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {tx.category} · {formatDateShort(tx.date)} · {tx.paymentMethod}
                    </p>
                    {tx.description && (
                      <p className="mt-1 truncate text-xs text-slate-400">
                        {tx.description}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span
                      className={`font-mono text-sm font-medium tabular-nums ${
                        tx.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        aria-label={`Edit ${tx.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(tx)}
                        aria-label={`Delete ${tx.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination bar */}
            {data.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200/80 dark:border-slate-800 px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">
                  Page {data.page} of {data.totalPages} · {data.total} total entries
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page >= data.totalPages}
                    onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Delete transaction"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.title}" (${formatCurrency(deleteTarget.amount, currency)})? Your balance, budgets, and analytics will recalculate immediately.`
            : ''
        }
      />
    </div>
  );
}
