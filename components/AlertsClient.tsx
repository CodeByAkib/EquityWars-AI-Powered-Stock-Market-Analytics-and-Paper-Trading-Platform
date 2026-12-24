'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import StockLogo from '@/components/StockLogo';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bell,
  CheckCircle2,
  PauseCircle,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import StockAutocompleteInput from '@/components/StockAutocompleteInput';
import {
  createAlertAction,
  deleteAlertAction,
  toggleAlertStatusAction,
  updateAlertAction,
  type AlertItemDTO,
} from '@/lib/actions/alert.actions';
import { detectMarketMeta, formatCurrencyValue } from '@/lib/market-data/utils';
import type { AlertNotifyFrequency } from '@/database/models/alert.model';
import type { MarketSessionStatus } from '@/lib/market-hours';

interface AlertsClientProps {
  initialAlerts: AlertItemDTO[];
  initialMarketStatus: MarketSessionStatus;
  initialUpdatedAt: string;
  defaultSymbol?: string;
}

function formatIstClock(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function formatIstDateTime(iso: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-IN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).formatToParts(new Date(iso));
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.day}/${map.month}/${map.year}, ${map.hour}:${map.minute}:${map.second} IST`;
  } catch {
    return iso;
  }
}

export default function AlertsClient({
  initialAlerts,
  initialMarketStatus,
  initialUpdatedAt,
  defaultSymbol = '',
}: AlertsClientProps) {
  const router = useRouter();
  const [alerts, setAlerts] = useState<AlertItemDTO[]>(initialAlerts);
  const [marketStatus, setMarketStatus] = useState<MarketSessionStatus>(initialMarketStatus);
  const [updatedAt, setUpdatedAt] = useState<string>(initialUpdatedAt);
  const [priceTicks, setPriceTicks] = useState<Record<string, 'up' | 'down' | null>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [symbol, setSymbol] = useState(defaultSymbol.toUpperCase());
  const [selectedCompany, setSelectedCompany] = useState('');
  const [formLiveQuote, setFormLiveQuote] = useState<{
    symbol: string;
    price?: number;
    changePercent?: number;
    currency: 'INR' | 'USD';
  } | null>(null);
  const [targetPrice, setTargetPrice] = useState('');
  const [notifyFrequency, setNotifyFrequency] = useState<AlertNotifyFrequency>('once');
  const [tab, setTab] = useState<'all' | 'active' | 'triggered' | 'paused'>('all');
  const [isPending, startTransition] = useTransition();

  // Edit dialog state
  const [editingAlert, setEditingAlert] = useState<AlertItemDTO | null>(null);
  const [editTargetPrice, setEditTargetPrice] = useState('');
  const [editAlertType, setEditAlertType] = useState<'upper' | 'lower'>('upper');
  const [editFrequency, setEditFrequency] = useState<AlertNotifyFrequency>('once');
  const [editReactivate, setEditReactivate] = useState(true);

  const prevPricesRef = useRef<Record<string, number>>({});
  const prevTriggeredIdsRef = useRef<Set<string>>(new Set());
  const tickTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const mountedRef = useRef(true);

  useEffect(() => {
    setAlerts(initialAlerts);
    const nextMap: Record<string, number> = {};
    const trigSet = new Set<string>();
    for (const a of initialAlerts) {
      if (typeof a.currentPrice === 'number') nextMap[a.symbol] = a.currentPrice;
      if (a.isTriggered) trigSet.add(a.id);
    }
    prevPricesRef.current = nextMap;
    prevTriggeredIdsRef.current = trigSet;
  }, [initialAlerts]);

  useEffect(() => {
    setMarketStatus(initialMarketStatus);
    setUpdatedAt(initialUpdatedAt);
  }, [initialMarketStatus, initialUpdatedAt]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      Object.values(tickTimersRef.current).forEach(clearTimeout);
    };
  }, []);

  // Fetch live price preview when selecting/typing stock in Create form
  useEffect(() => {
    const clean = symbol.trim().toUpperCase();
    if (!clean || clean.length < 2) {
      setFormLiveQuote(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const meta = detectMarketMeta(clean);
        const res = await fetch(
          `/api/stocks/quote?symbol=${encodeURIComponent(meta.symbol)}&_t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (!cancelled && json?.details) {
          setFormLiveQuote({
            symbol: json.details.symbol,
            price: json.details.currentPrice,
            changePercent: json.details.changePercent,
            currency: json.details.currency || 'INR',
          });
        }
      } catch {
        // ignore form preview error
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [symbol]);

  const fetchLiveAlerts = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const res = await fetch(`/api/alerts/live?_t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as {
        alerts?: AlertItemDTO[];
        marketStatus?: MarketSessionStatus;
        updatedAt?: string;
      };
      if (!mountedRef.current || !Array.isArray(json.alerts)) return;

      for (const next of json.alerts) {
        const wasTriggered = prevTriggeredIdsRef.current.has(next.id);
        if (!wasTriggered && next.isTriggered) {
          toast.success(`Price alert triggered for ${next.symbol}!`, {
            description: 'Notification email sent to your registered address.',
          });
        }
        if (next.isTriggered) prevTriggeredIdsRef.current.add(next.id);
        else prevTriggeredIdsRef.current.delete(next.id);

        const prevPrice = prevPricesRef.current[next.symbol];
        if (
          typeof next.currentPrice === 'number' &&
          typeof prevPrice === 'number' &&
          next.currentPrice !== prevPrice
        ) {
          const dir = next.currentPrice > prevPrice ? 'up' : 'down';
          setPriceTicks((prev) => ({ ...prev, [next.symbol]: dir }));
          if (tickTimersRef.current[next.symbol]) clearTimeout(tickTimersRef.current[next.symbol]);
          tickTimersRef.current[next.symbol] = setTimeout(() => {
            if (mountedRef.current) {
              setPriceTicks((prev) => ({ ...prev, [next.symbol]: null }));
            }
          }, 950);
        }
        if (typeof next.currentPrice === 'number') {
          prevPricesRef.current[next.symbol] = next.currentPrice;
        }
      }

      setAlerts(json.alerts);
      if (json.marketStatus) setMarketStatus(json.marketStatus);
      if (json.updatedAt) setUpdatedAt(json.updatedAt);
    } catch {
      // Keep last known alerts state
    } finally {
      if (manual && mountedRef.current) setIsRefreshing(false);
    }
  }, []);

  // Poll live prices on /alerts automatically
  useEffect(() => {
    if (alerts.length === 0) return;
    const pollMs = marketStatus.isOpen ? 5000 : 20000;

    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchLiveAlerts(false);
    }, pollMs);

    const onVisibility = () => {
      if (!document.hidden) fetchLiveAlerts(false);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [alerts.length, fetchLiveAlerts, marketStatus.isOpen]);

  const detected = useMemo(() => detectMarketMeta(symbol || 'RELIANCE.NS'), [symbol]);
  const isIndiaInput = symbol.trim() ? detected.market === 'IN' : true;
  const currencyGlyph = isIndiaInput ? '₹' : '$';

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (tab === 'active') return a.isActive && !a.isTriggered;
      if (tab === 'triggered') return a.isTriggered;
      if (tab === 'paused') return !a.isActive;
      return true;
    });
  }, [alerts, tab]);

  const counts = useMemo(() => {
    return {
      all: alerts.length,
      active: alerts.filter((a) => a.isActive && !a.isTriggered).length,
      triggered: alerts.filter((a) => a.isTriggered).length,
      paused: alerts.filter((a) => !a.isActive).length,
    };
  }, [alerts]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createAlertAction({
        symbol,
        company: selectedCompany || undefined,
        threshold: Number(targetPrice),
        notifyFrequency,
      });
      if (!res.success) {
        toast.error('Could not create alert', { description: res.error });
        return;
      }
      setSymbol('');
      setSelectedCompany('');
      setFormLiveQuote(null);
      setTargetPrice('');
      setNotifyFrequency('once');
      await fetchLiveAlerts(false);
      window.dispatchEvent(new Event('equitywar:alerts-updated'));
      router.refresh();
    });
  };

  const openEditModal = (alert: AlertItemDTO) => {
    setEditingAlert(alert);
    setEditTargetPrice(String(alert.threshold));
    setEditAlertType(alert.alertType === 'lower' ? 'lower' : 'upper');
    setEditFrequency(alert.notifyFrequency === 'everytime' ? 'everytime' : 'once');
    setEditReactivate(!alert.isActive || alert.isTriggered);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAlert) return;
    startTransition(async () => {
      const res = await updateAlertAction({
        id: editingAlert.id,
        threshold: Number(editTargetPrice),
        alertType: editAlertType,
        notifyFrequency: editFrequency,
        reactivate: editReactivate,
      });
      if (!res.success) {
        toast.error('Update failed', { description: res.error });
        return;
      }
      toast.success('Price alert updated');
      setEditingAlert(null);
      await fetchLiveAlerts(false);
      router.refresh();
    });
  };

  const handleToggle = (alert: AlertItemDTO) => {
    startTransition(async () => {
      const res = await toggleAlertStatusAction(alert.id, !alert.isActive);
      if (!res.success) {
        toast.error('Update failed', { description: res.error });
        return;
      }
      toast.success(!alert.isActive ? 'Alert enabled' : 'Alert paused');
      await fetchLiveAlerts(false);
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteAlertAction(id);
      if (!res.success) {
        toast.error('Delete failed', { description: res.error });
        return;
      }
      toast.success('Alert deleted');
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      router.refresh();
    });
  };

  const formattedClock = formatIstClock(updatedAt);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Create Price Alert Form (Stock + Target Price + Notify Me) */}
      <form onSubmit={handleCreate} className="fintech-card p-5 space-y-4 h-fit">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-semibold">Create Price Alert</h2>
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
          {formLiveQuote && typeof formLiveQuote.price === 'number' && (
            <div className="flex items-center justify-between rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] px-3 py-1.5 text-xs">
              <span className="text-[var(--muted-text)]">
                Live Price ({formLiveQuote.symbol}):
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-[var(--foreground)]">
                  {formatCurrencyValue(formLiveQuote.price, formLiveQuote.currency)}
                </span>
                {typeof formLiveQuote.changePercent === 'number' && (
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      formLiveQuote.changePercent >= 0 ? 'text-emerald-500' : 'text-red-500'
                    }`}
                  >
                    {formLiveQuote.changePercent >= 0 ? '+' : ''}
                    {formLiveQuote.changePercent.toFixed(2)}%
                  </span>
                )}
              </div>
            </div>
          )}
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-hide pt-1">
            {['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'SBIN.NS'].map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setSymbol(ex);
                  setSelectedCompany('');
                }}
                className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)] hover:text-[var(--foreground)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--muted-text)]">
            Target Price ({currencyGlyph})
          </label>
          <input
            type="number"
            step="any"
            min="0.01"
            required
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder={isIndiaInput ? 'e.g. 1350.00' : 'e.g. 250.00'}
            className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm font-mono focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--muted-text)]">Notify Me</label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: 'once', label: 'Once', desc: 'Alert triggers once' },
                { value: 'everytime', label: 'Every time', desc: 'Alert repeats on hit' },
              ] as const
            ).map((opt) => {
              const selected = notifyFrequency === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setNotifyFrequency(opt.value)}
                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-indigo-500 bg-indigo-500/15 text-[var(--foreground)]'
                      : 'border-[var(--border)] bg-[var(--secondary-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[10px] opacity-75 mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <Button type="submit" disabled={isPending} className="primary-btn w-full">
          {isPending ? 'Saving...' : 'Create Alert'}
        </Button>
      </form>

      {/* Alerts List & History */}
      <div className="xl:col-span-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'active', label: 'Active' },
                { key: 'triggered', label: 'Triggered' },
                { key: 'paused', label: 'History / Paused' },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
                  tab === t.key
                    ? 'bg-indigo-500 text-white'
                    : 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
                }`}
              >
                <span>{t.label}</span>
                <span className="font-mono opacity-80">{counts[t.key]}</span>
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="watchlist-empty-container">
            <Bell className="h-10 w-10 text-indigo-400 mb-3" />
            <p className="empty-title">No alerts in this view</p>
            <p className="empty-description">
              Search an NSE/BSE stock, set your target price, and choose Once or Every time.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((alert) => {
              const isIndia = alert.market === 'IN';
              const tickDir = priceTicks[alert.symbol];
              const positiveChange = (alert.changePercent ?? 0) >= 0;
              const gapPct =
                typeof alert.currentPrice === 'number' && alert.currentPrice > 0
                  ? ((alert.threshold - alert.currentPrice) / alert.currentPrice) * 100
                  : null;

              const statusBadge = alert.isTriggered ? (
                <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-emerald-500/15 text-emerald-500 whitespace-nowrap shrink-0">
                  <CheckCircle2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  Triggered
                </span>
              ) : alert.isActive ? (
                <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-indigo-500/15 text-indigo-400 whitespace-nowrap shrink-0">
                  <Bell className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-slate-500/15 text-[var(--muted-text)] whitespace-nowrap shrink-0">
                  <PauseCircle className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  Paused
                </span>
              );

              return (
                <div
                  key={alert.id}
                  className="fintech-card p-4 space-y-2"
                >
                  <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0">
                    <div className="shrink-0">
                      <StockLogo ticker={alert.symbol} positive={positiveChange} size="sm" />
                    </div>
                    <Link
                      href={`/stocks/${alert.symbol}`}
                      className="font-mono font-bold text-sm sm:text-base text-indigo-500 dark:text-indigo-400 hover:underline truncate min-w-0"
                    >
                      {alert.symbol}
                    </Link>
                    <span
                      className={`text-[10px] px-1.5 sm:px-2 py-0.5 rounded-full font-semibold whitespace-nowrap shrink-0 ${
                        isIndia
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-indigo-500/15 text-indigo-400'
                      }`}
                    >
                      {`🇮🇳 ${alert.exchange}`}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 sm:px-2 py-0.5 rounded-full bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)] font-medium whitespace-nowrap shrink-0">
                      <Repeat className="h-3 w-3" />
                      {alert.notifyFrequency === 'everytime' ? 'Every time' : 'Once'}
                    </span>
                    {statusBadge}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-[var(--muted-text)] flex flex-wrap items-center gap-x-1.5 gap-y-1">
                        <span>{alert.company}</span>
                        <span>·</span>
                        <span>
                          Target ({alert.alertType === 'lower' ? '≤' : '≥'}):{' '}
                          <span className="font-mono font-semibold text-[var(--foreground)]">
                            {formatCurrencyValue(alert.threshold, alert.currency)}
                          </span>
                        </span>
                      </p>
                      {typeof alert.currentPrice === 'number' && (
                        <p className="text-xs text-[var(--muted-text)] flex flex-wrap items-center gap-1">
                          <span>Live:</span>
                          <span
                            className={`font-mono font-semibold rounded px-1 -mx-0.5 transition-colors duration-500 ${
                              tickDir === 'up'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : tickDir === 'down'
                                  ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                  : 'text-[var(--foreground)]'
                            }`}
                          >
                            {formatCurrencyValue(alert.currentPrice, alert.currency)}
                          </span>
                          {typeof alert.changePercent === 'number' && (
                            <span
                              className={`font-mono text-[11px] font-semibold ${
                                positiveChange ? 'text-emerald-500' : 'text-red-500'
                              }`}
                            >
                              ({positiveChange ? '+' : ''}
                              {alert.changePercent.toFixed(2)}%)
                            </span>
                          )}
                          {gapPct !== null && !alert.isTriggered && (
                            <span className="text-[11px] text-[var(--muted-text)] font-mono">
                              · {Math.abs(gapPct).toFixed(2)}% away
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => openEditModal(alert)}
                        aria-label="Edit alert"
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--secondary-bg)] hover:border-indigo-500/50 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDelete(alert.id)}
                        aria-label="Delete alert"
                        className="p-1.5 sm:p-2 rounded-lg border border-[var(--border)] hover:border-red-500/50 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {alert.triggeredAt && (
                    <p className="text-[11px] text-emerald-500">
                      Triggered on {formatIstDateTime(alert.triggeredAt)}
                      {typeof alert.lastTriggeredPrice === 'number' &&
                        ` at ${formatCurrencyValue(alert.lastTriggeredPrice, alert.currency)}`}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Price Alert Dialog */}
      <Dialog open={Boolean(editingAlert)} onOpenChange={(open) => !open && setEditingAlert(null)}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] p-5 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Pencil className="h-4 w-4 text-indigo-500" />
              <span>Edit Price Alert</span>
              {editingAlert && (
                <span className="px-2 py-0.5 rounded font-mono text-xs bg-indigo-500/15 text-indigo-500 dark:text-indigo-400">
                  {editingAlert.symbol}
                </span>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-text)]">
              {(() => {
                if (!editingAlert) return 'Update target price and notification rule.';
                const liveMatch = alerts.find((a) => a.id === editingAlert.id) ?? editingAlert;
                return `${liveMatch.company}${
                  typeof liveMatch.currentPrice === 'number'
                    ? ` · Live: ${formatCurrencyValue(liveMatch.currentPrice, liveMatch.currency)}`
                    : ''
                }`;
              })()}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--muted-text)]">Condition</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: 'upper', label: 'Above or At (≥)', desc: 'Price rises to target' },
                    { value: 'lower', label: 'Below or At (≤)', desc: 'Price drops to target' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setEditAlertType(opt.value)}
                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                      editAlertType === opt.value
                        ? 'border-indigo-500 bg-indigo-500/15 text-[var(--foreground)]'
                        : 'border-[var(--border)] bg-[var(--secondary-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--muted-text)]">
                Target Price ({editingAlert?.currency === 'USD' ? '$' : '₹'})
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={editTargetPrice}
                onChange={(e) => setEditTargetPrice(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--muted-text)]">Notify Me</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: 'once', label: 'Once', desc: 'Alert triggers once' },
                    { value: 'everytime', label: 'Every time', desc: 'Alert repeats on hit' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setEditFrequency(opt.value)}
                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                      editFrequency === opt.value
                        ? 'border-indigo-500 bg-indigo-500/15 text-[var(--foreground)]'
                        : 'border-[var(--border)] bg-[var(--secondary-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {editingAlert && (!editingAlert.isActive || editingAlert.isTriggered) && (
              <label className="flex items-center gap-2 text-xs text-[var(--foreground)] cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={editReactivate}
                  onChange={(e) => setEditReactivate(e.target.checked)}
                  className="rounded border-[var(--border)] accent-indigo-500 h-4 w-4"
                />
                <span>Re-enable alert &amp; clear previous trigger status</span>
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingAlert(null)}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} className="primary-btn">
                {isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
