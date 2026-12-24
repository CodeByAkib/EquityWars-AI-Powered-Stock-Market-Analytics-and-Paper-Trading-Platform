'use client';

import { useEffect, useId, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ExternalLink, Loader2 } from 'lucide-react';
import { getStockChartCandlesAction } from '@/lib/actions/finnhub.actions';
import type { ChartCandlePoint, UnifiedStockItem } from '@/lib/market-data/types';
import { formatCurrencyValue } from '@/lib/market-data/utils';

type TrendTimeframe = '1D' | '1W' | '1M' | '3M' | '1Y' | 'ALL';
const TREND_TIMEFRAMES: TrendTimeframe[] = ['1D', '1W', '1M', '3M', '1Y', 'ALL'];

const TREND_CATEGORIES: Array<{
  id: string;
  label: string;
  sectors: string[];
}> = [
  { id: 'financials', label: 'Financial', sectors: ['Banking', 'Financial Services'] },
  { id: 'tech', label: 'Technology', sectors: ['Information Technology', 'Telecom'] },
  { id: 'energy', label: 'Energy', sectors: ['Energy', 'Infrastructure', 'Metals'] },
  { id: 'consumer', label: 'Consumer', sectors: ['Automobile', 'FMCG', 'Pharmaceuticals'] },
];

const AVATAR_TONES = [
  'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30',
  'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30',
  'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/30',
];

