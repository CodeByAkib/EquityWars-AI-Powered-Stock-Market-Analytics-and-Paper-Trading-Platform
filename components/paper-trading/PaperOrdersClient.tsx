'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import StockLogo from '@/components/StockLogo';
import { toast } from 'sonner';
import { XCircle } from 'lucide-react';
import PaperTradingSubnav from '@/components/paper-trading/PaperTradingSubnav';
import PaperOnboarding from '@/components/paper-trading/PaperOnboarding';
import PaperTradeModal from '@/components/paper-trading/PaperTradeModal';
import { cancelPaperOrderAction } from '@/lib/actions/paper-trading.actions';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import type { PaperOrderStatus } from '@/lib/paper-trading/engine';
import type { PaperAccountDTO, PaperOrderDTO } from '@/lib/paper-trading/service';

export default function PaperOrdersClient({
  hasAccount,
  account,
  orders,
  marketStatuses,
  userName,
}: {
  hasAccount: boolean;
  account: PaperAccountDTO | null;
  orders: PaperOrderDTO[];
  marketStatuses: {
    india: { isOpen: boolean; label: string; detail: string; hoursLabel: string };
  };
  userName: string;
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<'ALL' | PaperOrderStatus>('ALL');
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  if (!hasAccount || !account) {
    return (
      <div className="space-y-6">
        <PaperTradingSubnav hasAccount={false} marketStatuses={marketStatuses} />
        <PaperOnboarding userName={userName} />
      </div>
    );
  }

  const handleCancel = (orderId: string) => {
    startTransition(async () => {
      const res = await cancelPaperOrderAction(orderId);
      if (!res.success) {
        toast.error(res.error || 'Could not cancel order.');
        return;
      }
      toast.success('Pending order cancelled and reserved balance/shares released.');
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PaperTradingSubnav
        hasAccount
        strictMarketHours={account.strictMarketHours}
        marketStatuses={marketStatuses}
        onNewTradeClick={() => setTradeModalOpen(true)}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-yellow-400">Order Book &amp; Pending Engine</h1>
          <p className="text-xs text-[var(--muted-text)]">
            Monitor Pending Limit/Stop-Loss orders, filled executions, and cancel eligible pending orders.
          </p>
        </div>

        <div className="flex flex-nowrap items-center gap-1 p-1 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-[11px] sm:text-xs overflow-x-auto scrollbar-hide max-w-full">
          {(['ALL', 'PENDING', 'EXECUTED', 'CANCELLED', 'REJECTED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2 sm:px-2.5 py-1 rounded font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === st ? 'bg-indigo-600 text-white' : 'text-[var(--muted-text)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="fintech-card p-5">
        {filtered.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-semibold">No {statusFilter === 'ALL' ? '' : statusFilter} Orders</p>
            <p className="text-xs text-[var(--muted-text)]">
              Submit Market, Limit, or Stop-Loss simulated orders to track them here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted-text)] text-left">
                  <th className="py-2.5 pr-3">Order ID</th>
                  <th className="py-2.5 pr-3">Stock</th>
                  <th className="py-2.5 pr-3">Type / Side</th>
                  <th className="py-2.5 pr-3 text-right">Qty</th>
                  <th className="py-2.5 pr-3 text-right">Order Price</th>
                  <th className="py-2.5 pr-3 text-right">Execution Price</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[var(--secondary-bg)]/40">
                    <td className="py-3 pr-3 font-mono text-[11px] text-[var(--muted-text)]">
                      {ord.orderNumber}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <StockLogo ticker={ord.symbol} size="sm" />
                        <div>
                          <span className="font-bold">{ord.symbol}</span>
                          <p className="text-[11px] text-[var(--muted-text)]">{ord.companyName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold mr-1.5 ${
                          ord.side === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {ord.side}
                      </span>
                      <span className="font-medium">{ord.orderType}</span>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">{ord.quantity}</td>
                    <td className="py-3 pr-3 text-right font-mono">
                      {ord.orderPrice ? formatCurrencyValue(ord.orderPrice, ord.currency) : 'Market'}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">
                      {ord.executionPrice ? formatCurrencyValue(ord.executionPrice, ord.currency) : '—'}
                    </td>
                    <td className="py-3 pr-3">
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
                      {ord.statusReason && (
                        <p className="text-[10px] text-[var(--muted-text)] max-w-[220px] truncate mt-0.5">
                          {ord.statusReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-[11px] text-[var(--muted-text)] whitespace-nowrap">
                      {new Date(ord.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 text-right">
                      {ord.status === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => handleCancel(ord.id)}
                          disabled={isPending}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 font-semibold cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--muted-text)]">—</span>
                      )}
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
        symbol="RELIANCE.NS"
        allowSymbolSearch
      />
    </div>
  );
}
