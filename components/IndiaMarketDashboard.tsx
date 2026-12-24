import Link from 'next/link';
import StockLogo from '@/components/StockLogo';
import { headers } from 'next/headers';
import {
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  Compass,
  Newspaper,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import { auth } from '@/lib/better-auth/auth';
import Sparkline from '@/components/Sparkline';
import PaperTradeModal from '@/components/paper-trading/PaperTradeModal';
import RecentlyViewed from '@/components/RecentlyViewed';
import IndiaMarketTrends from '@/components/IndiaMarketTrends';
import {
  getIndiaIndices,
  getIndiaMarketNews,
  getIndiaStocksUniverse,
} from '@/lib/market-data/india-provider';
import { getYahooHistoricalCandles } from '@/lib/market-data/yahoo-shared';
import { formatCurrencyValue, formatVolumeCompact } from '@/lib/market-data/utils';
import { getUserPortfolio } from '@/lib/actions/portfolio.actions';
import { getWatchlistWithData } from '@/lib/actions/watchlist.actions';
import { getMarketStatuses } from '@/lib/market-hours';
import { formatTimeAgo } from '@/lib/utils';

export default async function IndiaMarketDashboard() {
  const session = await auth.api.getSession({ headers: await headers() });
  const firstName = session?.user?.name?.split(' ')[0] || 'Investor';

  const initialTrendSymbol = 'HDFCBANK.NS';
  const [indices, indiaStocks, portfolio, watchlist, indiaNews, initialTrendCandles] = await Promise.all([
    getIndiaIndices(),
    getIndiaStocksUniverse(),
    getUserPortfolio(),
    getWatchlistWithData(),
    getIndiaMarketNews(6),
    getYahooHistoricalCandles(initialTrendSymbol, '1Y').catch(() => []),
  ]);

  const statuses = getMarketStatuses();
  const nseOnly = indiaStocks.filter((s) => s.exchange === 'NSE');
  const gainers = [...nseOnly].sort((a, b) => b.changePercent - a.changePercent).slice(0, 5);
  const losers = [...nseOnly].sort((a, b) => a.changePercent - b.changePercent).slice(0, 5);
  const mostActive = [...nseOnly]
    .sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0))
    .slice(0, 5);

  const advancingCount = nseOnly.filter((s) => s.changePercent >= 0).length;
  const decliningCount = nseOnly.length - advancingCount;
  const indiaWatchlist = watchlist.filter((w) => w.market === 'IN');

  const todayFormatted = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date());

  const primaryLabels = new Set(['NIFTY 50', 'SENSEX', 'BANK NIFTY', 'NIFTY IT']);
  const primaryIndices = indices.filter((idx) => primaryLabels.has(idx.label.toUpperCase()));
  const secondaryIndices = indices.filter((idx) => !primaryLabels.has(idx.label.toUpperCase()));
  const featuredIndices = primaryIndices.length > 0 ? primaryIndices : indices.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Dashboard Header (Indian Market Overview) */}
      <section className="fintech-card p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
              🇮🇳 Markets · Primary
            </span>
            <span className="text-xs font-medium text-[var(--muted-text)]">
              Welcome back, {firstName} · {todayFormatted} IST
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight mt-2 text-yellow-400">
            Market Overview
          </h1>
          <p className="text-sm text-[var(--muted-text)] mt-1">
            Track market movements, sector performance, and stock market opportunities.
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-xs whitespace-nowrap">
            <span
              className={`h-2 w-2 rounded-full ${
                statuses.india.isOpen ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
              }`}
            />
            <span className="text-[var(--muted-text)]">NSE/BSE:</span>
            <span className={statuses.india.isOpen ? 'text-emerald-500 font-semibold' : 'font-medium'}>
              {statuses.india.label} ({statuses.india.detail})
            </span>
          </div>

          <Link href="/explore?market=india" className="search-btn whitespace-nowrap">
            <Compass className="h-4 w-4" />
            Explore NSE/BSE
          </Link>

          <PaperTradeModal
            symbol="RELIANCE.NS"
            triggerLabel="Paper Trade"
            triggerClassName="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          />

        </div>
      </section>

      {/* Benchmark Indian Indices (NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT + Sectoral Strip) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-text)]">
            Key Benchmark Indices
          </h2>
          <span className="text-xs text-[var(--muted-text)]">Intraday Movement · IST</span>
        </div>

        {/* 4 Core Indices: Horizontally scrollable on mobile, 4-col grid on desktop */}
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 scrollbar-hide md:grid md:grid-cols-2 xl:grid-cols-4 md:gap-4 md:pb-0 md:overflow-visible">
          {featuredIndices.map((idx) => {
            const positive = idx.changePercent >= 0;
            return (
              <Link
                key={idx.symbol}
                href={`/stocks/${encodeURIComponent(idx.symbol)}`}
                className="fintech-card-hover p-4 min-w-[260px] snap-start md:min-w-0 flex items-center justify-between gap-3 shrink-0 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--foreground)] truncate">
                      {idx.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                        positive
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-red-500/15 text-red-500'
                      }`}
                    >
                      {positive ? 'Bullish' : 'Bearish'}
                    </span>
                  </div>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1.5">
                    {idx.price.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>
                  <p
                    className={`inline-flex items-center gap-0.5 text-xs font-semibold mt-1 font-mono tabular-nums ${
                      positive ? 'text-emerald-500' : 'text-red-500'
                    }`}
                  >
                    {positive ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    )}
                    {positive ? '+' : ''}
                    {idx.change.toFixed(2)} ({positive ? '+' : ''}
                    {idx.changePercent.toFixed(2)}%)
                  </p>
                </div>
                <Sparkline data={idx.sparkline} positive={positive} width={82} height={36} />
              </Link>
            );
          })}
        </div>

        {/* Additional NSE Sectoral Indices Strip */}
        {secondaryIndices.length > 0 && (
          <div className="flex overflow-x-auto snap-x gap-3 pb-1 scrollbar-hide md:grid md:grid-cols-3 md:gap-3 md:pb-0 md:overflow-visible">
            {secondaryIndices.map((idx) => {
              const positive = idx.changePercent >= 0;
              return (
                <Link
                  key={idx.symbol}
                  href={`/stocks/${encodeURIComponent(idx.symbol)}`}
                  className="rounded-xl border border-[var(--border)] bg-[var(--card)]/75 hover:border-indigo-500/40 px-3.5 py-2.5 min-w-[235px] snap-start md:min-w-0 flex items-center justify-between gap-2.5 shrink-0 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-text)] truncate">
                      {idx.label}
                    </p>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-sm font-bold font-mono tabular-nums">
                        {idx.price.toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span
                        className={`text-[11px] font-semibold font-mono tabular-nums ${
                          positive ? 'text-emerald-500' : 'text-red-500'
                        }`}
                      >
                        {positive ? '+' : ''}
                        {idx.changePercent.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                  <Sparkline data={idx.sparkline} positive={positive} width={64} height={26} />
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Portfolio (INR), Watchlist & NSE Market Breadth */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/portfolio" className="fintech-card-hover p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-text)]">
              Portfolio (INR)
            </span>
            <Briefcase className="h-4 w-4 text-indigo-400" />
          </div>
          {portfolio.inTotals.holdingsCount > 0 ? (
            <>
              <p className="text-2xl font-bold font-mono">
                {formatCurrencyValue(portfolio.inTotals.totalCurrentValue, 'INR')}
              </p>
              <p
                className={`text-xs font-semibold font-mono ${
                  portfolio.inTotals.totalPnl >= 0 ? 'text-emerald-500' : 'text-red-500'
                }`}
              >
                Total P&amp;L: {portfolio.inTotals.totalPnl >= 0 ? '+' : ''}
                {formatCurrencyValue(portfolio.inTotals.totalPnl, 'INR')} (
                {portfolio.inTotals.totalPnlPercent.toFixed(2)}%)
              </p>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold">No NSE/BSE holdings yet</p>
              <p className="text-xs text-indigo-400 font-medium">
                Add RELIANCE.NS or TCS.NS to track ₹ P&amp;L →
              </p>
            </>
          )}
        </Link>

        <Link href="/watchlist" className="fintech-card-hover p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-text)]">
              Watchlist Summary
            </span>
            <Star className="h-4 w-4 text-amber-400" />
          </div>
          {watchlist.length > 0 ? (
            <>
              <p className="text-2xl font-bold font-mono">
                {indiaWatchlist.length} Stocks
              </p>
              <div className="flex flex-wrap gap-1.5">
                {watchlist.slice(0, 4).map((w) => (
                  <span
                    key={w.symbol}
                    className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--secondary-bg)] border border-[var(--border)]"
                  >
                    {w.symbol} {w.changeFormatted}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold">Watchlist is empty</p>
              <p className="text-xs text-indigo-400 font-medium">
                Star stocks to monitor live →
              </p>
            </>
          )}
        </Link>

        <Link href="/insights" className="fintech-card-hover p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-text)]">
              NSE Blue-Chip Breadth
            </span>
            <Sparkles className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-4">
            <div>
              <span className="text-2xl font-bold font-mono text-emerald-500">
                {advancingCount}
              </span>
              <span className="text-xs text-[var(--muted-text)] ml-1.5">Advancing</span>
            </div>
            <div>
              <span className="text-2xl font-bold font-mono text-red-500">
                {decliningCount}
              </span>
              <span className="text-xs text-[var(--muted-text)] ml-1.5">Declining</span>
            </div>
          </div>
          <div className="h-2 rounded-full bg-red-500/30 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full"
              style={{
                width: `${
                  nseOnly.length > 0 ? Math.round((advancingCount / nseOnly.length) * 100) : 50
                }%`,
              }}
            />
          </div>
        </Link>
      </section>

      {/* Indian Top Gainers, Top Losers, Most Active by Volume */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          { title: 'NSE Top Gainers', items: gainers, mode: 'pct' as const },
          { title: 'NSE Top Losers', items: losers, mode: 'pct' as const },
          { title: 'Most Active (Volume)', items: mostActive, mode: 'vol' as const },
        ].map((group) => (
          <div key={group.title} className="fintech-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--muted-text)] flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-indigo-400" />
                {group.title}
              </h2>
              <Link href="/explore?market=india" className="text-xs text-indigo-400 hover:underline">
                View all
              </Link>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {group.items.map((item) => {
                const positive = item.changePercent >= 0;
                return (
                  <Link
                    key={item.symbol}
                    href={`/stocks/${item.symbol}`}
                    className="py-2.5 flex items-center justify-between gap-2 hover:bg-[var(--secondary-bg)] px-2 -mx-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StockLogo ticker={item.ticker} positive={positive} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-mono font-bold text-sm">{item.ticker}</p>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)]">
                            {item.exchange}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--muted-text)] truncate">{item.name}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-semibold">
                        {formatCurrencyValue(item.price, 'INR')}
                      </p>
                      {group.mode === 'vol' ? (
                        <span className="text-[11px] font-mono text-[var(--muted-text)]">
                          Vol: {formatVolumeCompact(item.volume)}
                        </span>
                      ) : (
                        <span
                          className={`inline-block text-[11px] font-semibold font-mono px-1.5 py-0.5 rounded ${
                            positive
                              ? 'text-emerald-500 bg-emerald-500/10'
                              : 'text-red-500 bg-red-500/10'
                          }`}
                        >
                          {positive ? '+' : ''}
                          {item.changePercent.toFixed(2)}%
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* Market Trends */}
      <section>
        <IndiaMarketTrends
          stocks={indiaStocks}
          initialSymbol={initialTrendSymbol}
          initialCandles={initialTrendCandles}
        />
      </section>

      {/* Recently Viewed Stocks */}
      <RecentlyViewed />

      {/* Latest Indian Market News */}
      {indiaNews.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg md:text-xl font-semibold flex items-center gap-2">
              <Newspaper className="h-5 w-5 text-indigo-400" />
              Latest Market News
            </h2>
            <Link href="/news" className="text-sm font-medium text-indigo-400 hover:underline">
              View all news →
            </Link>
          </div>
          <div className="watchlist-news">
            {indiaNews.slice(0, 3).map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="news-item flex flex-col justify-between"
              >
                <div>
                  <span className="news-tag">{article.related || 'INDIA'}</span>
                  <h3 className="news-title">{article.headline}</h3>
                  <div className="news-meta">
                    <span>{article.source}</span>
                    <span className="mx-2">•</span>
                    <span>{formatTimeAgo(article.datetime)}</span>
                  </div>
                  <p className="news-summary">{article.summary}</p>
                </div>
                <span className="news-cta">Read Full Story →</span>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
