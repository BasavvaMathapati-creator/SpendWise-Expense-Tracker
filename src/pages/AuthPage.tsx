import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, Lock, Wallet } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';
import { CURRENCIES } from '../utils/categories';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name is too long'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .regex(/[A-Za-z]/, 'Include at least one letter')
    .regex(/[0-9]/, 'Include at least one number'),
  currency: z.string().min(3).max(3),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;

const AUTH_IMAGE = '/src/assets/images/auth_finance_editorial_1798092999207.jpg';

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { login, register: registerUser, isLoading } = useAuth();

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', currency: 'USD' },
  });

  const handleSwitchMode = (next: 'login' | 'register') => {
    setMode(next);
    setFormError(null);
    setShowPassword(false);
  };

  const onLogin = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      await login(values.email, values.password);
      toast.success('Welcome back to SpendWise.');
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to sign in. Please check your credentials.'));
    }
  };

  const onRegister = async (values: RegisterFormValues) => {
    setFormError(null);
    try {
      await registerUser(values);
      toast.success('Your SpendWise account is ready.');
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to create your account.'));
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F6F7FA] dark:bg-[#0B0E17] grid grid-cols-1 lg:grid-cols-12">
      {/* Editorial visual panel (desktop) */}
      <aside className="relative hidden lg:flex lg:col-span-5 xl:col-span-6 flex-col justify-between overflow-hidden bg-indigo-950">
        {!imgFailed ? (
          <img
            src={AUTH_IMAGE}
            alt="Sunlit wooden desk with an indigo linen notebook and brass pen"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-950"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/30"
        />

        <div className="relative z-10 flex items-center gap-2.5 p-10">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-white backdrop-blur-sm border border-white/20">
            <Wallet className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-white">
            SpendWise
          </span>
        </div>

        <div className="relative z-10 max-w-lg p-10 pt-0 space-y-5">
          <h1
            className="font-display text-3xl xl:text-4xl font-semibold leading-tight text-white tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Personal finance clarity without the spreadsheet sprawl.
          </h1>
          <p className="text-sm xl:text-base leading-relaxed text-slate-200/90">
            Track every income and expense stream, set monthly category budgets,
            monitor savings goals, and review spending insights calculated directly
            from your private ledger.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-slate-300">
            <span>Encrypted passwords</span>
            <span aria-hidden="true">·</span>
            <span>Private account isolation</span>
            <span aria-hidden="true">·</span>
            <span>Multi-currency formatting</span>
          </div>
        </div>
      </aside>

      {/* Authentication form panel */}
      <main className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:col-span-7 xl:col-span-6 lg:px-16 xl:px-24">
        <div className="mx-auto w-full max-w-md">
          {/* Mobile brand mark */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-700 text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              SpendWise
            </span>
          </div>

          <div className="mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {mode === 'login'
                ? 'Access your personal ledger, monthly budgets, and savings goals.'
                : 'Start tracking your finances privately with real-time calculations.'}
            </p>
          </div>

          {/* Mode switcher (segmented button control) */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => handleSwitchMode('login')}
              className={`h-9 rounded-md text-sm font-medium transition-colors duration-150 ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#121726] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => handleSwitchMode('register')}
              className={`h-9 rounded-md text-sm font-medium transition-colors duration-150 ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#121726] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Create account
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {formError}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4" noValidate>
              <Input
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                error={loginForm.formState.errors.email?.message}
                {...loginForm.register('email')}
              />

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="pr-10"
                  error={loginForm.formState.errors.password?.message}
                  {...loginForm.register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-[34px] flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full mt-2"
                isLoading={isLoading}
              >
                Sign in
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          ) : (
            <form
              onSubmit={registerForm.handleSubmit(onRegister)}
              className="space-y-4"
              noValidate
            >
              <Input
                label="Full name"
                type="text"
                autoComplete="name"
                placeholder="Jordan Taylor"
                error={registerForm.formState.errors.name?.message}
                {...registerForm.register('name')}
              />

              <Input
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                error={registerForm.formState.errors.email?.message}
                {...registerForm.register('email')}
              />

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters with letters and numbers"
                  className="pr-10"
                  error={registerForm.formState.errors.password?.message}
                  {...registerForm.register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-[34px] flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <Select
                label="Preferred currency"
                error={registerForm.formState.errors.currency?.message}
                {...registerForm.register('currency')}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </Select>

              <Button
                type="submit"
                size="lg"
                className="w-full mt-2"
                isLoading={isLoading}
              >
                Create account
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}

          <div className="mt-8 flex items-center gap-2 border-t border-slate-200/80 dark:border-slate-800 pt-5 text-xs text-slate-500 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>
              Your session token stays in browser memory and passwords are salted and hashed on the server.
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
