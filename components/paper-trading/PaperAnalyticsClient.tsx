'use client';

import { useState } from 'react';
import { BarChart3, PieChart, Receipt } from 'lucide-react';
import PaperTradingSubnav from '@/components/paper-trading/PaperTradingSubnav';
import PaperOnboarding from '@/components/paper-trading/PaperOnboarding';
import PaperPerformanceChart from '@/components/paper-trading/PaperPerformanceChart';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import type { PaperAnalyticsDTO, PaperTransactionDTO } from '@/lib/paper-trading/service';

const SLICE_COLORS = [
  '#6366F1',
  '#10B981',
  '#38BDF8',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#14B8A6',
];

function TradeCashflowBarChart({ trades }: { trades: PaperTransactionDTO[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const recent = trades.slice(-14);

  if (recent.length === 0) {
    return (
      <div className="h-52 rounded-xl bg-[var(--secondary-bg)]/50 border border-dashed border-[var(--border)] flex flex-col items-center justify-center text-center px-4">
        <p className="text-sm font-semibold">No Trade Volume Yet</p>
        <p className="text-xs text-[var(--muted-text)] mt-1">
          Execute BUY/SELL simulated orders to inspect trade sizes and realized P&amp;L bars.
        </p>
      </div>
    );
  }

  const maxGross = Math.max(...recent.map((t) => t.grossAmount), 1);
  const svgW = 560;
  const svgH = 200;
  const padL = 10;
  const padR = 64;
  const padT = 16;
  const plotH = 162;
  const plotW = svgW - padL - padR;
  const step = plotW / recent.length;
  const barW = Math.max(10, Math.min(28, step * 0.58));

  const active = hoveredIdx !== null ? recent[hoveredIdx] : recent[recent.length - 1];

  return (
    <div className="space-y-3">
      {active && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--secondary-bg)] border border-[var(--border)] text-[11px] font-mono">
          <span>
            <strong
              className={active.side === 'BUY' ? 'text-emerald-500' : 'text-rose-400'}
            >
              {active.side}
            </strong>{' '}
            {active.symbol} ({active.quantity} qty)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span>Value: {formatCurrencyValue(active.grossAmount, 'INR')}</span>
            <span>Charges: {formatCurrencyValue(active.charges, 'INR')}</span>
            {typeof active.realizedPnl === 'number' && (
              <span className={active.realizedPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                P&amp;L: {active.realizedPnl >= 0 ? '+' : ''}
                {formatCurrencyValue(active.realizedPnl, 'INR')}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="w-full rounded-xl bg-[var(--secondary-bg)]/45 border border-[var(--border)] p-2">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-48 select-none overflow-visible">
          {[0, 0.5, 1].map((t, i) => {
            const val = maxGross * t;
            const y = plotH - t * (plotH - padT);
            return (
              <g key={i}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeDasharray="3 4"
                />
                <text x={padL + plotW + 6} y={y + 3} fontSize="9.5" fill="#94A3B8" fontFamily="monospace">
                  ₹{val >= 1000 ? `${(val / 1000).toFixed(1)}K` : val.toFixed(0)}
                </text>
              </g>
            );
          })}

          {recent.map((tr, i) => {
            const h = Math.max(4, (tr.grossAmount / maxGross) * (plotH - padT));
            const x = padL + i * step + (step - barW) / 2;
            const y = plotH - h;
            const isSelected = hoveredIdx === i;
            const fill = tr.side === 'BUY' ? '#10B981' : '#EF4444';

            return (
              <g
                key={tr.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={3}
                  fill={fill}
                  fillOpacity={isSelected ? 1 : 0.72}
                  stroke={isSelected ? '#FFFFFF' : 'none'}
                  strokeWidth={1.2}
                />
                <text
                  x={x + barW / 2}
                  y={plotH + 15}
                  fontSize="8.5"
                  fill="#94A3B8"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {tr.symbol.replace(/\.(NS|BO)$/, '').slice(0, 5)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function CapitalAllocationDonut({
  availableCash,
  holdings,
  totalPortfolioValue,
}: {
  availableCash: number;
  holdings: Array<{ symbol: string; value: number; percent: number }>;
  totalPortfolioValue: number;
}) {
  const segments = [
    ...holdings.map((h, i) => ({
      label: h.symbol.replace(/\.(NS|BO)$/, ''),
      value: h.value,
      color: SLICE_COLORS[i % SLICE_COLORS.length],
    })),
    {
      label: 'Cash (INR)',
      value: availableCash,
      color: '#334155',
    },
  ].filter((s) => s.value > 0);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.reduce<
    Array<{ label: string; value: number; color: string; pct: number; dashLen: number; offset: number }>
  >((acc, seg) => {
    const pct = totalPortfolioValue > 0 ? (seg.value / totalPortfolioValue) * 100 : 0;
    const dashLen = (pct / 100) * circumference;
    const prevUsed = acc.reduce((sum, item) => sum + item.dashLen, 0);
    acc.push({
      ...seg,
      pct,
      dashLen,
      offset: prevUsed,
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative h-40 w-40 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90">
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.08}
            strokeWidth="18"
          />
          {arcs.map((seg) => (
            <circle
              key={seg.label}
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="18"
              strokeDasharray={`${seg.dashLen} ${circumference - seg.dashLen}`}
              strokeDashoffset={-seg.offset}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] text-[var(--muted-text)] uppercase">Capital</span>
          <span className="text-xs font-bold font-mono">
            {formatCurrencyValue(totalPortfolioValue, 'INR')}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 text-xs">
        {arcs.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-medium truncate">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
            <span className="font-mono text-[var(--muted-text)] shrink-0">
              {formatCurrencyValue(seg.value, 'INR')} ({seg.pct.toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PaperAnalyticsClient({
  data,
  marketStatuses,
  userName,
}: {
  data: PaperAnalyticsDTO;
  marketStatuses: {
    india: { isOpen: boolean; label: string; detail: string; hoursLabel: string };
  };
  userName: string;
}) {
  if (!data.hasAccount || !data.account) {
    return (
      <div className="space-y-6">
        <PaperTradingSubnav hasAccount={false} marketStatuses={marketStatuses} />
        <PaperOnboarding userName={userName} />
      </div>
    );
  }

  const summary = data.summary;
  const stats = data.stats;
  const assets = data.assetAllocation;

  return (
    <div className="space-y-6">
      <PaperTradingSubnav
        hasAccount
        strictMarketHours={data.account.strictMarketHours}
        marketStatuses={marketStatuses}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-yellow-400">Portfolio Analytics &amp; Performance</h1>
          <p className="text-xs text-[var(--muted-text)]">
            Computed exclusively from actual executed NSE/BSE paper trading positions and transactions.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="fintech-card p-4">
          <p className="text-[var(--muted-text)]">Win Rate</p>
          <p className="text-2xl font-bold font-mono mt-1">{stats.winRatePercent.toFixed(1)}%</p>
          <p className="text-[11px] text-[var(--muted-text)] mt-1">
            {stats.winningTrades}W · {stats.losingTrades}L (Closed sells)
          </p>
        </div>

        <div className="fintech-card p-4">
          <p className="text-[var(--muted-text)]">Total Trades</p>
          <p className="text-2xl font-bold font-mono mt-1">{stats.totalTrades}</p>
          <p className="text-[11px] text-[var(--muted-text)] mt-1">
            {stats.buyTrades} Buy · {stats.sellTrades} Sell
          </p>
        </div>

        <div className="fintech-card p-4">
          <p className="text-[var(--muted-text)]">Avg Win / Avg Loss</p>
          <p className="text-sm font-bold font-mono mt-1.5 text-emerald-500">
            +{formatCurrencyValue(stats.avgProfitPerWin, 'INR')}
          </p>
          <p className="text-sm font-bold font-mono text-rose-500">
            {formatCurrencyValue(stats.avgLossPerLoss, 'INR')}
          </p>
        </div>

        <div className="fintech-card p-4">
          <p className="text-[var(--muted-text)]">Simulated Charges Paid</p>
          <p className="text-xl font-bold font-mono mt-1 text-amber-400">
            {formatCurrencyValue(stats.totalChargesPaid, 'INR')}
          </p>
          <p className="text-[11px] text-[var(--muted-text)] mt-1">
            Total Returns: {summary.overallReturnPercent >= 0 ? '+' : ''}
            {summary.overallReturnPercent.toFixed(2)}%
          </p>
        </div>
      </div>

      <PaperPerformanceChart
        snapshots={data.snapshots}
        initialCapital={summary.initialCapital}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="fintech-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-indigo-400" />
              Trade Value &amp; Order Flow (Recent Trades)
            </h3>
            <span className="text-[11px] text-[var(--muted-text)]">
              Green = Buy · Red = Sell
            </span>
          </div>
          <TradeCashflowBarChart trades={data.recentTrades} />
        </div>

        <div className="fintech-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold flex items-center gap-2">
              <PieChart className="h-4 w-4 text-emerald-500" />
              Capital Allocation (Cash vs Equities)
            </h3>
            <span className="text-[11px] text-[var(--muted-text)] font-mono">
              {assets.length} active stock{assets.length === 1 ? '' : 's'}
            </span>
          </div>
          <CapitalAllocationDonut
            availableCash={summary.availableCash + summary.reservedCash}
            holdings={assets}
            totalPortfolioValue={summary.totalPortfolioValue}
          />
        </div>
      </div>

      <div className="fintech-card p-5 space-y-3">
        <h3 className="text-base font-bold flex items-center gap-2">
          <Receipt className="h-4 w-4 text-amber-400" />
          Simulated Tax &amp; Cost Breakdown
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2 text-xs">
          {[
            { label: 'Simulated Brokerage', val: data.chargesBreakdown.brokerage },
            { label: 'Securities Transaction Tax (STT)', val: data.chargesBreakdown.stt },
            { label: 'NSE / BSE Exchange Txn', val: data.chargesBreakdown.exchange },
            { label: 'Stamp Duty', val: data.chargesBreakdown.stampDuty },
            { label: 'SEBI Turnover Fees', val: data.chargesBreakdown.sebi },
            { label: 'GST (18%)', val: data.chargesBreakdown.gst },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between py-2 border-b border-[var(--border)]/60"
            >
              <span className="text-[var(--muted-text)]">{row.label}</span>
              <span className="font-mono font-semibold">
                {formatCurrencyValue(row.val, 'INR')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
