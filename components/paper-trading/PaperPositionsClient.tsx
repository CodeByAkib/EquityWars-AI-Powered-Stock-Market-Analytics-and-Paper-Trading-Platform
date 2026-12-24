'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import StockLogo from '@/components/StockLogo';
import { ArrowUpDown } from 'lucide-react';
import PaperTradingSubnav from '@/components/paper-trading/PaperTradingSubnav';
import PaperOnboarding from '@/components/paper-trading/PaperOnboarding';
import PaperTradeModal from '@/components/paper-trading/PaperTradeModal';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import type { PaperOrderSide } from '@/lib/paper-trading/engine';
import type { PaperTradingDashboardDTO } from '@/lib/paper-trading/service';

export default function PaperPositionsClient({
  data,
  userName,
}: {
  data: PaperTradingDashboardDTO;
  userName: string;
}) {
  const [exchangeFilter, setExchangeFilter] = useState<'ALL' | 'NSE' | 'BSE'>('ALL');
  const [sortBy, setSortBy] = useState<'pnl_desc' | 'pnl_asc' | 'value_desc'>('pnl_desc');
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeSymbol, setTradeSymbol] = useState('RELIANCE.NS');
  const [tradeSide, setTradeSide] = useState<PaperOrderSide>('SELL');

  const filtered = useMemo(() => {
    const base =
      exchangeFilter === 'ALL'
        ? data.positions
        : data.positions.filter((p) => p.exchange.toUpperCase() === exchangeFilter);
    return [...base].sort((a, b) => {
      if (sortBy === 'pnl_desc') return b.returnPercent - a.returnPercent;
      if (sortBy === 'pnl_asc') return a.returnPercent - b.returnPercent;
      return b.currentValue - a.currentValue;
    });
  }, [data.positions, exchangeFilter, sortBy]);

  if (!data.hasAccount || !data.account) {
    return (
      <div className="space-y-6">
        <PaperTradingSubnav hasAccount={false} marketStatuses={data.marketStatuses} />
        <PaperOnboarding userName={userName} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PaperTradingSubnav
        hasAccount
        strictMarketHours={data.account.strictMarketHours}
        marketStatuses={data.marketStatuses}
        onNewTradeClick={() => {
          setTradeSymbol('RELIANCE.NS');
          setTradeSide('BUY');
          setTradeModalOpen(true);
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-yellow-400">Open Positions</h1>
          <p className="text-xs text-[var(--muted-text)]">
            Live mark-to-market unrealized P&amp;L across NSE/BSE holdings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-xs">
            {(['ALL', 'NSE', 'BSE'] as const).map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setExchangeFilter(ex)}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                  exchangeFilter === ex ? 'bg-indigo-600 text-white' : 'text-[var(--muted-text)]'
                }`}
              >
                {ex === 'ALL' ? 'All Exchanges' : ex}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) =>
                prev === 'pnl_desc' ? 'pnl_asc' : prev === 'pnl_asc' ? 'value_desc' : 'pnl_desc'
              )
            }
            className="h-8 px-3 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>
              {sortBy === 'pnl_desc'
                ? 'Return: High → Low'
                : sortBy === 'pnl_asc'
                  ? 'Return: Low → High'
                  : 'Value: High → Low'}
            </span>
          </button>
        </div>
      </div>

      <div className="fintech-card p-5">
        {filtered.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-semibold">No Open Positions Found</p>
            <p className="text-xs text-[var(--muted-text)]">
              Place a virtual BUY order to open your first position.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted-text)] text-left">
                  <th className="py-2.5 pr-3">Instrument</th>
                  <th className="py-2.5 pr-3">Market</th>
                  <th className="py-2.5 pr-3 text-right">Qty</th>
                  <th className="py-2.5 pr-3 text-right">Avg Buy</th>
                  <th className="py-2.5 pr-3 text-right">Current Price</th>
                  <th className="py-2.5 pr-3 text-right">Invested</th>
                  <th className="py-2.5 pr-3 text-right">Current Value</th>
                  <th className="py-2.5 pr-3 text-right">Unrealized P&amp;L</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((pos) => (
                  <tr key={pos.id} className="hover:bg-[var(--secondary-bg)]/40">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <StockLogo ticker={pos.symbol} size="sm" />
                        <div>
                          {pos.market === 'IN' ? (
                            <Link
                              href={`/stocks/${encodeURIComponent(pos.symbol)}`}
                              className="font-bold hover:text-indigo-400"
                            >
                              {pos.symbol}
                            </Link>
                          ) : (
                            <span className="font-bold">{pos.symbol}</span>
                          )}
                          <p className="text-[11px] text-[var(--muted-text)]">{pos.companyName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="px-1.5 py-0.5 rounded bg-[var(--secondary-bg)] border border-[var(--border)] font-medium">
                        {pos.exchange}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">
                      {pos.quantity}
                      {pos.reservedQuantity > 0 && (
                        <p className="text-[10px] text-amber-400">{pos.reservedQuantity} locked</p>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">
                      {formatCurrencyValue(pos.avgBuyPrice, pos.currency)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">
                      {formatCurrencyValue(pos.currentPrice, pos.currency)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">
                      {formatCurrencyValue(pos.investedAmount, pos.currency)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-semibold">
                      {formatCurrencyValue(pos.currentValue, pos.currency)}
                    </td>
                    <td
                      className={`py-3 pr-3 text-right font-mono font-semibold ${
                        pos.unrealizedPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {pos.unrealizedPnl >= 0 ? '+' : ''}
                      {formatCurrencyValue(pos.unrealizedPnl, pos.currency)}
                      <p className="text-[10px]">
                        ({pos.returnPercent >= 0 ? '+' : ''}
                        {pos.returnPercent.toFixed(2)}%)
                      </p>
                    </td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setTradeSymbol(pos.symbol);
                          setTradeSide('BUY');
                          setTradeModalOpen(true);
                        }}
                        className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 font-semibold cursor-pointer"
                      >
                        Buy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTradeSymbol(pos.symbol);
                          setTradeSide('SELL');
                          setTradeModalOpen(true);
                        }}
                        className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 font-semibold cursor-pointer"
                      >
                        Sell
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
