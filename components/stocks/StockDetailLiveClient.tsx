'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, BellRing, RefreshCw, Sparkles } from 'lucide-react';
import WatchlistButton from '@/components/WatchlistButton';
import StockLogo from '@/components/StockLogo';
import PaperTradeModal from '@/components/paper-trading/PaperTradeModal';
import IndiaInteractiveChart from '@/components/IndiaInteractiveChart';
import { TrackRecentlyViewed } from '@/components/RecentlyViewed';
import type { ChartCandlePoint, UnifiedStockDetails } from '@/lib/market-data/types';
import type { ChartDataResponse } from '@/lib/market-data/chart-service';
import type { MarketSessionStatus } from '@/lib/market-hours';
import {
  formatCurrencyValue,
  formatMarketCapByCurrency,
  formatVolumeCompact,
} from '@/lib/market-data/utils';

interface StockDetailLiveClientProps {
  initialDetails: UnifiedStockDetails;
  initialMarketStatus: MarketSessionStatus;
  initialUpdatedAt: string;
  inWatchlist: boolean;
  isIndia: boolean;
  indiaInitialCandles?: ChartCandlePoint[];
  initialChartData?: ChartDataResponse | null;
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

export default function StockDetailLiveClient({
  initialDetails,
  initialMarketStatus,
  initialUpdatedAt,
  inWatchlist,
  isIndia,
  indiaInitialCandles = [],
  initialChartData = null,
}: StockDetailLiveClientProps) {
  const [details, setDetails] = useState<UnifiedStockDetails>(initialDetails);
  const [marketStatus, setMarketStatus] = useState<MarketSessionStatus>(initialMarketStatus);
  const [updatedAt, setUpdatedAt] = useState<string>(initialUpdatedAt);
  const [priceTick, setPriceTick] = useState<'up' | 'down' | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const prevPriceRef = useRef<number | undefined>(initialDetails.currentPrice);
  const tickTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    setDetails(initialDetails);
    setMarketStatus(initialMarketStatus);
    setUpdatedAt(initialUpdatedAt);
    prevPriceRef.current = initialDetails.currentPrice;
  }, [initialDetails, initialMarketStatus, initialUpdatedAt]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (tickTimeoutRef.current) clearTimeout(tickTimeoutRef.current);
    };
  }, []);

  const fetchLiveQuote = useCallback(
    async (manual = false) => {
      if (manual) setIsRefreshing(true);
      try {
        const res = await fetch(
          `/api/stocks/quote?symbol=${encodeURIComponent(initialDetails.symbol)}&_t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          details?: UnifiedStockDetails;
          marketStatus?: MarketSessionStatus;
          updatedAt?: string;
        };
        if (!mountedRef.current || !json.details) return;

        const nextPrice = json.details.currentPrice;
        const prevPrice = prevPriceRef.current;

        if (
          typeof nextPrice === 'number' &&
          typeof prevPrice === 'number' &&
          nextPrice !== prevPrice
        ) {
          setPriceTick(nextPrice > prevPrice ? 'up' : 'down');
          if (tickTimeoutRef.current) clearTimeout(tickTimeoutRef.current);
          tickTimeoutRef.current = setTimeout(() => {
            if (mountedRef.current) setPriceTick(null);
          }, 950);
        }

        if (typeof nextPrice === 'number') {
          prevPriceRef.current = nextPrice;
        }

        setDetails(json.details);
        if (json.marketStatus) setMarketStatus(json.marketStatus);
        if (json.updatedAt) setUpdatedAt(json.updatedAt);
      } catch {
        // Keep last valid quote on transient network error
      } finally {
        if (manual && mountedRef.current) setIsRefreshing(false);
      }
    },
    [initialDetails.symbol]
  );

  // Automatic real-time polling: 4s when NSE/BSE is open, 20s when closed; paused on hidden tabs
  useEffect(() => {
    const pollMs = marketStatus.isOpen ? 4000 : 20000;

    // Sync fresh quote in background right after page paints (non-blocking navigation)
    const initialSync = setTimeout(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchLiveQuote(false);
      }
    }, 150);

    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchLiveQuote(false);
    }, pollMs);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        fetchLiveQuote(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearTimeout(initialSync);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [fetchLiveQuote, marketStatus.isOpen]);

  const positive = (details.changePercent ?? 0) >= 0;

  const w52Low = details.week52Low;
  const w52High = details.week52High;
  const curr = details.currentPrice;
  const rangePct =
    typeof w52Low === 'number' &&
    typeof w52High === 'number' &&
    typeof curr === 'number' &&
    w52High > w52Low
      ? Math.max(0, Math.min(100, ((curr - w52Low) / (w52High - w52Low)) * 100))
      : null;

  const fmt = useCallback(
    (v?: number) => (typeof v === 'number' ? formatCurrencyValue(v, details.currency) : 'N/A'),
    [details.currency]
  );

  const fundamentals = useMemo(
    () => [
      {
        label: 'Market Cap',
        value: details.marketCap
          ? formatMarketCapByCurrency(details.marketCap, details.currency)
          : 'N/A',
      },
      {
        label: 'P/E Ratio',
        value: typeof details.peRatio === 'number' ? details.peRatio.toFixed(2) : 'N/A',
      },
      {
        label: 'Volume',
        value:
          typeof details.volume === 'number'
            ? formatVolumeCompact(details.volume)
            : typeof details.avgVolume10D === 'number'
              ? `${details.avgVolume10D.toFixed(2)}M`
              : 'N/A',
      },
      {
        label: 'Prev Close',
        value: fmt(details.prevClose),
      },
      ...(isIndia
        ? [
            { label: 'Exchange', value: details.exchange },
            { label: 'Currency', value: 'INR (₹)' },
            { label: '52W High', value: fmt(details.week52High) },
            { label: '52W Low', value: fmt(details.week52Low) },
          ]
        : [
            {
              label: 'Forward P/E',
              value: typeof details.forwardPE === 'number' ? details.forwardPE.toFixed(2) : 'N/A',
            },
            { label: 'EPS (TTM)', value: fmt(details.epsTTM) },
            {
              label: 'ROE (TTM)',
              value: typeof details.roeTTM === 'number' ? `${details.roeTTM.toFixed(2)}%` : 'N/A',
            },
            {
              label: 'Operating Margin',
              value:
                typeof details.operatingMarginTTM === 'number'
                  ? `${details.operatingMarginTTM.toFixed(2)}%`
                  : 'N/A',
            },
            {
              label: 'Beta',
              value: typeof details.beta === 'number' ? details.beta.toFixed(2) : 'N/A',
            },
            {
              label: 'Dividend Yield',
              value:
                typeof details.dividendYield === 'number'
                  ? `${details.dividendYield.toFixed(2)}%`
                  : 'N/A',
            },
            {
              label: '3M Avg Volume',
              value:
                typeof details.avgVolume3M === 'number'
                  ? `${details.avgVolume3M.toFixed(2)}M`
                  : 'N/A',
            },
            {
              label: '52W Return',
              value:
                typeof details.week52Return === 'number'
                  ? `${details.week52Return >= 0 ? '+' : ''}${details.week52Return.toFixed(2)}%`
                  : 'N/A',
            },
          ]),
    ],
    [details, fmt, isIndia]
  );

  const formattedClock = formatIstClock(updatedAt);

  return (
    <div className="space-y-6">
      <TrackRecentlyViewed
        symbol={details.symbol}
        company={details.companyName}
        price={details.currentPrice}
        changePercent={details.changePercent}
      />

      {details.dataNotice && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-400">
          {details.dataNotice}
        </div>
      )}

      {/* Hero Stock Header */}
      <section className="fintech-card p-5 md:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StockLogo ticker={details.ticker} positive={positive} size="sm" />
            <span
              className={`px-2.5 py-1 rounded-md font-mono text-xs font-bold ${
                isIndia
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-indigo-500/15 text-indigo-500 dark:text-indigo-400'
              }`}
            >
              {details.ticker}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs border border-[var(--border)] bg-[var(--secondary-bg)] font-medium">
              {isIndia ? 'IN NSE · INR' : details.exchange}
            </span>
            {details.industry && (
              <span className="px-2.5 py-1 rounded-full text-xs border border-[var(--border)] text-[var(--muted-text)]">
                {details.industry}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                marketStatus.isOpen
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                  : 'bg-[var(--secondary-bg)] text-[var(--muted-text)] border-[var(--border)]'
              }`}
              title={`${marketStatus.market} · ${marketStatus.hoursLabel}`}
            >
              <span className="relative flex h-2 w-2">
                {marketStatus.isOpen && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    marketStatus.isOpen ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
              </span>
              {marketStatus.isOpen
                ? `LIVE · ${details.exchange}`
                : `${details.exchange} ${marketStatus.detail}`}
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-yellow-500 dark:text-yellow-400">
            {details.companyName}
          </h1>

          <div className="flex flex-wrap items-baseline gap-3 pt-1">
            <span
              className={`text-3xl md:text-4xl font-bold font-mono rounded-lg px-1.5 -mx-1.5 transition-colors duration-500 ${
                priceTick === 'up'
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : priceTick === 'down'
                    ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                    : 'text-[var(--foreground)]'
              }`}
            >
              {typeof details.currentPrice === 'number'
                ? formatCurrencyValue(details.currentPrice, details.currency)
                : 'Quote unavailable'}
            </span>
            {typeof details.changePercent === 'number' && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-sm font-semibold font-mono transition-colors ${
                  positive
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-red-500/15 text-red-600 dark:text-red-400'
                }`}
              >
                {positive ? (
                  <ArrowUpRight className="h-4 w-4" />
                ) : (
                  <ArrowDownRight className="h-4 w-4" />
                )}
                {typeof details.change === 'number' &&
                  `${details.change >= 0 ? '+' : ''}${details.change.toFixed(2)} (`}
                {positive ? '+' : ''}
                {details.changePercent.toFixed(2)}%
                {typeof details.change === 'number' && ')'}
              </span>
            )}

            <div className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-text)] ml-1">
              <span>
                {marketStatus.isOpen ? 'Live sync' : 'Last close'}
                {formattedClock ? ` · ${formattedClock} IST` : ''}
              </span>
              <button
                type="button"
                onClick={() => fetchLiveQuote(true)}
                disabled={isRefreshing}
                aria-label="Refresh live price"
                title="Refresh live price"
                className="p-1 rounded-md hover:bg-[var(--secondary-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)] transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Mobile: 4 labeled mini-cards below live price */}
          <div className="lg:hidden grid grid-cols-4 gap-2.5 max-w-md pt-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/70 hover:border-indigo-500/45 hover:bg-[var(--secondary-bg)] py-2.5 px-2 flex flex-col items-center justify-center gap-1.5 transition-all">
              <div className="h-9 w-9 rounded-full border border-[var(--border)] bg-[var(--card)] inline-flex items-center justify-center">
                <WatchlistButton
                  symbol={details.symbol}
                  company={details.companyName}
                  isInWatchlist={inWatchlist}
                  type="icon"
                  iconVariant="bookmark"
                  showTrashIcon
                />
              </div>
              <span className="text-[11px] font-medium text-[var(--muted-text)] leading-none">
                Watchlist
              </span>
            </div>

            <PaperTradeModal
              symbol={details.symbol}
              allowSymbolSearch={false}
              triggerLabel="Trade"
              triggerClassName="w-full rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/70 hover:border-indigo-500/45 hover:bg-[var(--secondary-bg)] py-2.5 px-2 flex flex-col items-center justify-center gap-1.5 text-[var(--foreground)] transition-all cursor-pointer [&_svg]:h-9 [&_svg]:w-9 [&_svg]:p-2 [&_svg]:rounded-full [&_svg]:border [&_svg]:border-[var(--border)] [&_svg]:bg-[var(--card)] [&_span]:text-[11px] [&_span]:font-medium [&_span]:text-[var(--muted-text)] [&_span]:leading-none"
            />

            <Link
              href={`/alerts?symbol=${encodeURIComponent(details.symbol)}`}
              aria-label="Set Alert"
              className="rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/70 hover:border-indigo-500/45 hover:bg-[var(--secondary-bg)] py-2.5 px-2 flex flex-col items-center justify-center gap-1.5 text-[var(--foreground)] transition-all"
            >
              <div className="h-9 w-9 rounded-full border border-[var(--border)] bg-[var(--card)] inline-flex items-center justify-center">
                <BellRing className="h-4 w-4 shrink-0" />
              </div>
              <span className="text-[11px] font-medium text-[var(--muted-text)] leading-none">
                Alert
              </span>
            </Link>

            <Link
              href={`/insights?symbol=${encodeURIComponent(details.symbol)}`}
              aria-label="AI Insights"
              className="rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/70 hover:border-indigo-500/45 hover:bg-[var(--secondary-bg)] py-2.5 px-2 flex flex-col items-center justify-center gap-1.5 transition-all"
            >
              <div className="h-9 w-9 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 inline-flex items-center justify-center">
                <Sparkles className="h-4 w-4 shrink-0" />
              </div>
              <span className="text-[11px] font-medium text-[var(--muted-text)] leading-none">
                AI Insights
              </span>
            </Link>
          </div>
        </div>

        {/* Desktop: 4 circular icon buttons on the right side */}
        <div className="hidden lg:flex flex-nowrap items-center gap-2.5 shrink-0">
          <div className="group relative h-11 w-11 rounded-full border border-[var(--border)] bg-[var(--secondary-bg)] hover:opacity-90 inline-flex items-center justify-center transition-colors">
            <WatchlistButton
              symbol={details.symbol}
              company={details.companyName}
              isInWatchlist={inWatchlist}
              type="icon"
              iconVariant="bookmark"
              showTrashIcon
            />
            <span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 border border-white/10 z-30">
              {inWatchlist ? 'Remove Watchlist' : 'Add to Watchlist'}
            </span>
          </div>
          <div className="group relative">
            <PaperTradeModal
              symbol={details.symbol}
              allowSymbolSearch={false}
              triggerLabel=""
              triggerClassName="h-11 w-11 rounded-full border border-[var(--border)] bg-[var(--secondary-bg)] hover:opacity-90 text-[var(--foreground)] inline-flex items-center justify-center transition-colors cursor-pointer [&_svg]:h-5 [&_svg]:w-5"
            />
            <span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 border border-white/10 z-30">
              Paper Trade
            </span>
          </div>
          <Link
            href={`/alerts?symbol=${encodeURIComponent(details.symbol)}`}
            aria-label="Set Alert"
            className="group relative h-11 w-11 rounded-full border border-[var(--border)] bg-[var(--secondary-bg)] hover:opacity-90 text-[var(--foreground)] inline-flex items-center justify-center transition-colors"
          >
            <BellRing className="h-5 w-5 shrink-0" />
            <span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 border border-white/10 z-30">
              Set Alert (₹)
            </span>
          </Link>
          <Link
            href={`/insights?symbol=${encodeURIComponent(details.symbol)}`}
            aria-label="AI Analysis"
            className="group relative h-11 w-11 rounded-full border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 dark:text-indigo-400 inline-flex items-center justify-center transition-colors"
          >
            <Sparkles className="h-5 w-5 shrink-0" />
            <span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 border border-white/10 z-30">
              AI Analysis
            </span>
          </Link>
        </div>
      </div>

        {/* Session Range + 52W Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-5 border-t border-[var(--border)]">
          <div>
            <p className="text-xs text-[var(--muted-text)]">Day Open</p>
            <p className="text-sm font-semibold font-mono mt-0.5">{fmt(details.open)}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted-text)]">Day High / Low</p>
            <p className="text-sm font-semibold font-mono mt-0.5">
              {typeof details.high === 'number' && typeof details.low === 'number'
                ? `${fmt(details.high)} / ${fmt(details.low)}`
                : 'N/A'}
            </p>
          </div>
          <div className="col-span-2">
            <div className="flex items-center justify-between text-xs text-[var(--muted-text)]">
              <span>52-Week Range</span>
              <span className="font-mono">
                {typeof w52Low === 'number' && typeof w52High === 'number'
                  ? `${fmt(w52Low)} — ${fmt(w52High)}`
                  : 'N/A'}
              </span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-[var(--secondary-bg)] overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-red-500 via-indigo-500 to-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${rangePct ?? 50}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Analytics Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className={isIndia ? 'xl:col-span-3 space-y-6' : 'xl:col-span-2 space-y-6'}>
          <IndiaInteractiveChart
            symbol={details.symbol}
            initialPoints={indiaInitialCandles}
            initialData={initialChartData}
          />

          {/* Fundamental Indicators Grid */}
          <div className="fintech-card p-5 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">
              Fundamental &amp; Trading Indicators
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {fundamentals.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg p-3 bg-[var(--secondary-bg)] border border-[var(--border)]"
                >
                  <p className="text-xs text-[var(--muted-text)]">{metric.label}</p>
                  <p className="text-sm font-bold font-mono text-[var(--foreground)] mt-1">
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
