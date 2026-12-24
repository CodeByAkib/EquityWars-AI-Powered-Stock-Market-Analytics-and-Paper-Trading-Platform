'use client';

import { useMemo, useState, useTransition } from 'react';
import StockLogo from '@/components/StockLogo';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Briefcase, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import StockAutocompleteInput from '@/components/StockAutocompleteInput';
import {
  deletePortfolioHoldingAction,
  upsertPortfolioHoldingAction,
  type PortfolioSummaryDTO,
} from '@/lib/actions/portfolio.actions';
import { detectMarketMeta, formatCurrencyValue } from '@/lib/market-data/utils';

export default function PortfolioClient({
  portfolio,
}: {
  portfolio: PortfolioSummaryDTO;
}) {
  const router = useRouter();
  const [symbol, setSymbol] = useState('');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [shares, setShares] = useState('');
  const [avgBuyPrice, setAvgBuyPrice] = useState('');
  const [isPending, startTransition] = useTransition();

  const detected = useMemo(() => detectMarketMeta(symbol || 'RELIANCE.NS'), [symbol]);
  const currencyGlyph = '₹';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertPortfolioHoldingAction({
        symbol,
        company: selectedCompany || undefined,
        shares: Number(shares),
        avgBuyPrice: Number(avgBuyPrice),
      });
      if (!res.success) {
        toast.error('Failed to save holding', { description: res.error });
        return;
      }
      toast.success(`${symbol.toUpperCase()} saved to portfolio`);
      setSymbol('');
      setShares('');
      setAvgBuyPrice('');
      router.refresh();
    });
  };

  const handleDelete = (sym: string) => {
    startTransition(async () => {
      const res = await deletePortfolioHoldingAction(sym);
      if (!res.success) {
        toast.error('Failed to remove holding', { description: res.error });
        return;
      }
      toast.success(`${sym} removed from portfolio`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4">
        {/* Indian Portfolio Summary */}
        <div className="fintech-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
              🇮🇳 Equities (INR ₹)
            </span>
            <span className="text-xs text-[var(--muted-text)] font-mono">
              {portfolio.inTotals.holdingsCount} holdings
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-xl border border-white/10 bg-[var(--secondary-bg)]/50 p-3.5">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted-text)]">
                Current Value
              </p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1.5">
                {formatCurrencyValue(portfolio.inTotals.totalCurrentValue, 'INR')}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[var(--secondary-bg)]/50 p-3.5">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted-text)]">
                Invested
              </p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1.5">
                {formatCurrencyValue(portfolio.inTotals.totalInvested, 'INR')}
              </p>
            </div>
            <div
              className={`rounded-xl border p-3.5 ${
                portfolio.inTotals.totalPnl >= 0
                  ? 'border-emerald-500/25 bg-emerald-500/5'
                  : 'border-rose-500/25 bg-rose-500/5'
              }`}
            >
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted-text)]">
                Total P&amp;L
              </p>
              <p
                className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1.5 ${
                  portfolio.inTotals.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {portfolio.inTotals.totalPnl >= 0 ? '+' : ''}
                {formatCurrencyValue(portfolio.inTotals.totalPnl, 'INR')}
              </p>
            </div>
          </div>
        </div>

      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Add / Update Holding Form */}
        <form onSubmit={handleSave} className="fintech-card p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-400" />
              <h2 className="text-base font-semibold">Add / Update Holding</h2>
            </div>
            {symbol.trim() && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                  detected.market === 'IN'
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-indigo-500/15 text-indigo-400'
                }`}
              >
                {`🇮🇳 ${detected.exchange} · ₹`}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--muted-text)]">
              Search Stock Name or Symbol
            </label>
            <StockAutocompleteInput
              required
              value={symbol}
              onChange={(val) => {
                setSymbol(val);
                setSelectedCompany('');
              }}
              onSelectStock={(stock) => setSelectedCompany(stock.name)}
              placeholder="Type e.g. IRCTC, Swiggy, Reliance..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--muted-text)]">Quantity (Shares)</label>
            <input
              type="number"
              step="any"
              min="0.0001"
              required
              value={shares}
              onChange={(e) => setShares(e.target.value)}
              placeholder="e.g. 10"
              className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--muted-text)]">
              Average Buy Price ({currencyGlyph})
            </label>
            <input
              type="number"
              step="any"
              min="0"
              required
              value={avgBuyPrice}
              onChange={(e) => setAvgBuyPrice(e.target.value)}
              placeholder="e.g. 1250.00"
              className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>

          <Button type="submit" disabled={isPending} className="primary-btn w-full">
            {isPending ? 'Saving...' : 'Save Holding'}
          </Button>
        </form>

        {/* Holdings Table */}
        <div className="xl:col-span-2">
          {portfolio.holdings.length === 0 ? (
            <div className="watchlist-empty-container">
              <Briefcase className="h-10 w-10 text-indigo-400 mb-3" />
              <p className="empty-title">No holdings recorded</p>
              <p className="empty-description">
                Add NSE/BSE positions to track valuations and P&amp;L in INR.
              </p>
            </div>
          ) : (
            <div className="watchlist-table !overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse text-xs">
                <thead>
                  <tr className="table-header-row">
                    <th className="table-header py-3 px-2.5">Asset</th>
                    <th className="table-header py-3 px-2.5">Market</th>
                    <th className="table-header py-3 px-2.5">Shares</th>
                    <th className="table-header py-3 px-2.5">Avg Buy</th>
                    <th className="table-header py-3 px-2.5">LTP</th>
                    <th className="table-header py-3 px-2.5">Value</th>
                    <th className="table-header py-3 px-2.5">Total P&amp;L</th>
                    <th className="table-header py-3 px-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolio.holdings.filter((h) =>
                    h.market === 'IN' || h.symbol.endsWith('.NS') || h.symbol.endsWith('.BO')
                  ).map((h) => {
                    const pos = h.totalPnl >= 0;
                    const isIndia = h.market === 'IN';
                    return (
                      <tr key={h.symbol} className="table-row">
                        <td className="table-cell py-3 px-2.5">
                          <Link href={`/stocks/${h.symbol}`} className="flex items-center gap-2.5 hover:underline">
                            <StockLogo ticker={h.symbol} size="sm" />
                            <div>
                              <p className="font-mono font-bold text-indigo-400">{h.symbol}</p>
                              <p className="text-[11px] text-[var(--muted-text)] truncate max-w-[120px]">
                                {h.company}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="table-cell py-3 px-2.5 whitespace-nowrap">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              isIndia
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-indigo-500/15 text-indigo-400'
                            }`}
                          >
                            {`🇮🇳 ${h.exchange}`}
                          </span>
                        </td>
                        <td className="table-cell py-3 px-2.5 font-mono whitespace-nowrap">{h.shares}</td>
                        <td className="table-cell py-3 px-2.5 font-mono whitespace-nowrap">
                          {formatCurrencyValue(h.avgBuyPrice, h.currency)}
                        </td>
                        <td className="table-cell py-3 px-2.5 font-mono whitespace-nowrap">
                          {formatCurrencyValue(h.currentPrice, h.currency)}
                        </td>
                        <td className="table-cell py-3 px-2.5 font-mono whitespace-nowrap">
                          {formatCurrencyValue(h.currentValue, h.currency)}
                        </td>
                        <td
                          className={`table-cell py-3 px-2.5 font-mono whitespace-nowrap ${
                            pos ? 'text-emerald-500' : 'text-red-500'
                          }`}
                        >
                          {pos ? '+' : ''}
                          {formatCurrencyValue(h.totalPnl, h.currency)} ({h.totalPnlPercent.toFixed(2)}%)
                        </td>
                        <td className="table-cell py-3 px-2.5 text-right">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDelete(h.symbol)}
                            aria-label={`Remove ${h.symbol}`}
                            className="p-2 rounded-md hover:bg-[var(--secondary-bg)] cursor-pointer"
                          >
                            <Trash2 className="trash-icon" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
