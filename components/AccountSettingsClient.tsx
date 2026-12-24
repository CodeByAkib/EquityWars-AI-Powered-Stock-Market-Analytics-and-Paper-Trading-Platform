'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { BellRing, Eye, EyeOff, KeyRound, Loader2, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import {
  changeAccountPasswordAction,
  updateNotificationPreferencesAction,
  updateThemePreferenceAction,
} from '@/lib/actions/account.actions';
import type { NotificationPreferences, ThemePreference } from '@/lib/account-preferences';

interface AccountSettingsClientProps {
  themePreference: ThemePreference;
  notificationPreferences: NotificationPreferences;
}

function getPasswordStrength(password: string) {
  if (!password) return { score: 0, label: 'Enter a new password' };
  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return {
    score,
    label: ['Weak', 'Fair', 'Good', 'Strong'][Math.max(0, score - 1)],
  };
}

function PreferenceSwitch({
  checked,
  label,
  description,
  disabled,
  onChange,
}: {
  checked: boolean;
  label: string;
  description: string;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div>
        <p className="text-sm font-semibold text-[var(--foreground)]">{label}</p>
        <p className="mt-1 text-sm text-[var(--muted-text)]">{description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative h-6 w-11 rounded-full transition-colors disabled:cursor-wait disabled:opacity-60 ${
            checked ? 'bg-indigo-500' : 'bg-slate-400 dark:bg-slate-700'
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              checked ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
        <span
          className={`min-w-7 text-right text-xs font-semibold ${
            checked ? 'text-emerald-500' : 'text-[var(--muted-text)]'
          }`}
        >
          {disabled ? 'Saving…' : checked ? 'On' : 'Off'}
        </span>
      </div>
    </div>
  );
}

export default function AccountSettingsClient({
  themePreference,
  notificationPreferences,
}: AccountSettingsClientProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [theme, setThemePreference] = useState(themePreference);
  const [notifications, setNotifications] = useState(notificationPreferences);
  const [savingTheme, setSavingTheme] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const passwordStrength = useMemo(() => getPasswordStrength(newPassword), [newPassword]);

  const changeTheme = async (nextTheme: ThemePreference) => {
    setSavingTheme(true);
    try {
      const result = await updateThemePreferenceAction(nextTheme);
      if (!result.success) {
        toast.error('Unable to save theme preference', { description: result.error });
        return;
      }

      setTheme(nextTheme);
      setThemePreference(nextTheme);
      toast.success(`${nextTheme === 'dark' ? 'Dark' : 'Light'} mode enabled`);
      router.refresh();
    } catch (error) {
      toast.error('Unable to save theme preference', {
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setSavingTheme(false);
    }
  };

  const changeNotification = async (
    key: keyof NotificationPreferences,
    checked: boolean,
    label: string,
  ) => {
    const previousPreferences = notifications;
    const nextPreferences = { ...notifications, [key]: checked };
    setNotifications(nextPreferences);
    setSavingNotifications(true);
    try {
      const result = await updateNotificationPreferencesAction(nextPreferences);
      if (!result.success) {
        setNotifications(previousPreferences);
        toast.error('Unable to save notification preferences', { description: result.error });
        return;
      }
      toast.success(`${label} turned ${checked ? 'on' : 'off'}`);
      router.refresh();
    } catch (error) {
      setNotifications(previousPreferences);
      toast.error('Unable to save notification preferences', {
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setSavingNotifications(false);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingPassword(true);
    try {
      const result = await changeAccountPasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!result.success) {
        toast.error('Unable to change password', { description: result.error });
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswords(false);
      setIsChangingPassword(false);
      toast.success('Password changed. Other active sessions have been signed out.');
    } catch (error) {
      toast.error('Unable to change password', {
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="fintech-card overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-5 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-500">
              {theme === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
            </span>
            <div>
              <h2 className="font-semibold text-[var(--foreground)]">Dark Mode / Light Mode</h2>
              <p className="text-sm text-[var(--muted-text)]">Your choice is saved to your account.</p>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div>
            <p className="text-sm font-semibold text-[var(--foreground)]">
              {theme === 'dark' ? 'Dark mode' : 'Light mode'}
            </p>
            <p className="mt-1 text-sm text-[var(--muted-text)]">
              Apply your preferred EquityWars appearance across the application.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 self-start rounded-xl border border-[var(--border)] bg-[var(--background)]/60 px-4 py-3 sm:self-auto">
            <span
              className={`text-sm font-semibold ${
                theme === 'light' ? 'text-indigo-600 dark:text-indigo-300' : 'text-[var(--muted-text)]'
              }`}
            >
              Light
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label="Dark mode"
              disabled={savingTheme}
              onClick={() => void changeTheme(theme === 'dark' ? 'light' : 'dark')}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-wait disabled:opacity-60 ${
                theme === 'dark' ? 'bg-indigo-500' : 'bg-slate-400 dark:bg-slate-700'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  theme === 'dark' ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <span
              className={`text-sm font-semibold ${
                theme === 'dark' ? 'text-indigo-600 dark:text-indigo-300' : 'text-[var(--muted-text)]'
              }`}
            >
              Dark
            </span>
          </div>
        </div>
      </section>

      <section className="fintech-card overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-5 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-500">
              <BellRing className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-[var(--foreground)]">Manage Notifications</h2>
              <p className="text-sm text-[var(--muted-text)]">Choose which existing updates you receive.</p>
            </div>
          </div>
        </div>
        <div className="px-5 sm:px-7">
          <PreferenceSwitch
            checked={notifications.inAppPriceAlerts}
            label="In-app price alerts"
            description="Show triggered price alerts in the application navigation."
            disabled={savingNotifications}
            onChange={(checked) =>
              void changeNotification('inAppPriceAlerts', checked, 'In-app price alerts')
            }
          />
          <div className="border-t border-[var(--border)]">
            <PreferenceSwitch
              checked={notifications.dailyNewsDigest}
              label="Daily market news digest"
              description="Allow scheduled and requested market news digest emails."
              disabled={savingNotifications}
              onChange={(checked) =>
                void changeNotification('dailyNewsDigest', checked, 'Daily market news digest')
              }
            />
          </div>
        </div>
      </section>

      <section className="fintech-card overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-5 sm:px-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-500">
                <KeyRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-semibold text-[var(--foreground)]">Change Password</h2>
                <p className="text-sm text-[var(--muted-text)]">
                  Verify your current password to set a new one.
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-expanded={isChangingPassword}
              aria-controls={isChangingPassword ? 'change-password-form' : undefined}
              disabled={savingPassword}
              onClick={() => {
                if (isChangingPassword) {
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setShowPasswords(false);
                }
                setIsChangingPassword(!isChangingPassword);
              }}
              className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-500/15 disabled:opacity-60 dark:text-indigo-300 sm:self-auto"
            >
              {isChangingPassword ? 'Cancel' : 'Change Password'}
            </button>
          </div>
        </div>
        {isChangingPassword && (
          <form
            id="change-password-form"
            onSubmit={savePassword}
            className="space-y-4 p-5 sm:p-7"
          >
          {[
            { label: 'Current Password', value: currentPassword, setValue: setCurrentPassword },
            { label: 'New Password', value: newPassword, setValue: setNewPassword },
            { label: 'Confirm New Password', value: confirmPassword, setValue: setConfirmPassword },
          ].map(({ label, value, setValue }) => (
            <label key={label} className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                {label}
              </span>
              <span className="relative block">
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  autoComplete={label === 'Current Password' ? 'current-password' : 'new-password'}
                  minLength={label === 'Current Password' ? undefined : 8}
                  maxLength={128}
                  required
                  className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 pr-11 text-sm text-[var(--foreground)] outline-none transition focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((show) => !show)}
                  aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[var(--muted-text)] transition hover:text-[var(--foreground)]"
                >
                  {showPasswords ? <EyeOffIcon /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>
          ))}

          <div aria-live="polite">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--muted-text)]">Password strength</span>
              <span className="text-[var(--foreground)]">{passwordStrength.label}</span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1">
              {Array.from({ length: 4 }, (_, index) => (
                <span
                  key={index}
                  className={`h-1.5 rounded-full ${
                    index < passwordStrength.score
                      ? passwordStrength.score < 2
                        ? 'bg-rose-500'
                        : passwordStrength.score < 4
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      : 'bg-[var(--border)]'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end border-t border-[var(--border)] pt-4">
            <button
              type="submit"
              disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] disabled:opacity-60"
            >
              {savingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
          </form>
        )}
      </section>
    </div>
  );
}

function EyeOffIcon() {
  return <EyeOff className="h-4 w-4" />;
}
