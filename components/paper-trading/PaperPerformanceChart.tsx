'use client';

import { useMemo, useState } from 'react';
import type { PortfolioSnapshotDTO } from '@/lib/paper-trading/service';
import { formatCurrencyValue } from '@/lib/market-data/utils';

type Timeframe = '1D' | '1W' | '1M' | '3M' | '6M' | '1Y' | 'ALL';
type CurveMode = 'equity' | 'pnl';
const TIMEFRAMES: Timeframe[] = ['1D', '1W', '1M', '3M', '6M', '1Y', 'ALL'];

function formatAxisTime(iso: string, spanMs: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (spanMs <= 36 * 3_600_000) {
    return d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

function formatTooltipTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatCompactInr(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)}L`;
  return `${sign}₹${abs.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export default function PaperPerformanceChart({
  snapshots,
  initialCapital = 50_000,
}: {
  snapshots: PortfolioSnapshotDTO[];
  initialCapital?: number;
}) {
  const [timeframe, setTimeframe] = useState<Timeframe>('ALL');
  const [mode, setMode] = useState<CurveMode>('equity');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const byMarket = snapshots.filter((s) => s.market === 'IN');
    if (timeframe === 'ALL' || byMarket.length <= 1) return byMarket;

    const now = Date.now();
    const daysMap: Record<Exclude<Timeframe, 'ALL'>, number> = {
      '1D': 1,
      '1W': 7,
      '1M': 30,
      '3M': 90,
      '6M': 180,
      '1Y': 365,
    };
    const cutoff = now - daysMap[timeframe] * 86_400_000;
    const sub = byMarket.filter((s) => new Date(s.timestamp).getTime() >= cutoff);
    return sub.length > 0 ? sub : byMarket.slice(-1);
  }, [snapshots, timeframe]);

  const activePoint =
    hoverIdx !== null && filtered[hoverIdx]
      ? filtered[hoverIdx]
      : filtered.length > 0
        ? filtered[filtered.length - 1]
        : null;

  const latest = filtered[filtered.length - 1];
  const first = filtered[0];
  const periodDelta =
    latest && first ? latest.totalValue - first.totalValue : latest ? latest.totalPnl : 0;
  const activeDeltaFromBase = activePoint
    ? mode === 'equity'
      ? activePoint.totalValue - initialCapital
      : activePoint.totalPnl
    : 0;
  const isPositive = activeDeltaFromBase >= 0;
  const strokeColor = isPositive ? '#10B981' : '#EF4444';

  const svgW = 1040;
  const padLeft = 16;
  const padRight = 76;
  const padTop = 24;
  const plotH = 330;
  const axisH = 30;
  const totalH = plotH + axisH;
  const plotW = svgW - padLeft - padRight;

  const chartSeries = useMemo(() => {
    if (filtered.length === 0) return [];
    return filtered.map((d) => ({
      ...d,
      val: mode === 'equity' ? d.totalValue : d.totalPnl,
    }));
  }, [filtered, mode]);

  const baselineVal = mode === 'equity' ? initialCapital : 0;
  const values = chartSeries.map((d) => d.val);
  const rawMin = values.length ? Math.min(...values, baselineVal) : baselineVal;
  const rawMax = values.length ? Math.max(...values, baselineVal) : baselineVal;
  const rawSpan = rawMax - rawMin;
  const minVisualSpan = mode === 'equity' ? Math.max(initialCapital * 0.004, 100) : 100;
  const effectiveSpan = Math.max(rawSpan * 1.35, minVisualSpan);
  const midVal = (rawMax + rawMin) / 2;
  const yMin = rawSpan > minVisualSpan * 0.7 ? rawMin - effectiveSpan * 0.14 : midVal - effectiveSpan / 2;
  const yMax = rawSpan > minVisualSpan * 0.7 ? rawMax + effectiveSpan * 0.14 : midVal + effectiveSpan / 2;
  const yRange = yMax - yMin || 1;

  const getX = (i: number) =>
    chartSeries.length > 1 ? padLeft + (i / (chartSeries.length - 1)) * plotW : padLeft + plotW / 2;
  const getY = (val: number) =>
    padTop + (1 - (val - yMin) / yRange) * (plotH - padTop - 8);

  const lineCoords = chartSeries.map((d, i) => `${getX(i).toFixed(1)},${getY(d.val).toFixed(1)}`);
  const linePath =
    chartSeries.length > 1
      ? `M ${lineCoords.join(' L ')}`
      : chartSeries.length === 1
        ? `M ${padLeft},${getY(chartSeries[0].val).toFixed(1)} L ${(padLeft + plotW).toFixed(1)},${getY(chartSeries[0].val).toFixed(1)}`
        : '';

  const areaPath =
    chartSeries.length > 1
      ? `${linePath} L ${getX(chartSeries.length - 1).toFixed(1)},${plotH} L ${getX(0).toFixed(1)},${plotH} Z`
      : chartSeries.length === 1
        ? `${linePath} L ${(padLeft + plotW).toFixed(1)},${plotH} L ${padLeft},${plotH} Z`
        : '';

  const baselineY = getY(baselineVal);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const value = yMin + t * yRange;
    return { value, y: getY(value) };
  });

  const spanMs =
    filtered.length >= 2
      ? Math.max(
          0,
          new Date(filtered[filtered.length - 1].timestamp).getTime() -
            new Date(filtered[0].timestamp).getTime()
        )
      : 0;

  const xTickIndices = useMemo(() => {
    if (chartSeries.length <= 1) return chartSeries.length === 1 ? [0] : [];
    const count = Math.min(5, chartSeries.length);
    const idxs: number[] = [];
    for (let i = 0; i < count; i++) {
      idxs.push(Math.round((i / (count - 1)) * (chartSeries.length - 1)));
    }
    return Array.from(new Set(idxs));
  }, [chartSeries.length]);

  const activeIdx =
    hoverIdx !== null && chartSeries[hoverIdx]
      ? hoverIdx
      : chartSeries.length > 0
        ? chartSeries.length - 1
        : null;

  const handlePointer = (clientX: number, rect: DOMRect) => {
    if (chartSeries.length <= 1) return;
    const relX = ((clientX - rect.left) / rect.width) * svgW;
    const clampedPlotX = Math.max(padLeft, Math.min(padLeft + plotW, relX));
    const ratio = (clampedPlotX - padLeft) / plotW;
    const idx = Math.round(ratio * (chartSeries.length - 1));
    setHoverIdx(Math.max(0, Math.min(chartSeries.length - 1, idx)));
  };

  return (
    <div className="fintech-card p-5 sm:p-6 space-y-4 rounded-2xl border border-white/10 bg-gradient-to-b from-[var(--card)] to-[var(--secondary-bg)]/40 shadow-lg">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight font-sans">
              {mode === 'equity' ? 'Portfolio Equity Curve' : 'Net Profit / Loss Curve'}
            </h3>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          </div>
          <p className="text-base text-[var(--muted-text)] mt-1.5 font-sans">
            {latest ? (
              <>
                Live Portfolio:{' '}
                <strong className="text-[var(--foreground)] font-mono tabular-nums text-lg font-bold">
                  {formatCurrencyValue(latest.totalValue, 'INR')}
                </strong>{' '}
                · Overall P&amp;L:{' '}
                <span
                  className={`font-mono tabular-nums font-bold text-lg ${
                    latest.totalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {latest.totalPnl >= 0 ? '+' : ''}
                  {formatCurrencyValue(latest.totalPnl, 'INR')}
                </span>
                {' · '}
                Period:{' '}
                <span
                  className={`font-mono tabular-nums font-bold text-lg ${
                    periodDelta >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {periodDelta >= 0 ? '+' : ''}
                  {formatCurrencyValue(periodDelta, 'INR')}
                </span>
              </>
            ) : (
              'Snapshots track every executed trade and live market valuation.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => setMode('equity')}
              className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                mode === 'equity'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                  : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
              }`}
            >
              Equity (₹)
            </button>
            <button
              type="button"
              onClick={() => setMode('pnl')}
              className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                mode === 'pnl'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                  : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
              }`}
            >
              Net P&amp;L
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] text-xs sm:text-sm">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => {
                  setTimeframe(tf);
                  setHoverIdx(null);
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  timeframe === tf
                    ? 'bg-indigo-600 text-white'
                    : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live / Crosshair Readout Strip */}
      {activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-2 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-[11px] sm:text-xs font-mono">
          <span className="text-[var(--muted-text)]">
            {hoverIdx !== null ? 'Snapshot: ' : 'Latest: '}
            <span className="text-[var(--foreground)]">{formatTooltipTime(activePoint.timestamp)}</span>
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Equity:{' '}
              <strong className="text-[var(--foreground)]">
                {formatCurrencyValue(activePoint.totalValue, 'INR')}
              </strong>
            </span>
            <span>
              Cash:{' '}
              <strong className="text-[var(--foreground)]">
                {formatCurrencyValue(activePoint.cash, 'INR')}
              </strong>
            </span>
            <span>
              Invested:{' '}
              <strong className="text-[var(--foreground)]">
                {formatCurrencyValue(activePoint.invested, 'INR')}
              </strong>
            </span>
            <span>
              P&amp;L:{' '}
              <strong className={activePoint.totalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                {activePoint.totalPnl >= 0 ? '+' : ''}
                {formatCurrencyValue(activePoint.totalPnl, 'INR')}
              </strong>
            </span>
          </div>
        </div>
      )}

      {chartSeries.length === 0 ? (
        <div className="h-60 rounded-xl bg-[var(--secondary-bg)]/50 border border-dashed border-[var(--border)] flex flex-col items-center justify-center text-center px-4">
          <p className="text-sm font-semibold">Equity Curve Initializing</p>
          <p className="text-xs text-[var(--muted-text)] mt-1 max-w-md">
            Place your first simulated trade in NSE/BSE markets to plot portfolio value
            progression over time.
          </p>
        </div>
      ) : (
        <div className="w-full rounded-xl bg-[var(--secondary-bg)]/45 border border-[var(--border)] p-2 sm:p-4 overflow-hidden">
          <svg
            viewBox={`0 0 ${svgW} ${totalH}`}
            className="w-full h-56 sm:h-72 lg:h-96 select-none touch-none overflow-visible"
            onMouseMove={(e) => handlePointer(e.clientX, e.currentTarget.getBoundingClientRect())}
            onTouchMove={(e) => {
              if (e.touches[0]) handlePointer(e.touches[0].clientX, e.currentTarget.getBoundingClientRect());
            }}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="pt-area-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
                <stop offset="85%" stopColor={strokeColor} stopOpacity="0.04" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal Y-Axis Gridlines + Labels */}
            {yTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={padLeft + plotW}
                  y2={tick.y}
                  stroke="currentColor"
                  strokeOpacity={0.09}
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft + plotW + 8}
                  y={tick.y + 3.5}
                  fontSize="10"
                  fill="#94A3B8"
                  fontFamily="monospace"
                >
                  {formatCompactInr(tick.value)}
                </text>
              </g>
            ))}

            {/* Vertical X-Axis Gridlines */}
            {xTickIndices.map((idx) => (
              <line
                key={`xg-${idx}`}
                x1={getX(idx)}
                y1={padTop}
                x2={getX(idx)}
                y2={plotH}
                stroke="currentColor"
                strokeOpacity={0.06}
                strokeDasharray="3 4"
              />
            ))}

            {/* Initial Capital / Break-Even Reference Line */}
            {baselineY >= padTop - 4 && baselineY <= plotH + 4 && (
              <g>
                <line
                  x1={padLeft}
                  y1={baselineY}
                  x2={padLeft + plotW}
                  y2={baselineY}
                  stroke="#6366F1"
                  strokeOpacity={0.55}
                  strokeWidth="1.2"
                  strokeDasharray="5 4"
                />
                <rect
                  x={padLeft + 4}
                  y={baselineY - 14}
                  width={mode === 'equity' ? 92 : 66}
                  height={13}
                  rx={3}
                  fill="#1E293B"
                  fillOpacity={0.85}
                />
                <text
                  x={padLeft + 8}
                  y={baselineY - 4.5}
                  fontSize="9"
                  fill="#A5B4FC"
                  fontFamily="monospace"
                >
                  {mode === 'equity' ? `Base ${formatCompactInr(initialCapital)}` : 'Break-even ₹0'}
                </text>
              </g>
            )}

            {/* Area Fill & Line Path */}
            {areaPath && <path d={areaPath} fill="url(#pt-area-grad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Data Node Dots */}
            {chartSeries.length <= 40 &&
              chartSeries.map((pt, i) => (
                <circle
                  key={`${pt.timestamp}-${i}`}
                  cx={getX(i)}
                  cy={getY(pt.val)}
                  r={activeIdx === i ? 4.5 : 2.5}
                  fill={activeIdx === i ? '#FFFFFF' : strokeColor}
                  stroke={strokeColor}
                  strokeWidth={activeIdx === i ? 2.5 : 1}
                />
              ))}

            {/* Interactive Hover Crosshair */}
            {activeIdx !== null && chartSeries[activeIdx] && hoverIdx !== null && (
              <g>
                <line
                  x1={getX(activeIdx)}
                  y1={padTop}
                  x2={getX(activeIdx)}
                  y2={plotH}
                  stroke="#94A3B8"
                  strokeOpacity={0.55}
                  strokeDasharray="3 3"
                />
                <line
                  x1={padLeft}
                  y1={getY(chartSeries[activeIdx].val)}
                  x2={padLeft + plotW}
                  y2={getY(chartSeries[activeIdx].val)}
                  stroke="#94A3B8"
                  strokeOpacity={0.35}
                  strokeDasharray="3 3"
                />
                <circle
                  cx={getX(activeIdx)}
                  cy={getY(chartSeries[activeIdx].val)}
                  r={6}
                  fill={strokeColor}
                  fillOpacity={0.25}
                />
                <circle
                  cx={getX(activeIdx)}
                  cy={getY(chartSeries[activeIdx].val)}
                  r={3.8}
                  fill="#FFFFFF"
                  stroke={strokeColor}
                  strokeWidth="2"
                />
              </g>
            )}

            {/* Live Price Pill on Right Y-Axis */}
            {chartSeries.length > 0 && (
              <g>
                <rect
                  x={padLeft + plotW + 4}
                  y={getY(chartSeries[chartSeries.length - 1].val) - 9}
                  width={68}
                  height={18}
                  rx={4}
                  fill={strokeColor}
                />
                <text
                  x={padLeft + plotW + 8}
                  y={getY(chartSeries[chartSeries.length - 1].val) + 3.5}
                  fontSize="10"
                  fontWeight="700"
                  fill="#FFFFFF"
                  fontFamily="monospace"
                >
                  {formatCompactInr(chartSeries[chartSeries.length - 1].val)}
                </text>
              </g>
            )}

            {/* Bottom X-Axis Separator & Time Labels */}
            <line
              x1={padLeft}
              y1={plotH}
              x2={padLeft + plotW}
              y2={plotH}
              stroke="currentColor"
              strokeOpacity={0.14}
            />
            {xTickIndices.map((idx) => {
              const pt = chartSeries[idx];
              if (!pt) return null;
              const x = getX(idx);
              const anchor =
                idx === 0 ? 'start' : idx === chartSeries.length - 1 ? 'end' : 'middle';
              return (
                <text
                  key={`xt-${idx}`}
                  x={x}
                  y={plotH + 17}
                  fontSize="10"
                  fill="#94A3B8"
                  textAnchor={anchor}
                  fontFamily="monospace"
                >
                  {formatAxisTime(pt.timestamp, spanMs)}
                </text>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
