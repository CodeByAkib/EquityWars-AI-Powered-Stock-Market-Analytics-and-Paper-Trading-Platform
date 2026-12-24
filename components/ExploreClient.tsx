'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Loader2,
  Search,
  Table2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import Sparkline from '@/components/Sparkline';
import WatchlistButton from '@/components/WatchlistButton';
import { exploreSearchStocksAction } from '@/lib/actions/finnhub.actions';
import { useDebounce } from '@/hooks/useDebounce';
import type { UnifiedStockItem } from '@/lib/market-data/types';
import {
  formatCurrencyValue,
  formatMarketCapByCurrency,
  formatVolumeCompact,
} from '@/lib/market-data/utils';

interface ExploreClientProps {
  indiaStocks: UnifiedStockItem[];
  watchlistSymbols: string[];
}

const PAGE_SIZE = 12;

type CapBucket = 'all' | 'large' | 'mid' | 'small';
type ExplorerView = 'table' | 'grid';

function matchesCapBucket(stock: UnifiedStockItem, bucket: CapBucket): boolean {
  if (bucket === 'all') return true;
  const cap = stock.marketCap;
  if (typeof cap !== 'number' || cap <= 0) return false;

  if (stock.currency === 'INR') {
    // India SEBI cap tiers roughly: Large >= 20,000 Cr (2e11), Mid 5,000-20,000 Cr (5e10-2e11), Small < 5,000 Cr
    if (bucket === 'large') return cap >= 2e11;
    if (bucket === 'mid') return cap >= 5e10 && cap < 2e11;
    return cap < 5e10;
  }

  return false;
}

const COMPANY_DOMAINS: Record<string, string> = {
  RELIANCE: 'ril.com',
  TCS: 'tcs.com',
  HDFCBANK: 'hdfcbank.com',
  INFY: 'infosys.com',
  ICICIBANK: 'icicibank.com',
  SBIN: 'sbi.co.in',
  ITC: 'itcportal.com',
  BHARTIARTL: 'airtel.in',
  LT: 'larsentoubro.com',
  TATAMOTORS: 'tatamotors.com',
  KOTAKBANK: 'kotak.com',
  AXISBANK: 'axisbank.com',
  WIPRO: 'wipro.com',
  HCLTECH: 'hcltech.com',
  MARUTI: 'marutisuzuki.com',
  SUNPHARMA: 'sunpharma.com',
  ASIANPAINT: 'asianpaints.com',
  TITAN: 'titancompany.in',
  BAJFINANCE: 'bajajfinserv.in',
  BAJAJFINSV: 'bajajfinserv.in',
  ULTRACEMCO: 'ultratechcement.com',
  NESTLEIND: 'nestle.in',
  POWERGRID: 'powergrid.in',
  NTPC: 'ntpc.co.in',
  ONGC: 'ongcindia.com',
  COALINDIA: 'coalindia.in',
  ADANIENT: 'adani.com',
  ADANIPORTS: 'adaniports.com',
  JSWSTEEL: 'jsw.in',
  TATASTEEL: 'tatasteel.com',
  HINDALCO: 'hindalco.com',
  TECHM: 'techmahindra.com',
  DRREDDY: 'drreddys.com',
  CIPLA: 'cipla.com',
  DIVISLAB: 'divislabs.com',
  'BAJAJ-AUTO': 'bajajauto.com',
  EICHERMOT: 'eichermotors.com',
  HEROMOTOCO: 'heromotocorp.com',
  BRITANNIA: 'britannia.co.in',
  HINDUNILVR: 'hul.co.in',
  INDUSINDBK: 'indusind.com',
  ZOMATO: 'zomato.com',
  ETERNAL: 'zomato.com',
  SWIGGY: 'swiggy.com',
  IRCTC: 'irctc.co.in',
  PAYTM: 'paytm.com',
  NYKAA: 'nykaa.com',
  DMART: 'dmartindia.com',
  TRENT: 'trentlimited.com',
  JIOFIN: 'jfs.in',
  HAL: 'hal-india.co.in',
  BEL: 'bel-india.in',
  TRIVENI: 'trivenigroup.com',
  VEDL: 'vedantalimited.com',
  BPCL: 'bharatpetroleum.in',
  IOC: 'iocl.com',
  GRASIM: 'grasim.com',
  APOLLOHOSP: 'apollohospitals.com',
  PIDILITIND: 'pidilite.com',
  GODREJCP: 'godrejcp.com',
  DABUR: 'dabur.com',
  MARICO: 'marico.com',
  HAVELLS: 'havells.com',
  SIEMENS: 'siemens.com',
  ABB: 'abb.com',
  POLYCAB: 'polycab.com',
  DLF: 'dlf.in',
  INDIGO: 'goindigo.in',
  MOTHERSON: 'motherson.com',
  TATAPOWER: 'tatapower.com',
  TATACONSUM: 'tataconsumer.com',
  SBILIFE: 'sbilife.co.in',
  HDFCLIFE: 'hdfclife.com',
  ICICIGI: 'icicilombard.com',
  BAJAJHLDNG: 'bajajauto.com',
  CHOLAFIN: 'cholamandalam.com',
  SHRIRAMFIN: 'shriramfinance.in',
  PNB: 'pnbindia.in',
  BANKBARODA: 'bankofbaroda.in',
  CANBK: 'canarabank.com',
  UNIONBANK: 'unionbankofindia.co.in',
  IDFCFIRSTB: 'idfcfirstbank.com',
  FEDERALBNK: 'federalbank.co.in',
  YESBANK: 'yesbank.in',
};

