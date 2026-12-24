import { useCallback, useState } from 'react';
import { Loader2, Wallet } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TransactionModal } from './components/TransactionModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AppLayout } from './layouts/AppLayout';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { DashboardPage } from './pages/DashboardPage';
import { GoalsPage } from './pages/GoalsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import type { Transaction, TransactionType } from './types';

function SessionLoadingScreen() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F6F7FA] dark:bg-[#0B0E17] px-4">
      <div className="flex items-center gap-2.5 mb-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-700 text-white dark:bg-indigo-500">
          <Wallet className="h-5 w-5" />
        </div>
        <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          SpendWise
        </span>
      </div>
      <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-700 dark:text-indigo-400" />
        <span>Verifying your session…</span>
      </div>
    </div>
  );
}

function WorkspaceRoutes() {
  const { isAuthenticated, isInitializing } = useAuth();
  const [refreshKey, setRefreshKey] = useState(0);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [defaultTxType, setDefaultTxType] = useState<TransactionType>('expense');

  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const openAddTransaction = useCallback((type: TransactionType = 'expense') => {
    setEditingTx(null);
    setDefaultTxType(type);
    setTxModalOpen(true);
  }, []);

  const openEditTransaction = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setDefaultTxType(tx.type);
    setTxModalOpen(true);
  }, []);

  // Wait for /api/auth/me before deciding whether to redirect to /auth
  if (isInitializing) {
    return <SessionLoadingScreen />;
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="*" element={<Navigate to="/auth" replace />} />
      </Routes>
    );
  }

  return (
    <>
      <AppLayout onQuickAddTransaction={() => openAddTransaction('expense')}>
        <Routes>
          <Route
            path="/"
            element={
              <DashboardPage
                refreshKey={refreshKey}
                onAddTransaction={openAddTransaction}
                onEditTransaction={openEditTransaction}
                onDataChanged={triggerRefresh}
              />
            }
          />
          <Route
            path="/transactions"
            element={
              <TransactionsPage
                refreshKey={refreshKey}
                onAddTransaction={() => openAddTransaction('expense')}
                onEditTransaction={openEditTransaction}
                onDataChanged={triggerRefresh}
              />
            }
          />
          <Route
            path="/budgets"
            element={
              <BudgetsPage
                refreshKey={refreshKey}
                onDataChanged={triggerRefresh}
              />
            }
          />
          <Route
            path="/analytics"
            element={<AnalyticsPage refreshKey={refreshKey} />}
          />
          <Route
            path="/goals"
            element={
              <GoalsPage
                refreshKey={refreshKey}
                onDataChanged={triggerRefresh}
              />
            }
          />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/auth" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>

      <TransactionModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSaved={triggerRefresh}
        editingTransaction={editingTx}
        defaultType={defaultTxType}
      />
    </>
  );
}

function ThemedToaster() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  return (
    <Toaster
      position="bottom-right"
      toastOptions={{
        duration: 3500,
        style: {
          background: isDark ? '#161c2e' : '#ffffff',
          color: isDark ? '#f1f5f9' : '#0f172a',
          border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
          fontSize: '13px',
          borderRadius: '10px',
        },
      }}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <WorkspaceRoutes />
          <ThemedToaster />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
