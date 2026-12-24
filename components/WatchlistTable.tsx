'use client';

import React, { useMemo, useState, useTransition } from 'react';
import StockLogo from '@/components/StockLogo';
import { useRouter } from 'next/navigation';
import { ArrowUpDown, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import Sparkline from '@/components/Sparkline';
import { removeFromWatchlist, type WatchlistStockWithSparkline } from '@/lib/actions/watchlist.actions';

type SortKey = 'company' | 'price' | 'change' | 'volume';

export default function WatchlistTable({
  watchlist,
}: {
  watchlist: WatchlistStockWithSparkline[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<WatchlistStockWithSparkline[]>(watchlist);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>('All Stocks');
  const [customTabs] = useState<string[]>(['Fav']);
  const [editMode, setEditMode] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('company');
  const [sortAsc, setSortAsc] = useState(true);
  const [removingSymbol, setRemovingSymbol] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((a) => !a);
    else {
      setSortKey(key);
      setSortAsc(key === 'company');
    }
  };

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((stock) => {
      const matchesQuery =
        !q ||
        stock.company.toLowerCase().includes(q) ||
        stock.symbol.toLowerCase().includes(q);
      if (!matchesQuery) return false;
      if (activeTab === 'Gainers') return (stock.changePercent ?? 0) >= 0;
      if (activeTab === 'Losers') return (stock.changePercent ?? 0) < 0;
      return true;
    });

    return [...list].sort((a, b) => {
      const dir = sortAsc ? 1 : -1;
      if (sortKey === 'company') return a.company.localeCompare(b.company) * dir;
      if (sortKey === 'price') return ((a.currentPrice ?? 0) - (b.currentPrice ?? 0)) * dir;
      if (sortKey === 'change') return ((a.changePercent ?? 0) - (b.changePercent ?? 0)) * dir;
      return 0;
    });
  }, [items, query, activeTab, sortKey, sortAsc]);

  const handleRemove = (symbol: string) => {
    setRemovingSymbol(symbol);
    startTransition(async () => {
      const res = await removeFromWatchlist(symbol);
      setRemovingSymbol(null);
      if (res.success) {
        setItems((prev) => prev.filter((item) => item.symbol !== symbol));
        toast.success(`${symbol} removed from watchlist`);
      } else {
        toast.error(res.error || 'Failed to remove stock');
      }
    });
  };

  const tabs = ['All Stocks', ...customTabs, 'Gainers', 'Losers'];

  return (
    <div className="space-y-4">
      {/* Top Watchlist Tabs */}
      <div className="flex items-center gap-6 border-b border-[var(--border)] overflow-x-auto">
        {tabs.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-indigo-500 text-[var(--foreground)] font-semibold'
                  : 'border-transparent text-[var(--muted-text)] hover:text-[var(--foreground)]'
              }`}
            >
              {tab}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => router.push('/explore?market=india')}
          className="pb-3 text-sm font-medium whitespace-nowrap text-emerald-500 dark:text-emerald-400 hover:text-emerald-400 dark:hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Watchlist
        </button>
      </div>

      {/* Search + Desktop Edit */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted-text)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your watchlist"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-text)] focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditMode((e) => !e)}
            className={`h-9 px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              editMode
                ? 'border-indigo-500 bg-indigo-500/15 text-indigo-400'
                : 'border-[var(--border)] bg-[var(--secondary-bg)] hover:border-indigo-500/50'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            {editMode ? 'Done' : 'Edit'}
          </button>
        </div>
      </div>

      {/* Mobile Card View (< md) */}
      <div className="md:hidden space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-medium text-[var(--muted-text)]">
            {filteredItems.length} {filteredItems.length === 1 ? 'Stock' : 'Stocks'}
          </span>
          <div className="flex items-center gap-1.5">
            {(
              [
                { key: 'company', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'change', label: '1D %' },
              ] as const
            ).map((s) => {
              const isSorted = sortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleSort(s.key)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                    isSorted
                      ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-500 dark:text-indigo-300'
                      : 'bg-[var(--secondary-bg)] border-[var(--border)] text-[var(--muted-text)]'
                  }`}
                >
                  {s.label}
                  <ArrowUpDown className="h-2.5 w-2.5" />
                </button>
              );
            })}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="fintech-card py-10 px-4 text-center text-sm text-[var(--muted-text)]">
            No stocks match the current filter.
          </div>
        ) : (
          filteredItems.map((stock) => {
            const pct = stock.changePercent ?? 0;
            const positive = pct >= 0;
            const price = stock.currentPrice ?? 0;
            const changeAmt = price && pct ? (price * pct) / 100 : 0;

            return (
              <div
                key={stock.symbol}
                onClick={() => router.push(`/stocks/${encodeURIComponent(stock.symbol)}`)}
                className="fintech-card p-3.5 space-y-3 cursor-pointer active:scale-[0.99] transition-transform"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="shrink-0">
                      <StockLogo ticker={stock.symbol} size="sm" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[var(--foreground)] truncate">
                        {stock.company}
                      </p>
                      <p className="text-[11px] font-mono text-[var(--muted-text)] truncate">
                        {stock.symbol}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 font-mono">
                    <p className="text-sm font-bold text-[var(--foreground)]">
                      {stock.priceFormatted}
                    </p>
                    <p
                      className={`text-[11px] font-semibold ${
                        positive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {positive ? '+' : '-'}₹{Math.abs(changeAmt).toFixed(2)} ({positive ? '+' : ''}
                      {pct.toFixed(2)}%)
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]/60">
                  <div className="shrink-0">
                    <Sparkline data={stock.sparkline} positive={positive} width={84} height={24} />
                  </div>

                  <div className="flex items-center gap-2.5 text-[11px] text-[var(--muted-text)]">
                    {stock.marketCap && (
                      <span className="font-mono whitespace-nowrap">{stock.marketCap}</span>
                    )}
                    <div className="inline-flex items-center gap-1 text-[10px]">
                      <span>L</span>
                      <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/15 relative">
                        <span
                          className="absolute top-1/2 -translate-y-1/2 h-2.5 w-1 rounded-full bg-indigo-500 dark:bg-white"
                          style={{ left: `${Math.min(90, Math.max(10, 50 + pct * 8))}%` }}
                        />
                      </div>
                      <span>H</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(stock.symbol);
                      }}
                      disabled={removingSymbol === stock.symbol}
                      aria-label={`Remove ${stock.symbol} from watchlist`}
                      title="Remove from watchlist"
                      className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-500 hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Groww-style 6-column Watchlist Table (Desktop >= md) */}
      <div className="hidden md:block watchlist-table !overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="table-header-row text-xs text-[var(--muted-text)]">
              <th className="table-header py-3 px-3 whitespace-nowrap">
                <button type="button" onClick={() => toggleSort('company')} className="inline-flex items-center gap-1 hover:text-[var(--foreground)] cursor-pointer">
                  Company ({filteredItems.length}) <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="table-header py-3 px-3 whitespace-nowrap">Trend</th>
              <th className="table-header py-3 px-3 whitespace-nowrap text-right">
                <button type="button" onClick={() => toggleSort('price')} className="inline-flex items-center gap-1 hover:text-[var(--foreground)] cursor-pointer">
                  Mkt price <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="table-header py-3 px-3 whitespace-nowrap text-right">
                <button type="button" onClick={() => toggleSort('change')} className="inline-flex items-center gap-1 hover:text-[var(--foreground)] cursor-pointer">
                  1D change <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="table-header py-3 px-3 whitespace-nowrap text-right hidden md:table-cell">1D vol</th>
              <th className="table-header py-3 px-3 whitespace-nowrap text-right hidden sm:table-cell">
                {editMode ? 'Remove' : '52W perf'}
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-sm text-[var(--muted-text)]">
                  No stocks match the current filter.
                </td>
              </tr>
            ) : (
              filteredItems.map((stock) => {
                const pct = stock.changePercent ?? 0;
                const positive = pct >= 0;
                const price = stock.currentPrice ?? 0;
                const changeAmt = price && pct ? (price * pct) / 100 : 0;

                return (
                  <tr
                    key={stock.symbol}
                    onClick={() => router.push(`/stocks/${encodeURIComponent(stock.symbol)}`)}
                    className="table-row cursor-pointer hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="table-cell py-3.5 px-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <StockLogo ticker={stock.symbol} size="sm" />
                        <span className="font-medium text-sm text-[var(--foreground)] truncate max-w-[200px]">
                          {stock.company}
                        </span>
                      </div>
                    </td>

                    <td className="table-cell py-3.5 px-3">
                      <Sparkline data={stock.sparkline} positive={positive} width={92} height={28} />
                    </td>

                    <td className="table-cell py-3.5 px-3 text-right font-mono text-sm font-medium text-[var(--foreground)]">
                      {stock.priceFormatted}
                    </td>

                    <td className={`table-cell py-3.5 px-3 text-right font-mono text-sm font-medium ${positive ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {positive ? '+' : '-'}₹{Math.abs(changeAmt).toFixed(2)} ({positive ? '+' : ''}
                      {pct.toFixed(2)}%)
                    </td>

                    <td className="table-cell py-3.5 px-3 text-right font-mono text-sm text-[var(--muted-text)] hidden md:table-cell">
                      {stock.marketCap || '—'}
                    </td>

                    <td
                      className="table-cell py-3.5 px-3 text-right hidden sm:table-cell"
                      onClick={(e) => {
                        if (editMode) e.stopPropagation();
                      }}
                    >
                      {editMode ? (
                        <button
                          type="button"
                          onClick={() => handleRemove(stock.symbol)}
                          disabled={removingSymbol === stock.symbol}
                          className="p-1.5 rounded-md text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          title="Remove from watchlist"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 text-[10px] text-[var(--muted-text)]">
                          <span>L</span>
                          <div className="w-16 h-1 rounded-full bg-white/15 relative">
                            <span
                              className="absolute top-1/2 -translate-y-1/2 h-2.5 w-1 rounded-full bg-white"
                              style={{ left: `${Math.min(90, Math.max(10, 50 + pct * 8))}%` }}
                            />
                          </div>
                          <span>H</span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
