'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { updateThemePreferenceAction } from '@/lib/actions/account.actions';
import { toast } from 'sonner';
import type { ThemePreference } from '@/lib/account-preferences';

export default function ThemeToggle({ preferredTheme }: { preferredTheme?: ThemePreference }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (preferredTheme) {
      setTheme(preferredTheme);
    }
  }, [preferredTheme, setTheme]);

  if (!mounted) {
    return (
      <div className="h-9 w-9 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)]" />
    );
  }

  const isDark = resolvedTheme === 'dark';

  const toggleTheme = async () => {
    const nextTheme: ThemePreference = isDark ? 'light' : 'dark';
    setTheme(nextTheme);
    if (!preferredTheme) {
      return;
    }
    try {
      const result = await updateThemePreferenceAction(nextTheme);
      if (!result.success) {
        setTheme(isDark ? 'dark' : 'light');
        toast.error('Unable to save theme preference', { description: result.error });
      }
    } catch (error) {
      setTheme(isDark ? 'dark' : 'light');
      toast.error('Unable to save theme preference', {
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => void toggleTheme()}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className="h-9 w-9 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-[var(--foreground)] hover:border-indigo-500/50 hover:bg-[var(--accent)] cursor-pointer"
    >
      {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-600" />}
    </Button>
  );
}
