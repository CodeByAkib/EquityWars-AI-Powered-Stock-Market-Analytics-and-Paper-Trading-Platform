'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { AlertCircle, CheckCircle2, Clock, Loader2, Search, ShieldAlert } from 'lucide-react';
import {
  placePaperOrderAction,
  previewPaperOrderAction,
  searchPaperStocksAction,
  type PaperOrderPreviewDTO,
} from '@/lib/actions/paper-trading.actions';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import { pushAppNotification } from '@/lib/notifications';
import type { PaperOrderSide, PaperOrderType } from '@/lib/paper-trading/engine';

interface Props {
  initialSymbol?: string;
  initialSide?: PaperOrderSide;
  allowSymbolSearch?: boolean;
  onSuccess?: () => void;
}

function makeIdemKey() {
  return `pt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function PaperTradeForm({
  initialSymbol = 'RELIANCE.NS',
  initialSide = 'BUY',
  allowSymbolSearch = true,
  onSuccess,
}: Props) {
  const router = useRouter();
  const [symbol, setSymbol] = useState(initialSymbol.toUpperCase());
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{ symbol: string; companyName: string; exchange: string; currency: 'INR' }>
  >([]);
  const [searching, setSearching] = useState(false);

  const [side, setSide] = useState<PaperOrderSide>(initialSide);
  const [orderType, setOrderType] = useState<PaperOrderType>('MARKET');
  const [quantity, setQuantity] = useState<string>('1');
  const [limitPrice, setLimitPrice] = useState<string>('');
  const [stopPrice, setStopPrice] = useState<string>('');
  const [preview, setPreview] = useState<PaperOrderPreviewDTO | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [idemKey, setIdemKey] = useState<string>(() => makeIdemKey());
  const [isSubmitting, startSubmit] = useTransition();

  useEffect(() => {
    const q = searchQuery.trim();
    if (!allowSymbolSearch || q.length < 2) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const items = await searchPaperStocksAction(q);
        if (!cancelled) {
          setSearchResults(
            items.slice(0, 6).map((i) => ({
              symbol: i.symbol,
              companyName: i.name,
              exchange: i.exchange,
              currency: 'INR',
            }))
          );
        }
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, allowSymbolSearch]);

  useEffect(() => {
    let cancelled = false;
    const qtyNum = Number(quantity) || 0;
    const lpNum = Number(limitPrice) || undefined;
    const spNum = Number(stopPrice) || undefined;

    const timer = setTimeout(async () => {
      setLoadingPreview(true);
      try {
        const data = await previewPaperOrderAction({
          symbol,
          side,
          orderType,
          quantity: qtyNum,
          limitPrice: lpNum,
          stopPrice: spNum,
        });
        if (!cancelled) {
          setPreview(data);
          if (orderType === 'LIMIT' && !limitPrice && data.currentPrice) {
            setLimitPrice(data.currentPrice.toFixed(2));
          }
          if (orderType === 'STOP_LOSS' && !stopPrice && data.currentPrice) {
            setStopPrice(data.currentPrice.toFixed(2));
          }
        }
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [symbol, side, orderType, quantity, limitPrice, stopPrice]);

  const currency = 'INR' as const;

  const validationError = useMemo(() => {
    if (!preview?.hasAccount) return null;
    const q = Number(quantity);
    if (!Number.isFinite(q) || q <= 0) return 'Enter a valid quantity > 0.';
    if (orderType === 'LIMIT' && !(Number(limitPrice) > 0)) return 'Enter a valid limit price.';
    if (orderType === 'STOP_LOSS' && !(Number(stopPrice) > 0)) return 'Enter a valid stop price.';
    if (!preview.currentPrice || preview.currentPrice <= 0) return 'Live quote unavailable.';
    if (side === 'BUY' && preview.estimatedTotal > preview.availableCash) {
      return `Insufficient virtual ${currency} cash balance.`;
    }
    if (side === 'SELL' && q > preview.availableToSell) {
      return `Only ${preview.availableToSell} shares available to sell.`;
    }
    return null;
  }, [preview, quantity, orderType, limitPrice, stopPrice, side, currency]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview?.hasAccount) {
      toast.error('Please initialize your Paper Trading account first.');
      return;
    }
    if (validationError) {
      toast.error(validationError);
      return;
    }

    startSubmit(async () => {
      const res = await placePaperOrderAction({
        symbol,
        side,
        orderType,
        quantity: Number(quantity),
        limitPrice: orderType === 'LIMIT' ? Number(limitPrice) : undefined,
        stopPrice: orderType === 'STOP_LOSS' ? Number(stopPrice) : undefined,
        idempotencyKey: idemKey,
      });

      if (!res.success) {
        toast.error(res.error || 'Simulated order rejected.');
        return;
      }

      if (res.order?.status === 'EXECUTED') {
        const fillDesc = `Simulated ${side} filled: ${res.order.quantity} ${res.order.symbol} @ ${formatCurrencyValue(
          res.order.executionPrice ?? 0,
          res.order.currency
        )}`;
        toast.success(fillDesc);
        pushAppNotification({
          title: `Paper ${side} Executed`,
          description: fillDesc,
          badge: side,
          href: '/paper-trading',
          kind: 'trade',
        });
      } else {
        const queueDesc = `Order queued (${res.order?.status}): ${res.order?.statusReason || 'Waiting for trigger.'}`;
        toast.info(queueDesc);
        pushAppNotification({
          title: `Paper ${side} Queued`,
          description: queueDesc,
          badge: 'Queued',
          href: '/paper-trading/orders',
          kind: 'trade',
        });
      }
      setIdemKey(makeIdemKey());
      router.refresh();
      onSuccess?.();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {allowSymbolSearch && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[var(--muted-text)]">
              Search Stock (🇮🇳 NSE / BSE)
            </label>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-[var(--muted-text)] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search RELIANCE, TCS, HDFCBANK, INFY..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-xs focus:outline-none focus:border-indigo-500"
            />
            {searching && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--muted-text)] absolute right-3 top-2.5" />
            )}
          </div>

          {searchResults.length > 0 && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] divide-y divide-[var(--border)] max-h-44 overflow-y-auto">
              {searchResults.map((item) => (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => {
                    setSymbol(item.symbol);
                    setSearchQuery('');
                    setSearchResults([]);
                    setLimitPrice('');
                    setStopPrice('');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[var(--secondary-bg)] flex items-center justify-between text-xs cursor-pointer"
                >
                  <div>
                    <span className="font-bold">{item.symbol}</span>
                    <span className="text-[var(--muted-text)] ml-2">{item.companyName}</span>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--secondary-bg)] border border-[var(--border)]">
                    {item.exchange} · ₹
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="p-3.5 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm">{preview?.symbol || symbol}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--background)] border border-[var(--border)] font-medium">
              {preview?.exchange || 'NSE'}
            </span>
          </div>
          <p className="text-xs text-[var(--muted-text)] mt-0.5">
            {preview?.companyName || 'Loading quote...'}
          </p>
        </div>

        <div className="text-right">
          {loadingPreview && !preview ? (
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400 ml-auto" />
          ) : (
            <>
              <p className="text-base font-bold font-mono tabular-nums">
                {preview?.currentPrice ? formatCurrencyValue(preview.currentPrice, currency) : 'N/A'}
              </p>
              <p
                className={`text-[11px] font-mono ${
                  (preview?.changePercent ?? 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'
                }`}
              >
                {(preview?.changePercent ?? 0) >= 0 ? '+' : ''}
                {(preview?.changePercent ?? 0).toFixed(2)}%
              </p>
            </>
          )}
        </div>
      </div>

      {preview && !preview.hasAccount && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs space-y-2">
          <p className="font-semibold text-amber-400">Virtual Trading Account Required</p>
          <p className="text-[var(--muted-text)]">
            Create your free Paper Trading account first to receive ₹10,00,000 + $100,000 virtual
            starting balance.
          </p>
          <Link
            href="/paper-trading"
            className="inline-flex items-center px-4 py-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] text-white font-semibold transition-all duration-200 hover:-translate-y-0.5"
          >
            Activate Paper Trading →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)]">
        <button
          type="button"
          onClick={() => setSide('BUY')}
          className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            side === 'BUY'
              ? 'bg-emerald-600 text-white'
              : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
          }`}
        >
          BUY
        </button>
        <button
          type="button"
          onClick={() => setSide('SELL')}
          className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            side === 'SELL'
              ? 'bg-rose-600 text-white'
              : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
          }`}
        >
          SELL
        </button>
      </div>

      <div>
        <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1.5">
          Order Type
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(['MARKET', 'LIMIT', 'STOP_LOSS'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setOrderType(t)}
              className={`h-8 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                orderType === t
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-400'
                  : 'border-[var(--border)] bg-[var(--secondary-bg)] text-[var(--muted-text)]'
              }`}
            >
              {t === 'STOP_LOSS' ? 'Stop-Loss' : t === 'LIMIT' ? 'Limit' : 'Market'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-[var(--muted-text)]">Quantity</label>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setQuantity((q) => String(Math.max(1, (Number(q) || 1) - 1)))}
              className="h-9 w-9 shrink-0 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] hover:border-indigo-500/50 text-sm font-bold flex items-center justify-center cursor-pointer"
              aria-label="Decrease quantity"
            >
              -
            </button>
            <input
              type="number"
              min="0.0001"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-sm font-mono text-center focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => setQuantity((q) => String((Number(q) || 0) + 1))}
              className="h-9 w-9 shrink-0 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] hover:border-indigo-500/50 text-sm font-bold flex items-center justify-center cursor-pointer"
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
        </div>

        {orderType === 'LIMIT' && (
          <div>
            <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1">
              Limit Price ({currency === 'INR' ? '₹' : '$'})
            </label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={limitPrice}
              onChange={(e) => setLimitPrice(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-sm font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>
        )}

        {orderType === 'STOP_LOSS' && (
          <div>
            <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1">
              Stop Trigger Price (₹)
            </label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={stopPrice}
              onChange={(e) => setStopPrice(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-sm font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>
        )}
      </div>

      {preview && (
        <div className="p-3.5 rounded-xl bg-[var(--secondary-bg)]/80 border border-[var(--border)] space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[var(--muted-text)]">
              {side === 'BUY' ? 'Available Virtual Cash' : 'Owned Shares (Available)'}
            </span>
            <span className="font-mono font-semibold">
              {side === 'BUY'
                ? formatCurrencyValue(preview.availableCash, currency)
                : `${preview.availableToSell} / ${preview.ownedShares} shares`}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-[var(--muted-text)]">Estimated Order Value</span>
            <span className="font-mono">
              {formatCurrencyValue(preview.estimatedOrderValue, currency)}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-[var(--muted-text)]">
              Estimated Charges <span className="text-[10px]">(Simulated)</span>
            </span>
            <span className="font-mono text-amber-400">
              {formatCurrencyValue(preview.estimatedCharges, currency)}
            </span>
          </div>

          <div className="border-t border-[var(--border)] pt-2 flex justify-between font-bold text-sm">
            <span>{side === 'BUY' ? 'Total Estimated Debit' : 'Estimated Net Credit'}</span>
            <span className="font-mono">{formatCurrencyValue(preview.estimatedTotal, currency)}</span>
          </div>
          {side === 'BUY' && (
            <div className="flex justify-between text-[11px]">
              <span className="text-[var(--muted-text)]">Remaining Virtual Balance</span>
              <span className="font-mono font-semibold text-cyan-400">
                {formatCurrencyValue(Math.max(0, preview.availableCash - preview.estimatedTotal), currency)}
              </span>
            </div>
          )}

          {side === 'SELL' && typeof preview.expectedRealizedPnl === 'number' && (
            <div className="flex justify-between text-xs pt-1">
              <span className="text-[var(--muted-text)]">
                Expected Realized P&amp;L (vs avg {formatCurrencyValue(preview.avgBuyPrice, currency)})
              </span>
              <span
                className={`font-mono font-semibold ${
                  preview.expectedRealizedPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                }`}
              >
                {preview.expectedRealizedPnl >= 0 ? '+' : ''}
                {formatCurrencyValue(preview.expectedRealizedPnl, currency)}
              </span>
            </div>
          )}

          <p className="text-[10px] text-[var(--muted-text)] pt-1">{preview.chargesDisclaimer}</p>
        </div>
      )}

      {preview && preview.strictMarketHours && !preview.isMarketOpen && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
          <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>
            NSE/BSE is currently closed ({preview.marketStatusDetail}). Under Strict Market Hours,
            this order will queue as <strong>PENDING</strong> until session opens (or switch to 24×7
            Practice Mode above).
          </span>
        </div>
      )}

      {validationError && (
        <div className="flex items-center gap-2 text-xs text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting || !preview?.hasAccount || Boolean(validationError)}
        className={`w-full h-11 rounded-xl font-bold text-sm text-white transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer ${
          side === 'BUY' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
        }`}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Submitting Simulated Order...
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4" />
            Submit Simulated {side} Order
          </>
        )}
      </button>
    </form>
  );
}
