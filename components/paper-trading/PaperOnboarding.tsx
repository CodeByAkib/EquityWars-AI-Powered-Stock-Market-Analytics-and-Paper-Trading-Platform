'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, ShieldCheck, Sparkles, TrendingUp, Wallet } from 'lucide-react';
import { createPaperAccountAction } from '@/lib/actions/paper-trading.actions';

export default function PaperOnboarding({ userName }: { userName: string }) {
  const router = useRouter();
  const [strictMarketHours, setStrictMarketHours] = useState<boolean>(true);
  const [isPending, startTransition] = useTransition();

  const handleCreate = () => {
    startTransition(async () => {
      const res = await createPaperAccountAction({
        strictMarketHours,
      });
      if (!res.success) {
        toast.error(res.error || 'Could not create virtual trading account.');
        return;
      }
      toast.success('Virtual Paper Trading account initialized!');
      router.refresh();
    });
  };

  return (
    <div className="max-w-4xl mx-auto py-4">
      <div className="fintech-card p-6 md:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
              <Sparkles className="h-3.5 w-3.5" />
              Paper Trading Simulator · Virtual Money
            </span>
            <h1 className="text-2xl md:text-3xl font-bold mt-3 text-yellow-400">
              Welcome to EquityWars Paper Trading, {userName}
            </h1>
            <p className="text-sm text-[var(--muted-text)] mt-1.5 max-w-2xl">
              Practice buying and selling NSE/BSE equities with virtual capital using
              live market quotes — zero real money, zero broker risk.
            </p>
          </div>
          <div className="shrink-0 p-3.5 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] text-center">
            <ShieldCheck className="h-6 w-6 text-emerald-500 mx-auto" />
            <p className="text-[11px] font-semibold mt-1">100% Simulation</p>
            <p className="text-[10px] text-[var(--muted-text)]">No Real Money</p>
          </div>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-text)] mb-3">
            Virtual Trading Account (INR)
          </h2>
          <div className="p-5 rounded-xl border-2 border-indigo-500 bg-indigo-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">🇮🇳 Markets (NSE / BSE)</span>
                <CheckCircle2 className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="text-xs text-[var(--muted-text)] mt-1">
                Trade NIFTY 50, SENSEX, BANK NIFTY, RELIANCE, TCS, HDFCBANK, INFY &amp; BSE/NSE equities
              </p>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-500 shrink-0">
              ₹50,000.00
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">Order Execution Schedule</p>
              <p className="text-xs text-[var(--muted-text)]">
                Choose strict exchange hours (realistic) or 24×7 practice simulation (fills anytime,
                even on weekends/after-hours). You can toggle this anytime.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--background)] border border-[var(--border)] shrink-0">
              <button
                type="button"
                onClick={() => setStrictMarketHours(true)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  strictMarketHours
                    ? 'bg-indigo-600 text-white'
                    : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
                }`}
              >
                Strict Hours
              </button>
              <button
                type="button"
                onClick={() => setStrictMarketHours(false)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  !strictMarketHours
                    ? 'bg-indigo-600 text-white'
                    : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
                }`}
              >
                24×7 Practice
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)]/50">
            <Wallet className="h-4 w-4 text-indigo-400 mb-1.5" />
            <p className="font-semibold">Realistic Accounting</p>
            <p className="text-[var(--muted-text)] mt-0.5">
              Server-side minor-unit precision, simulated charges, &amp; slippage modeling.
            </p>
          </div>
          <div className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)]/50">
            <TrendingUp className="h-4 w-4 text-emerald-500 mb-1.5" />
            <p className="font-semibold">Market, Limit &amp; Stop-Loss</p>
            <p className="text-[var(--muted-text)] mt-0.5">
              Pending orders monitor live quotes cleanly without relying on browser timers.
            </p>
          </div>
          <div className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)]/50">
            <ShieldCheck className="h-4 w-4 text-sky-400 mb-1.5" />
            <p className="font-semibold">Full Analytics &amp; Reset</p>
            <p className="text-[var(--muted-text)] mt-0.5">
              Win rate, growth curve, immutable ledger, CSV export, and audit-logged reset.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <p className="text-[11px] text-[var(--muted-text)]">
            Balances cannot be modified directly — resets restore default ₹50,000.
          </p>
          <button
            type="button"
            onClick={handleCreate}
            disabled={isPending}
            className="h-11 px-6 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] text-white font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] disabled:opacity-60 cursor-pointer"
          >
            {isPending ? 'Initializing Virtual Account...' : 'Create Virtual Trading Account'}
          </button>
        </div>
      </div>
    </div>
  );
}
