'use client';

import Link from 'next/link';
import PaperTradingSubnav from '@/components/paper-trading/PaperTradingSubnav';
import PaperOnboarding from '@/components/paper-trading/PaperOnboarding';
import PaperResetModal from '@/components/paper-trading/PaperResetModal';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import type { PaperTradingDashboardDTO } from '@/lib/paper-trading/service';

export default function PaperPortfolioClient({
  data,
  userName,
}: {
  data: PaperTradingDashboardDTO;
  userName: string;
}) {
  if (!data.hasAccount || !data.account) {
    return (
      <div className="space-y-6">
        <PaperTradingSubnav hasAccount={false} marketStatuses={data.marketStatuses} />
        <PaperOnboarding userName={userName} />
      </div>
    );
  }

  const summary = data.summary;
  const investedPct =
    summary.totalPortfolioValue > 0
      ? Math.min(100, (summary.holdingsValue / summary.totalPortfolioValue) * 100)
      : 0;
  const cashPct = Math.max(0, 100 - investedPct);

  return (
    <div className="space-y-6">
      <PaperTradingSubnav
        hasAccount
        strictMarketHours={data.account.strictMarketHours}
        marketStatuses={data.marketStatuses}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-yellow-400">Virtual Portfolio Allocation</h1>
          <p className="text-xs text-[var(--muted-text)]">
            Capital distribution across your NSE/BSE virtual trading portfolio (INR).
          </p>
        </div>
        <PaperResetModal />
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="fintech-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">🇮🇳 Equity Virtual Portfolio (INR ₹)</h2>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-mono font-semibold ${
                summary.overallReturnPercent >= 0
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-rose-500/15 text-rose-500'
              }`}
            >
              {summary.overallReturnPercent >= 0 ? '+' : ''}
              {summary.overallReturnPercent.toFixed(2)}%
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[var(--secondary-bg)]">
              <p className="text-[var(--muted-text)]">Total Value</p>
              <p className="text-base font-bold font-mono mt-0.5">
                {formatCurrencyValue(summary.totalPortfolioValue, summary.currency)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[var(--secondary-bg)]">
              <p className="text-[var(--muted-text)]">Available Cash</p>
              <p className="text-base font-bold font-mono mt-0.5">
                {formatCurrencyValue(summary.availableCash, summary.currency)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[var(--secondary-bg)]">
              <p className="text-[var(--muted-text)]">Holdings Market Value</p>
              <p className="text-base font-bold font-mono mt-0.5">
                {formatCurrencyValue(summary.holdingsValue, summary.currency)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[var(--secondary-bg)]">
              <p className="text-[var(--muted-text)]">Total P&amp;L (Realized + Unrlz)</p>
              <p
                className={`text-base font-bold font-mono mt-0.5 ${
                  summary.totalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                }`}
              >
                {summary.totalPnl >= 0 ? '+' : ''}
                {formatCurrencyValue(summary.totalPnl, summary.currency)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-[var(--muted-text)]">
              <span>Equities ({investedPct.toFixed(1)}%)</span>
              <span>Cash ({cashPct.toFixed(1)}%)</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[var(--secondary-bg)] overflow-hidden flex">
              <div className="bg-indigo-500 h-full" style={{ width: `${investedPct}%` }} />
              <div className="bg-emerald-500/60 h-full" style={{ width: `${cashPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="fintech-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">Active Portfolio Holdings ({data.positions.length})</h3>
          <Link href="/paper-trading/positions" className="text-xs text-indigo-400 hover:underline">
            Manage Positions →
          </Link>
        </div>

        {data.positions.length === 0 ? (
          <p className="text-xs text-[var(--muted-text)] py-6 text-center">
            Your virtual portfolio currently holds 100% cash.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted-text)] text-left">
                  <th className="py-2 pr-3">Stock</th>
                  <th className="py-2 pr-3">Market</th>
                  <th className="py-2 pr-3">Sector</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Invested</th>
                  <th className="py-2 pr-3 text-right">Current Value</th>
                  <th className="py-2 text-right">Return</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.positions.map((pos) => (
                  <tr key={pos.id}>
                    <td className="py-2.5 pr-3 font-bold">
                      {pos.market === 'IN' ? (
                        <Link
                          href={`/stocks/${encodeURIComponent(pos.symbol)}`}
                          className="hover:text-indigo-400"
                        >
                          {pos.symbol}
                        </Link>
                      ) : (
                        <span>{pos.symbol}</span>
                      )}
                      <p className="font-normal text-[11px] text-[var(--muted-text)]">{pos.companyName}</p>
                    </td>
                    <td className="py-2.5 pr-3">{pos.exchange}</td>
                    <td className="py-2.5 pr-3 text-[var(--muted-text)]">{pos.sector}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{pos.quantity}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">
                      {formatCurrencyValue(pos.investedAmount, pos.currency)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono">
                      {formatCurrencyValue(pos.currentValue, pos.currency)}
                    </td>
                    <td
                      className={`py-2.5 text-right font-mono font-semibold ${
                        pos.unrealizedPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {pos.unrealizedPnl >= 0 ? '+' : ''}
                      {pos.returnPercent.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
