import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LogOut, Moon, Sun } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api, extractApiError } from '../services/api';
import type { ThemeMode, User } from '../types';
import { CURRENCIES } from '../utils/categories';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address'),
  currentPassword: z.string().optional(),
  currency: z.string().min(3).max(3),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type ProfileFormValues = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;

export function SettingsPage() {
  const { user, updateUserState, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [savingTheme, setSavingTheme] = useState(false);

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      currentPassword: '',
      currency: user?.currency || 'USD',
    },
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const watchedEmail = profileForm.watch('email');
  const emailChanged =
    watchedEmail.trim().toLowerCase() !== (user?.email || '').toLowerCase();

  const onSaveProfile = async (values: ProfileFormValues) => {
    if (emailChanged && !values.currentPassword) {
      profileForm.setError('currentPassword', {
        message: 'Enter your current password to confirm the email change.',
      });
      return;
    }
    try {
      const payload: Record<string, string> = {
        name: values.name,
        email: values.email,
        currency: values.currency,
      };
      if (emailChanged && values.currentPassword) {
        payload.currentPassword = values.currentPassword;
      }
      const res = await api.put<{ user: User }>('/users/profile', payload);
      updateUserState(res.data.user);
      profileForm.setValue('currentPassword', '');
      toast.success('Profile settings updated.');
    } catch (err) {
      toast.error(extractApiError(err, 'Could not update profile.'));
    }
  };

  const onChangePassword = async (values: PasswordFormValues) => {
    try {
      await api.put('/users/password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.reset();
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(extractApiError(err, 'Could not change password.'));
    }
  };

  const handleThemeSelect = async (next: ThemeMode) => {
    setTheme(next);
    setSavingTheme(true);
    try {
      const res = await api.put<{ user: User }>('/users/profile', { theme: next });
      updateUserState(res.data.user);
    } catch {
      // Keep local theme active even if network sync fails
    } finally {
      setSavingTheme(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Profile & Currency */}
      <Card className="p-6">
        <div className="mb-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Profile & currency
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Your selected currency applies consistently across dashboards, tables, budgets, and charts.
          </p>
        </div>

        <form
          onSubmit={profileForm.handleSubmit(onSaveProfile)}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full name"
              error={profileForm.formState.errors.name?.message}
              {...profileForm.register('name')}
            />
            <Select
              label="Display currency"
              error={profileForm.formState.errors.currency?.message}
              {...profileForm.register('currency')}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label="Email address"
            type="email"
            error={profileForm.formState.errors.email?.message}
            {...profileForm.register('email')}
          />

          {emailChanged && (
            <Input
              label="Current password (required to change email)"
              type="password"
              autoComplete="current-password"
              placeholder="Confirm your current password"
              error={profileForm.formState.errors.currentPassword?.message}
              {...profileForm.register('currentPassword')}
            />
          )}

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              isLoading={profileForm.formState.isSubmitting}
            >
              Save changes
            </Button>
          </div>
        </form>
      </Card>

      {/* Theme Appearance */}
      <Card className="p-6">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Appearance
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Choose between a crisp light workspace or a low-glare dark interface.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <button
            type="button"
            disabled={savingTheme}
            onClick={() => void handleThemeSelect('light')}
            className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors ${
              theme === 'light'
                ? 'border-indigo-700 bg-indigo-50 text-indigo-800 dark:border-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-200'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0E1320] dark:text-slate-300'
            }`}
          >
            <Sun className="h-4 w-4" />
            Light
          </button>
          <button
            type="button"
            disabled={savingTheme}
            onClick={() => void handleThemeSelect('dark')}
            className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors ${
              theme === 'dark'
                ? 'border-indigo-700 bg-indigo-50 text-indigo-800 dark:border-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-200'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0E1320] dark:text-slate-300'
            }`}
          >
            <Moon className="h-4 w-4" />
            Dark
          </button>
        </div>
      </Card>

      {/* Password Security */}
      <Card className="p-6">
        <div className="mb-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Change password
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Verify your current password before setting a new one.
          </p>
        </div>
        <form
          onSubmit={passwordForm.handleSubmit(onChangePassword)}
          className="space-y-4"
          noValidate
        >
          <Input
            label="Current password"
            type="password"
            autoComplete="current-password"
            error={passwordForm.formState.errors.currentPassword?.message}
            {...passwordForm.register('currentPassword')}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              error={passwordForm.formState.errors.newPassword?.message}
              {...passwordForm.register('newPassword')}
            />
            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              error={passwordForm.formState.errors.confirmPassword?.message}
              {...passwordForm.register('confirmPassword')}
            />
          </div>
          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              variant="secondary"
              isLoading={passwordForm.formState.isSubmitting}
            >
              Update password
            </Button>
          </div>
        </form>
      </Card>

      {/* Session sign out */}
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Sign out
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Revokes your active session on the server and clears the HttpOnly authentication cookie.
          </p>
        </div>
        <Button variant="outline" onClick={logout}>
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </Card>
    </div>
  );
}
