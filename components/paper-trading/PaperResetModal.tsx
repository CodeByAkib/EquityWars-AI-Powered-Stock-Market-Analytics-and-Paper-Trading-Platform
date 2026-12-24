'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { resetPaperAccountAction } from '@/lib/actions/paper-trading.actions';

export default function PaperResetModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [isPending, startTransition] = useTransition();

  const handleReset = () => {
    if (confirmText.trim().toUpperCase() !== 'RESET') {
      toast.error('Please type RESET to confirm.');
      return;
    }
    startTransition(async () => {
      const res = await resetPaperAccountAction('User-confirmed account reset');
      if (!res.success) {
        toast.error(res.error || 'Could not reset paper trading account.');
        return;
      }
      toast.success('Virtual account reset to ₹50,000.');
      setConfirmText('');
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="h-9 px-4 rounded-full border border-[#FF6B00]/40 bg-[#FF6B00]/10 hover:bg-[#FF6B00]/20 text-[#FF6B00] text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Account</span>
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[460px] bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
            Reset Paper Trading Account?
          </DialogTitle>
          <DialogDescription className="text-xs text-[var(--muted-text)] pt-1">
            This starts a fresh simulation session. An audit log of your previous session performance
            will be recorded.
          </DialogDescription>
        </DialogHeader>

        <ul className="space-y-2 text-xs text-[var(--muted-text)] bg-[var(--secondary-bg)] p-3.5 rounded-xl border border-[var(--border)]">
          <li>• All currently open equity positions will be closed.</li>
          <li>• All active pending Limit and Stop-Loss orders will be cancelled.</li>
          <li>• Current epoch trading history &amp; portfolio analytics will reset.</li>
          <li>
            • Virtual capital will restore to <strong className="text-[var(--foreground)]">₹50,000.00</strong>.
          </li>
        </ul>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--muted-text)]">
            Type <span className="font-mono text-[var(--foreground)]">RESET</span> to confirm
          </label>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="RESET"
            className="w-full h-9 px-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-sm font-mono focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-9 px-4 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={isPending || confirmText.trim().toUpperCase() !== 'RESET'}
            className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {isPending ? 'Resetting...' : 'Confirm Account Reset'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
