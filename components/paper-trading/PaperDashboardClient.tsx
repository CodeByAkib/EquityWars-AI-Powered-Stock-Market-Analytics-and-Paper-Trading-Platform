'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Briefcase, Layers, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import PaperTradingSubnav from '@/components/paper-trading/PaperTradingSubnav';
import PaperOnboarding from '@/components/paper-trading/PaperOnboarding';
import PaperPerformanceChart from '@/components/paper-trading/PaperPerformanceChart';
import PaperTradeModal from '@/components/paper-trading/PaperTradeModal';
import PaperResetModal from '@/components/paper-trading/PaperResetModal';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import type { PaperOrderSide } from '@/lib/paper-trading/engine';
import type { PaperTradingDashboardDTO } from '@/lib/paper-trading/service';

export default function PaperDashboardClient({
  data,
  userName,
}: {
  data: PaperTradingDashboardDTO;
  userName: string;
}) {
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeSymbol, setTradeSymbol] = useState('RELIANCE.NS');
  const [tradeSide, setTradeSide] = useState<PaperOrderSide>('BUY');

  if (!data.hasAccount || !data.account) {
    return (
      <div className="space-y-6">
        <PaperTradingSubnav hasAccount={false} marketStatuses={data.marketStatuses} />
        <PaperOnboarding userName={userName} />
      </div>
    );
  }

  const summary = data.summary;
  const topGainers = [...data.positions].sort((a, b) => b.unrealizedPnl - a.unrealizedPnl).slice(0, 3);
  const worstPerformers = [...data.positions].sort((a, b) => a.unrealizedPnl - b.unrealizedPnl).slice(0, 3);

  const openTrade = (sym: string, side: PaperOrderSide = 'BUY') => {
    setTradeSymbol(sym);
    setTradeSide(side);
    setTradeModalOpen(true);
  };

  return (
    <div className="space-y-7">
      <PaperTradingSubnav
        hasAccount
        strictMarketHours={data.account.strictMarketHours}
        marketStatuses={data.marketStatuses}
        onNewTradeClick={() => openTrade('RELIANCE.NS', 'BUY')}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-yellow-400">Paper Trading Dashboard</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openTrade('RELIANCE.NS', 'BUY')}
            className="h-10 px-5 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0 cursor-pointer"
          >
            + Place Virtual Trade
          </button>
          <PaperResetModal />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="fintech-card p-5 space-y-2 hover:border-indigo-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-[var(--muted-text)]">
            <span className="font-medium">Current Portfolio Value</span>
            <div className="h-8 w-8 rounded-lg bg-indigo-500/15 flex items-center justify-center">
              <Briefcase className="h-4 w-4 text-indigo-400" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums tracking-tight">
            {formatCurrencyValue(summary.totalPortfolioValue, summary.currency)}
          </p>
          <p className="text-xs text-[var(--muted-text)]">
            Initial Virtual Capital: {formatCurrencyValue(summary.initialCapital, summary.currency)}
          </p>
        </div>

        <div className="fintech-card p-5 space-y-2 hover:border-emerald-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-[var(--muted-text)]">
            <span className="font-medium">Available Virtual Cash</span>
            <div className="h-8 w-8 rounded-lg bg-emerald-500/15 flex items-center justify-center">
              <Wallet className="h-4 w-4 text-emerald-500" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums tracking-tight">
            {formatCurrencyValue(summary.availableCash, summary.currency)}
          </p>
          <p className="text-xs text-[var(--muted-text)]">
            Invested: {formatCurrencyValue(summary.investedAmount, summary.currency)}
            {summary.reservedCash > 0
              ? ` · Reserved: ${formatCurrencyValue(summary.reservedCash, summary.currency)}`
              : ''}
          </p>
        </div>

        <div className="fintech-card p-5 space-y-2 hover:border-indigo-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-[var(--muted-text)]">
            <span className="font-medium">
              Total P&amp;L ({summary.overallReturnPercent >= 0 ? '+' : ''}
              {summary.overallReturnPercent.toFixed(2)}%)
            </span>
            <div
              className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                summary.totalPnl >= 0 ? 'bg-emerald-500/15' : 'bg-rose-500/15'
              }`}
            >
              {summary.totalPnl >= 0 ? (
                <TrendingUp className="h-4 w-4 text-emerald-500" />
              ) : (
                <TrendingDown className="h-4 w-4 text-rose-500" />
              )}
            </div>
          </div>
          <p
            className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${
              summary.totalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {summary.totalPnl >= 0 ? '+' : ''}
            {formatCurrencyValue(summary.totalPnl, summary.currency)}
          </p>
          <p className="text-xs text-[var(--muted-text)]">
            Realized: {formatCurrencyValue(summary.realizedPnl, summary.currency)} · Unrealized:{' '}
            {formatCurrencyValue(summary.unrealizedPnl, summary.currency)}
          </p>
        </div>

        <div className="fintech-card p-5 space-y-2 hover:border-sky-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-[var(--muted-text)]">
            <span className="font-medium">Daily P&amp;L &amp; Positions</span>
            <div className="h-8 w-8 rounded-lg bg-sky-500/15 flex items-center justify-center">
              <Layers className="h-4 w-4 text-sky-400" />
            </div>
          </div>
          <p
            className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${
              summary.dayPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {summary.dayPnl >= 0 ? '+' : ''}
            {formatCurrencyValue(summary.dayPnl, summary.currency)}
          </p>
          <p className="text-xs text-[var(--muted-text)]">
            {summary.openPositionsCount} Open Position{summary.openPositionsCount === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <PaperPerformanceChart
        snapshots={data.snapshots}
        initialCapital={summary.initialCapital}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="fintech-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">Open Positions</h3>
            <Link href="/paper-trading/positions" className="text-xs text-indigo-400 hover:underline">
              View All →
            </Link>
          </div>
          {data.positions.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-[var(--secondary-bg)]/40 border border-dashed border-[var(--border)] space-y-2">
              <p className="text-sm font-semibold">No Open Positions</p>
              <p className="text-xs text-[var(--muted-text)]">
                Buy NSE or BSE stocks with virtual cash to build your portfolio.
              </p>
              <button
                type="button"
                onClick={() => openTrade('RELIANCE.NS', 'BUY')}
                className="px-4 py-2 rounded-full bg-[#FF6B00] hover:bg-[#E55F00] text-white text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,107,0,0.5)] cursor-pointer"
              >
                Place First Trade
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {data.positions.slice(0, 6).map((pos) => (
                <div key={pos.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-1.5">
                      {pos.market === 'IN' ? (
                        <Link
                          href={`/stocks/${encodeURIComponent(pos.symbol)}`}
                          className="font-bold hover:text-indigo-400 inline-flex items-center gap-0.5"
                        >
                          {pos.symbol}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openTrade(pos.symbol, 'BUY')}
                          className="font-bold hover:text-indigo-400 cursor-pointer"
                        >
                          {pos.symbol}
                        </button>
                      )}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--secondary-bg)] border border-[var(--border)]">
                        {pos.exchange}
                      </span>
                    </div>
                    <p className="text-[var(--muted-text)]">
                      {pos.quantity} qty · Avg {formatCurrencyValue(pos.avgBuyPrice, pos.currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono font-semibold">
                        {formatCurrencyValue(pos.currentValue, pos.currency)}
                      </p>
                      <p
                        className={`font-mono text-[11px] ${
                          pos.unrealizedPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      >
                        {pos.unrealizedPnl >= 0 ? '+' : ''}
                        {formatCurrencyValue(pos.unrealizedPnl, pos.currency)} ({pos.returnPercent.toFixed(2)}%)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openTrade(pos.symbol, 'SELL')}
                      className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 font-semibold cursor-pointer"
                    >
                      Sell
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="fintech-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">Recent Trading Activity</h3>
            <Link href="/paper-trading/history" className="text-xs text-indigo-400 hover:underline">
              Full Ledger →
            </Link>
          </div>
          {data.recentTransactions.length === 0 && data.recentOrders.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-[var(--secondary-bg)]/40 border border-dashed border-[var(--border)]">
              <p className="text-sm font-semibold">No Activity Yet</p>
              <p className="text-xs text-[var(--muted-text)] mt-1">
                Executed trades and pending limit orders will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {data.recentOrders.slice(0, 6).map((ord) => (
                <div key={ord.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          ord.side === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {ord.side}
                      </span>
                      <span className="font-bold">{ord.symbol}</span>
                      <span className="text-[var(--muted-text)]">{ord.orderType}</span>
                    </div>
                    <p className="text-[11px] text-[var(--muted-text)] mt-0.5">
                      Qty {ord.quantity} · {new Date(ord.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        ord.status === 'EXECUTED'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : ord.status === 'PENDING'
                            ? 'bg-amber-500/15 text-amber-400'
                            : ord.status === 'CANCELLED'
                              ? 'bg-slate-500/20 text-slate-400'
                              : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {ord.status}
                    </span>
                    {ord.executionPrice && (
                      <p className="font-mono text-[11px] mt-0.5">
                        {formatCurrencyValue(ord.executionPrice, ord.currency)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <PaperTradeModal
        open={tradeModalOpen}
        onOpenChange={setTradeModalOpen}
        symbol={tradeSymbol}
        defaultSide={tradeSide}
        allowSymbolSearch
      />
    </div>
  );
}
