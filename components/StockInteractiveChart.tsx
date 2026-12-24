'use client';

import { useMemo, useState } from 'react';
import TradingViewWidget from '@/components/TradingViewWidget';

type TimeframeKey = '1D' | '1W' | '1M' | '3M' | '6M' | '1Y' | 'ALL';

const TIMEFRAMES: Array<{ key: TimeframeKey; range: string; interval: string }> = [
  { key: '1D', range: '1D', interval: '5' },
  { key: '1W', range: '5D', interval: '30' },
  { key: '1M', range: '1M', interval: '60' },
  { key: '3M', range: '3M', interval: 'D' },
  { key: '6M', range: '6M', interval: 'D' },
  { key: '1Y', range: '12M', interval: 'D' },
  { key: 'ALL', range: 'ALL', interval: 'W' },
];

export default function StockInteractiveChart({ symbol }: { symbol: string }) {
  const [timeframe, setTimeframe] = useState<TimeframeKey>('3M');
  const [chartStyle, setChartStyle] = useState<'candles' | 'baseline'>('candles');

  const selected = TIMEFRAMES.find((t) => t.key === timeframe) || TIMEFRAMES[3];

  const chartConfig = useMemo(
    () => ({
      allow_symbol_change: false,
      calendar: false,
      details: true,
      hide_side_toolbar: false,
      hide_top_toolbar: false,
      hide_legend: false,
      hide_volume: false,
      hotlist: false,
      interval: selected.interval,
      range: selected.range,
      locale: 'en',
      save_image: true,
      style: chartStyle === 'candles' ? 1 : 10,
      symbol: symbol.toUpperCase(),
      theme: 'dark',
      timezone: 'Etc/UTC',
      backgroundColor: '#151F32',
      gridColor: '#263247',
      watchlist: [],
      withdateranges: true,
      compareSymbols: [],
      studies: [],
      width: '100%',
      height: 560,
    }),
    [symbol, selected.interval, selected.range, chartStyle]
  );

  return (
    <div className="fintech-card p-4 md:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.key}
              type="button"
              onClick={() => setTimeframe(tf.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                timeframe === tf.key
                  ? 'bg-indigo-500 text-white shadow-xs'
                  : 'bg-[var(--secondary-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)] border border-[var(--border)]'
              }`}
            >
              {tf.key}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg p-1 bg-[var(--secondary-bg)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => setChartStyle('candles')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              chartStyle === 'candles'
                ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            Candlestick
          </button>
          <button
            type="button"
            onClick={() => setChartStyle('baseline')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              chartStyle === 'baseline'
                ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            Area / Baseline
          </button>
        </div>
      </div>

      <TradingViewWidget
        scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js"
        config={chartConfig}
        className="custom-chart"
        height={560}
      />
    </div>
  );
}
