'use client';

import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import PaperTradingSubnav from '@/components/paper-trading/PaperTradingSubnav';
import PaperOnboarding from '@/components/paper-trading/PaperOnboarding';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import type { PaperAccountDTO, PaperTransactionDTO } from '@/lib/paper-trading/service';

const PAGE_SIZE = 15;

export default function PaperHistoryClient({
  hasAccount,
  account,
  transactions,
  marketStatuses,
  userName,
}: {
  hasAccount: boolean;
  account: PaperAccountDTO | null;
  transactions: PaperTransactionDTO[];
  marketStatuses: {
    india: { isOpen: boolean; label: string; detail: string; hoursLabel: string };
  };
  userName: string;
}) {
  const [search, setSearch] = useState('');
  const [exchangeFilter, setExchangeFilter] = useState<'ALL' | 'NSE' | 'BSE'>('ALL');
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = fromDate ? new Date(fromDate).getTime() : 0;

    return transactions.filter((t) => {
      if (exchangeFilter !== 'ALL' && t.exchange.toUpperCase() !== exchangeFilter) return false;
      if (sideFilter !== 'ALL' && t.side !== sideFilter) return false;
      if (fromMs && new Date(t.executedAt).getTime() < fromMs) return false;
      if (
        q &&
        !t.symbol.toLowerCase().includes(q) &&
        !t.companyName.toLowerCase().includes(q) &&
        !t.transactionNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, search, exchangeFilter, sideFilter, fromDate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!hasAccount || !account) {
    return (
      <div className="space-y-6">
        <PaperTradingSubnav hasAccount={false} marketStatuses={marketStatuses} />
        <PaperOnboarding userName={userName} />
      </div>
    );
  }

  const exportCsv = () => {
    const headers = [
      'Transaction ID',
      'Symbol',
      'Company',
      'Market',
      'Exchange',
      'Currency',
      'Side',
      'Order Type',
      'Quantity',
      'Execution Price',
      'Gross Amount',
      'Simulated Charges',
      'Net Amount',
      'Realized PnL',
      'Timestamp',
    ];
    const escapeCell = (val: unknown) => {
      const s = String(val ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const rows = filtered.map((t) =>
      [
        t.transactionNumber,
        t.symbol,
        t.companyName,
        t.market,
        t.exchange,
        t.currency,
        t.side,
        t.orderType,
        t.quantity,
        t.executionPrice,
        t.grossAmount,
        t.charges,
        t.netAmount,
        t.realizedPnl ?? '',
        t.executedAt,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `equitywars-paper-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PaperTradingSubnav
        hasAccount
        strictMarketHours={account.strictMarketHours}
        marketStatuses={marketStatuses}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-yellow-400">Immutable Transaction History</h1>
          <p className="text-xs text-[var(--muted-text)]">
            Permanent ledger of all executed simulated trades, charges, and realized P&amp;L.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          className="h-9 px-3.5 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] hover:border-indigo-500/50 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV ({filtered.length})
        </button>
      </div>

      <div className="fintech-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-[var(--muted-text)] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search symbol or TXN ID..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] focus:outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={exchangeFilter}
          onChange={(e) => {
            setExchangeFilter(e.target.value as 'ALL' | 'NSE' | 'BSE');
            setPage(1);
          }}
          className="h-8 px-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)]"
        >
          <option value="ALL">All Exchanges (NSE &amp; BSE)</option>
          <option value="NSE">NSE Only</option>
          <option value="BSE">BSE Only</option>
        </select>

        <select
          value={sideFilter}
          onChange={(e) => {
            setSideFilter(e.target.value as 'ALL' | 'BUY' | 'SELL');
            setPage(1);
          }}
          className="h-8 px-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)]"
        >
          <option value="ALL">All Types (Buy &amp; Sell)</option>
          <option value="BUY">BUY Trades Only</option>
          <option value="SELL">SELL Trades Only</option>
        </select>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          className="h-8 px-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)]"
        />
      </div>

      <div className="fintech-card p-5 space-y-4">
        {paged.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="text-sm font-semibold">No Matching Transactions</p>
            <p className="text-xs text-[var(--muted-text)]">
              Executed paper trades will be recorded here permanently.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted-text)] text-left">
                  <th className="py-2.5 pr-3">TXN ID</th>
                  <th className="py-2.5 pr-3">Stock</th>
                  <th className="py-2.5 pr-3">Side</th>
                  <th className="py-2.5 pr-3 text-right">Qty</th>
                  <th className="py-2.5 pr-3 text-right">Exec Price</th>
                  <th className="py-2.5 pr-3 text-right">Total Value</th>
                  <th className="py-2.5 pr-3 text-right">Simulated Charges</th>
                  <th className="py-2.5 pr-3 text-right">Realized P&amp;L</th>
                  <th className="py-2.5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {paged.map((t) => (
                  <tr key={t.id} className="hover:bg-[var(--secondary-bg)]/40">
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[var(--muted-text)]">
                      {t.transactionNumber}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-bold">{t.symbol}</span>
                      <p className="text-[11px] text-[var(--muted-text)]">
                        {t.companyName} · {t.exchange}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          t.side === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {t.side}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono">{t.quantity}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">
                      {formatCurrencyValue(t.executionPrice, t.currency)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono">
                      {formatCurrencyValue(t.grossAmount, t.currency)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-amber-400">
                      {formatCurrencyValue(t.charges, t.currency)}
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-mono font-semibold ${
                        typeof t.realizedPnl === 'number'
                          ? t.realizedPnl >= 0
                            ? 'text-emerald-500'
                            : 'text-rose-500'
                          : 'text-[var(--muted-text)]'
                      }`}
                    >
                      {typeof t.realizedPnl === 'number'
                        ? `${t.realizedPnl >= 0 ? '+' : ''}${formatCurrencyValue(t.realizedPnl, t.currency)}`
                        : '—'}
                    </td>
                    <td className="py-2.5 text-right text-[11px] text-[var(--muted-text)] whitespace-nowrap">
                      {new Date(t.executedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-xs">
            <span className="text-[var(--muted-text)]">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded border border-[var(--border)] bg-[var(--secondary-bg)] disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded border border-[var(--border)] bg-[var(--secondary-bg)] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