function getAvatarTone(ticker: string): string {
  let hash = 0;
  for (let i = 0; i < ticker.length; i++) {
    hash = (hash * 31 + ticker.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export default function IndiaMarketTrends({
  stocks,
  initialSymbol,
  initialCandles,
}: {
  stocks: UnifiedStockItem[];
  initialSymbol: string;
  initialCandles: ChartCandlePoint[];
}) {
  const gradId = useId();
  const [activeCatId, setActiveCatId] = useState<string>('financials');
  const [timeframe, setTimeframe] = useState<TrendTimeframe>('1Y');
  const [selectedSymbol, setSelectedSymbol] = useState<string>(initialSymbol);
  const [candles, setCandles] = useState<ChartCandlePoint[]>(initialCandles);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  const cacheRef = useRef<Map<string, ChartCandlePoint[]>>(new Map());

  // Seed initial SSR candles in cache once
  useEffect(() => {
    if (initialSymbol && initialCandles.length > 0) {
      cacheRef.current.set(`${initialSymbol}:1Y`, initialCandles);
    }
  }, [initialSymbol, initialCandles]);

  const nseStocks = useMemo(() => {
    const nse = stocks.filter((s) => s.exchange === 'NSE');
    return nse.length > 0 ? nse : stocks;
  }, [stocks]);

  const categoryStocks = useMemo(() => {
    const cat = TREND_CATEGORIES.find((c) => c.id === activeCatId) || TREND_CATEGORIES[0];
    const matching = nseStocks
      .filter((s) => cat.sectors.includes(s.sector))
      .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0))
      .slice(0, 8);
    return matching.length > 0 ? matching : nseStocks.slice(0, 8);
  }, [nseStocks, activeCatId]);

  const activeStock = useMemo(
    () =>
      nseStocks.find((s) => s.symbol === selectedSymbol) ||
      categoryStocks[0] ||
      nseStocks[0] ||
      null,
    [nseStocks, categoryStocks, selectedSymbol]
  );

  const loadCandles = (symbol: string, tf: TrendTimeframe) => {
    const key = `${symbol}:${tf}`;
    const cached = cacheRef.current.get(key);
    if (cached) {
      setCandles(cached);
      setHoverIdx(null);
      return;
    }

    startTransition(async () => {
      try {
        const fetched = await getStockChartCandlesAction(symbol, tf);
        cacheRef.current.set(key, fetched);
        setCandles(fetched);
        setHoverIdx(null);
      } catch {
        setCandles([]);
      }
    });
  };

  const handleCategoryChange = (catId: string) => {
    setActiveCatId(catId);
    const cat = TREND_CATEGORIES.find((c) => c.id === catId);
    const nextList = nseStocks
      .filter((s) => (cat ? cat.sectors.includes(s.sector) : true))
      .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0));
    const nextStock = nextList[0];
    if (nextStock) {
      setSelectedSymbol(nextStock.symbol);
      loadCandles(nextStock.symbol, timeframe);
    }
  };

  const handleSelectStock = (symbol: string) => {
    setSelectedSymbol(symbol);
    loadCandles(symbol, timeframe);
  };

  const handleTimeframeChange = (tf: TrendTimeframe) => {
    setTimeframe(tf);
    if (activeStock) {
      loadCandles(activeStock.symbol, tf);
    }
  };

  // Fallback to sparkline points if remote candles momentarily empty
  const chartSeries = useMemo(() => {
    if (candles.length >= 2) {
      return candles.map((c) => ({ label: c.label, price: c.close }));
    }
    const spark = activeStock?.sparkline ?? [];
    if (spark.length >= 2) {
      return spark.map((price, idx) => ({ label: `Pt ${idx + 1}`, price }));
    }
    if (activeStock) {
      return [
        { label: 'Prev', price: activeStock.prevClose ?? activeStock.price },
        { label: 'Now', price: activeStock.price },
      ];
    }
    return [];
  }, [candles, activeStock]);

  const firstPrice = chartSeries[0]?.price ?? 0;
  const lastPrice = chartSeries[chartSeries.length - 1]?.price ?? 0;
  const periodChangePct =
    firstPrice > 0 ? ((lastPrice - firstPrice) / firstPrice) * 100 : activeStock?.changePercent ?? 0;
  const chartPositive = lastPrice >= firstPrice;
  const strokeHex = chartPositive ? '#10B981' : '#EF4444';

  const svgW = 360;
  const svgH = 280;
  const padX = 6;
  const padTop = 16;
  const padBot = 16;

  const prices = chartSeries.map((p) => p.price);
  const minP = prices.length ? Math.min(...prices) : 0;
  const maxP = prices.length ? Math.max(...prices) : 1;
  const rangeP = maxP - minP || 1;

  const getX = (i: number) =>
    chartSeries.length > 1
      ? padX + (i / (chartSeries.length - 1)) * (svgW - padX * 2)
      : svgW / 2;
  const getY = (val: number) =>
    padTop + (1 - (val - minP) / rangeP) * (svgH - padTop - padBot);

  const linePath =
    chartSeries.length > 1
      ? `M ${chartSeries.map((p, i) => `${getX(i).toFixed(1)},${getY(p.price).toFixed(1)}`).join(' L ')}`
      : '';
  const areaPath =
    chartSeries.length > 1
      ? `${linePath} L ${getX(chartSeries.length - 1).toFixed(1)},${svgH} L ${getX(0).toFixed(1)},${svgH} Z`
      : '';

  const activePoint =
    hoverIdx !== null && chartSeries[hoverIdx]
      ? chartSeries[hoverIdx]
      : chartSeries[chartSeries.length - 1] ?? null;

  return (
    <div className="fintech-card p-4 sm:p-5 flex flex-col gap-3.5">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight truncate">
              Market Trends
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/12 text-emerald-500 border border-emerald-500/25 shrink-0">
              NSE
            </span>
          </div>
          {activeStock && (
            <Link
              href={`/stocks/${activeStock.symbol}`}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-indigo-500 dark:text-indigo-400 hover:underline shrink-0"
            >
              <span>Details</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide border-b border-[var(--border)]">
          {TREND_CATEGORIES.map((cat) => {
            const active = activeCatId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.id)}
                className={`shrink-0 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-t-lg border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-500 text-[var(--foreground)] bg-[var(--secondary-bg)]/80'
                    : 'border-transparent text-[var(--muted-text)] hover:text-[var(--foreground)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Active Stock Quick Price Header + Chart */}
        {activeStock && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="font-mono font-bold text-sm text-[var(--foreground)]">
                  {activeStock.ticker}
                </span>
                <span className="text-[var(--muted-text)] ml-1.5 truncate">
                  {activePoint ? activePoint.label : activeStock.name}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                <span className="font-bold text-sm text-[var(--foreground)]">
                  {formatCurrencyValue(activePoint ? activePoint.price : activeStock.price, 'INR')}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold ${
                    chartPositive
                      ? 'bg-emerald-500/12 text-emerald-500'
                      : 'bg-red-500/12 text-red-500'
                  }`}
                >
                  {chartPositive ? '+' : ''}
                  {periodChangePct.toFixed(2)}%
                </span>
              </div>
            </div>

            {/* Interactive SVG Area Chart */}
            <div className="relative rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/55 p-1.5 overflow-hidden">
              {isPending && (
                <div className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--card)]/90 border border-[var(--border)] text-[10px] text-[var(--muted-text)]">
                  <Loader2 className="h-3 w-3 animate-spin text-indigo-400" />
                  Loading
                </div>
              )}

              {chartSeries.length > 1 ? (
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  preserveAspectRatio="none"
                  className="w-full h-[250px] sm:h-[280px] overflow-visible select-none"
                  onMouseLeave={() => setHoverIdx(null)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    const idx = Math.round(relX * (chartSeries.length - 1));
                    setHoverIdx(idx);
                  }}
                >
                  <defs>
                    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={strokeHex} stopOpacity="0.28" />
                      <stop offset="100%" stopColor={strokeHex} stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {[0.25, 0.5, 0.75].map((pct) => (
                    <line
                      key={pct}
                      x1={0}
                      x2={svgW}
                      y1={svgH * pct}
                      y2={svgH * pct}
                      stroke="currentColor"
                      strokeOpacity="0.06"
                      strokeDasharray="4 4"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  {/* Period Baseline Reference Line */}
                  <line
                    x1={0}
                    x2={svgW}
                    y1={getY(chartSeries[0].price)}
                    y2={getY(chartSeries[0].price)}
                    stroke="currentColor"
                    strokeOpacity="0.18"
                    strokeDasharray="2 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path d={areaPath} fill={`url(#${gradId})`} />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={strokeHex}
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />

                  {/* Latest Price Live Dot */}
                  <circle
                    cx={getX(chartSeries.length - 1)}
                    cy={getY(chartSeries[chartSeries.length - 1].price)}
                    r="3.5"
                    fill={strokeHex}
                    stroke="var(--card)"
                    strokeWidth="1.5"
                  />

                  {hoverIdx !== null && chartSeries[hoverIdx] && (
                    <g>
                      <line
                        x1={getX(hoverIdx)}
                        x2={getX(hoverIdx)}
                        y1={0}
                        y2={svgH}
                        stroke="currentColor"
                        strokeOpacity="0.25"
                        strokeDasharray="3 3"
                        vectorEffect="non-scaling-stroke"
                      />
                      <line
                        x1={0}
                        x2={svgW}
                        y1={getY(chartSeries[hoverIdx].price)}
                        y2={getY(chartSeries[hoverIdx].price)}
                        stroke="currentColor"
                        strokeOpacity="0.16"
                        strokeDasharray="3 3"
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle
                        cx={getX(hoverIdx)}
                        cy={getY(chartSeries[hoverIdx].price)}
                        r="4.5"
                        fill={strokeHex}
                        stroke="var(--card)"
                        strokeWidth="2"
                      />
                    </g>
                  )}
                </svg>
              ) : (
                <div className="h-[250px] sm:h-[280px] flex items-center justify-center text-xs text-[var(--muted-text)]">
                  Chart unavailable
                </div>
              )}
            </div>

            {/* Timeframe Selector */}
            <div className="grid grid-cols-6 gap-1">
              {TREND_TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => handleTimeframeChange(tf)}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    timeframe === tf
                      ? 'bg-[var(--secondary-bg)] text-[var(--foreground)] border border-[var(--border)] shadow-2xs'
                      : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Stock List */}
      <div className="divide-y divide-[var(--border)] border-t border-[var(--border)] pt-1">
        {categoryStocks.map((stock) => {
          const isSelected = activeStock?.symbol === stock.symbol;
          const pos = stock.changePercent >= 0;
          return (
            <div
              key={stock.symbol}
              onClick={() => handleSelectStock(stock.symbol)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectStock(stock.symbol);
                }
              }}
              className={`py-2 px-2.5 -mx-1 my-0.5 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition-all ${
                isSelected
                  ? 'bg-[var(--secondary-bg)] ring-1 ring-indigo-500/45 shadow-2xs'
                  : 'hover:bg-[var(--secondary-bg)]/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`h-7 w-7 rounded-full border text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${getAvatarTone(
                    stock.ticker
                  )}`}
                >
                  {stock.ticker.slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-xs text-[var(--foreground)]">
                      {stock.ticker}
                    </span>
                    <Link
                      href={`/stocks/${stock.symbol}`}
                      onClick={(e) => e.stopPropagation()}
                      title={`Open ${stock.ticker} details`}
                      className="text-[var(--muted-text)] hover:text-indigo-400 transition-colors"
                    >
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                  <p className="text-[11px] text-[var(--muted-text)] truncate">{stock.name}</p>
                </div>
              </div>

              <div className="text-right font-mono tabular-nums shrink-0">
                <p className="text-xs font-semibold text-[var(--foreground)]">
                  {formatCurrencyValue(stock.price, 'INR')}
                </p>
                <p className={`text-[10.5px] font-semibold ${pos ? 'text-emerald-500' : 'text-red-500'}`}>
                  {pos ? '+' : ''}
                  {stock.change.toFixed(2)} ({pos ? '+' : ''}
                  {stock.changePercent.toFixed(2)}%)
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