function CompanyMonogram({
  ticker,
  positive,
}: {
  ticker: string;
  positive: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanTicker = ticker.replace(/\.(NS|BO)$/i, '').toUpperCase();
  const domain = COMPANY_DOMAINS[cleanTicker];

  if (domain && !imgFailed) {
    return (
      <div className="h-9 w-9 rounded-lg border border-[var(--border)] bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
        <img
          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
          alt={cleanTicker}
          className="h-full w-full object-contain"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`h-9 w-9 rounded-lg border font-mono font-bold text-[11px] flex items-center justify-center shrink-0 ${
        positive
          ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-500'
          : 'bg-red-500/12 border-red-500/25 text-red-500'
      }`}
    >
      {cleanTicker.slice(0, 2)}
    </div>
  );
}

export default function ExploreClient({
  indiaStocks,
  watchlistSymbols,
}: ExploreClientProps) {
  const [viewMode, setViewMode] = useState<ExplorerView>('grid');
  const [query, setQuery] = useState('');
  const [liveResults, setLiveResults] = useState<UnifiedStockItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [exchangeFilter, setExchangeFilter] = useState<string>('All');
  const [capBucket, setCapBucket] = useState<CapBucket>('all');
  const [sector, setSector] = useState<string>('All');
  const [trend, setTrend] = useState<'all' | 'bullish' | 'bearish'>('all');
  const [sortBy, setSortBy] = useState<'mcapDesc' | 'changeDesc' | 'changeAsc' | 'volDesc' | 'priceDesc'>('mcapDesc');
  const [page, setPage] = useState(1);

  const preloadedStocks = indiaStocks;
  const activeStocks = query.trim().length >= 2 && liveResults !== null ? liveResults : preloadedStocks;
  const watchlistSet = useMemo(() => new Set(watchlistSymbols), [watchlistSymbols]);

  const runLiveSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setLiveResults(null);
      setSearching(false);
      return;
    }

    setSearching(true);
    try {
      const results = await exploreSearchStocksAction(trimmed, 'india');
      setLiveResults(results);
    } catch {
      setLiveResults([]);
    } finally {
      setSearching(false);
    }
  };

  const debouncedSearch = useDebounce(runLiveSearch, 300);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setLiveResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    debouncedSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const exchanges = useMemo(() => {
    return ['All', 'NSE', 'BSE'];
  }, []);

  const sectors = useMemo(() => {
    const unique = Array.from(new Set(activeStocks.map((s) => s.sector)));
    return ['All', ...unique];
  }, [activeStocks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const usingRemoteResults = q.length >= 2 && liveResults !== null;

    const list = activeStocks.filter((s) => {
      const matchesQuery =
        usingRemoteResults ||
        !q ||
        s.ticker.toLowerCase().includes(q) ||
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q);
      const matchesExchange = exchangeFilter === 'All' || s.exchange === exchangeFilter;
      const matchesSector = sector === 'All' || s.sector === sector;
      const matchesCap = matchesCapBucket(s, capBucket);
      const matchesTrend =
        trend === 'all' ||
        (trend === 'bullish' && s.changePercent > 0) ||
        (trend === 'bearish' && s.changePercent < 0);
      return matchesQuery && matchesExchange && matchesSector && matchesCap && matchesTrend;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'mcapDesc') return (b.marketCap ?? 0) - (a.marketCap ?? 0);
      if (sortBy === 'changeDesc') return b.changePercent - a.changePercent;
      if (sortBy === 'changeAsc') return a.changePercent - b.changePercent;
      if (sortBy === 'volDesc') return (b.volume ?? 0) - (a.volume ?? 0);
      return b.price - a.price;
    });
  }, [activeStocks, liveResults, query, exchangeFilter, sector, capBucket, trend, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">


      {/* Filters & Sorting Bar */}
      <div className="fintech-card p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted-text)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSector('All');
                setPage(1);
              }}
              placeholder="Search stocks (SWIGGY, RELIANCE, TCS, ZOMATO, IRCTC)..."
              className="w-full h-11 pl-10 pr-10 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-text)] focus:outline-none focus:border-indigo-500"
            />
            {searching && (
              <Loader2 className="h-4 w-4 animate-spin text-indigo-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Gainers / Losers Segmented Filter */}
            <div className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] p-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setTrend('all');
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  trend === 'all'
                    ? 'bg-[var(--card)] text-[var(--foreground)] shadow-2xs'
                    : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrend('bullish');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  trend === 'bullish'
                    ? 'bg-emerald-500/20 text-emerald-500'
                    : 'text-[var(--muted-text)] hover:text-emerald-500'
                }`}
              >
                <TrendingUp className="h-3 w-3" />
                Gainers
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrend('bearish');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  trend === 'bearish'
                    ? 'bg-red-500/20 text-red-500'
                    : 'text-[var(--muted-text)] hover:text-red-500'
                }`}
              >
                <TrendingDown className="h-3 w-3" />
                Losers
              </button>
            </div>

            <select
              value={exchangeFilter}
              onChange={(e) => {
                setExchangeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by exchange"
              className="h-11 px-3.5 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm font-medium text-[var(--foreground)]"
            >
              {exchanges.map((ex) => (
                <option key={ex} value={ex}>
                  {ex === 'All' ? 'All Exchanges' : ex}
                </option>
              ))}
            </select>

            <select
              value={capBucket}
              onChange={(e) => {
                setCapBucket(e.target.value as CapBucket);
                setPage(1);
              }}
              aria-label="Filter by market capitalization"
              className="h-11 px-3.5 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm font-medium text-[var(--foreground)]"
            >
              <option value="all">All Market Caps</option>
              <option value="large">Large Cap</option>
              <option value="mid">Mid Cap</option>
              <option value="small">Small Cap</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as typeof sortBy);
                setPage(1);
              }}
              aria-label="Sort stocks"
              className="h-11 px-3.5 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm font-medium text-[var(--foreground)]"
            >
              <option value="mcapDesc">Market Cap (High → Low)</option>
              <option value="changeDesc">Top Gainers First</option>
              <option value="changeAsc">Top Losers First</option>
              <option value="volDesc">Highest Volume</option>
              <option value="priceDesc">Highest Price</option>
            </select>
          </div>
        </div>

        {/* Sector Chips (Horizontally scrollable on mobile) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide md:flex-wrap md:pb-0 md:overflow-visible">
          {sectors.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => {
                setSector(sec);
                setPage(1);
              }}
              className={`shrink-0 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                sector === sec
                  ? 'bg-indigo-500 text-white'
                  : 'bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
              }`}
            >
              {sec}
            </button>
          ))}
        </div>
      </div>

      {/* Loading Skeleton / Empty / Table / Cards */}
      {searching && paginated.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="fintech-card p-5 h-44 animate-pulse" />
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="watchlist-empty-container">
          <p className="empty-title">No matching stocks</p>
          <p className="empty-description">
            Try clearing your filters or typing at least 2 characters to search NSE and BSE listings.
          </p>
        </div>
      ) : (
        <>
          {/* Institutional Table View (Desktop) */}
          {viewMode === 'table' && (
            <div className="hidden md:block watchlist-table overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="table-header-row">
                    <th className="py-3 pl-5 pr-3">Company</th>
                    <th className="py-3 px-3">Sector</th>
                    <th className="py-3 px-3 text-right">Price</th>
                    <th className="py-3 px-3 text-right">Change</th>
                    <th className="py-3 px-3 text-right">Market Cap</th>
                    <th className="py-3 px-3 text-right">Volume</th>
                    <th className="py-3 px-3 text-center">Trend</th>
                    <th className="py-3 pl-3 pr-5 text-right">Watchlist</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((stock) => {
                    const positive = stock.changePercent >= 0;
                    const spark =
                      stock.sparkline && stock.sparkline.length >= 2
                        ? stock.sparkline
                        : [stock.prevClose ?? stock.price, stock.open ?? stock.price, stock.price];

                    return (
                      <tr key={stock.symbol} className="table-row">
                        <td className="py-3 pl-5 pr-3">
                          <Link
                            href={`/stocks/${stock.symbol}`}
                            className="flex items-center gap-3 min-w-0 group"
                          >
                            <CompanyMonogram ticker={stock.ticker} positive={positive} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-sm text-[var(--foreground)] group-hover:text-indigo-400 transition-colors">
                                  {stock.ticker}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)] font-semibold">
                                  {stock.exchange}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--muted-text)] truncate max-w-[230px]">
                                {stock.name}
                              </p>
                            </div>
                          </Link>
                        </td>

                        <td className="py-3 px-3">
                          <span className="text-xs px-2 py-0.5 rounded-md bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)] whitespace-nowrap">
                            {stock.sector}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-sm">
                          <Link href={`/stocks/${stock.symbol}`}>
                            {formatCurrencyValue(stock.price, stock.currency)}
                          </Link>
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-xs font-semibold ${
                              positive
                                ? 'bg-emerald-500/12 text-emerald-500'
                                : 'bg-red-500/12 text-red-500'
                            }`}
                          >
                            {positive ? (
                              <ArrowUpRight className="h-3 w-3" />
                            ) : (
                              <ArrowDownRight className="h-3 w-3" />
                            )}
                            {positive ? '+' : ''}
                            {stock.changePercent.toFixed(2)}%
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-[var(--foreground)]">
                          {stock.marketCap
                            ? formatMarketCapByCurrency(stock.marketCap, stock.currency)
                            : 'N/A'}
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-[var(--muted-text)]">
                          {formatVolumeCompact(stock.volume)}
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex justify-center">
                            <Sparkline data={spark} positive={positive} width={76} height={26} />
                          </div>
                        </td>

                        <td className="py-3 pl-3 pr-5 text-right">
                          <div className="inline-flex justify-end">
                            <WatchlistButton
                              type="icon"
                              symbol={stock.symbol}
                              company={stock.name}
                              isInWatchlist={watchlistSet.has(stock.symbol)}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Responsive Card Grid View (always shown on mobile, selectable on desktop) */}
          <div
            className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 ${
              viewMode === 'table' ? 'md:hidden' : ''
            }`}
          >
            {paginated.map((stock) => {
              const positive = stock.changePercent >= 0;
              const spark =
                stock.sparkline && stock.sparkline.length >= 2
                  ? stock.sparkline
                  : [stock.prevClose ?? stock.price, stock.open ?? stock.price, stock.price];

              return (
                <div
                  key={stock.symbol}
                  className="fintech-card-hover p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/stocks/${stock.symbol}`} className="flex items-center gap-2.5 min-w-0 flex-1">
                      <CompanyMonogram ticker={stock.ticker} positive={positive} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-sm sm:text-base text-[var(--foreground)]">
                            {stock.ticker}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)] font-semibold">
                            {stock.exchange}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)]">
                            {stock.sector}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--muted-text)] truncate mt-0.5">{stock.name}</p>
                      </div>
                    </Link>
                    <WatchlistButton
                      type="icon"
                      symbol={stock.symbol}
                      company={stock.name}
                      isInWatchlist={watchlistSet.has(stock.symbol)}
                    />
                  </div>

                  <Link href={`/stocks/${stock.symbol}`} className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-xl font-bold font-mono tabular-nums text-[var(--foreground)]">
                        {formatCurrencyValue(stock.price, stock.currency)}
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
                        {stock.change.toFixed(2)} ({positive ? '+' : ''}
                        {stock.changePercent.toFixed(2)}%)
                      </p>
                    </div>
                    <Sparkline data={spark} positive={positive} width={92} height={34} />
                  </Link>

                  <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-[var(--border)] text-[11px] text-[var(--muted-text)] font-mono tabular-nums">
                    <div>
                      Vol:{' '}
                      <span className="text-[var(--foreground)] font-semibold">
                        {formatVolumeCompact(stock.volume)}
                      </span>
                    </div>
                    <div className="text-right">
                      MCap:{' '}
                      <span className="text-[var(--foreground)] font-semibold">
                        {stock.marketCap
                          ? formatMarketCapByCurrency(stock.marketCap, stock.currency)
                          : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-[var(--muted-text)]">
            Showing {(safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} stocks
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <span className="text-xs font-mono px-2">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
