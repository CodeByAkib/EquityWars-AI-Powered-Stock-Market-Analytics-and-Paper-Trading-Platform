import { fetchYahooChartRaw, type YahooChartResult } from '@/lib/market-data/yahoo-shared';

function isIndiaMarketOpenNow(): boolean {
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const day = ist.getDay();
  if (day === 0 || day === 6) return false;
  const mins = ist.getHours() * 60 + ist.getMinutes();
  return mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30;
}

export type ChartTimeframe =
  | '1m'
  | '3m'
  | '5m'
  | '10m'
  | '15m'
  | '30m'
  | '45m'
  | '1h'
  | '2h'
  | '4h'
  | '1D'
  | '1W'
  | '1M'
  | '3M'
  | '6M'
  | '1Y'
  | '2Y'
  | '5Y'
  | 'ALL';

export interface OhlcvBar {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartDataResponse {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  timeframe: ChartTimeframe;
  dataStatus: 'live' | 'delayed' | 'historical';
  marketOpen: boolean;
  currentPrice: number;
  previousClose: number;
  dayHigh?: number;
  dayLow?: number;
  bars: OhlcvBar[];
}

interface TimeframeSpec {
  range: string;
  interval: string;
  aggregateMinutes?: number;
  revalidate: number;
}

const TIMEFRAME_MAP: Record<ChartTimeframe, TimeframeSpec> = {
  '1m': { range: '1d', interval: '1m', revalidate: 15 },
  '3m': { range: '1d', interval: '1m', aggregateMinutes: 3, revalidate: 15 },
  '5m': { range: '5d', interval: '5m', revalidate: 20 },
  '10m': { range: '5d', interval: '5m', aggregateMinutes: 10, revalidate: 20 },
  '15m': { range: '5d', interval: '15m', revalidate: 30 },
  '30m': { range: '1mo', interval: '30m', revalidate: 30 },
  '45m': { range: '1mo', interval: '15m', aggregateMinutes: 45, revalidate: 30 },
  '1h': { range: '1mo', interval: '1h', revalidate: 45 },
  '2h': { range: '3mo', interval: '1h', aggregateMinutes: 120, revalidate: 60 },
  '4h': { range: '6mo', interval: '1h', aggregateMinutes: 240, revalidate: 60 },
  '1D': { range: '5d', interval: '15m', revalidate: 30 },
  '1W': { range: '1mo', interval: '1h', revalidate: 60 },
  '1M': { range: '1mo', interval: '1d', revalidate: 120 },
  '3M': { range: '3mo', interval: '1d', revalidate: 120 },
  '6M': { range: '6mo', interval: '1d', revalidate: 180 },
  '1Y': { range: '1y', interval: '1d', revalidate: 300 },
  '2Y': { range: '2y', interval: '1d', revalidate: 300 },
  '5Y': { range: '5y', interval: '1d', revalidate: 600 },
  ALL: { range: 'max', interval: '1mo', revalidate: 600 },
};

const memCache = new Map<string, { expiresAt: number; data: ChartDataResponse }>();

function aggregateBars(bars: OhlcvBar[], bucketMinutes: number): OhlcvBar[] {
  if (bars.length === 0) return [];
  const bucketSec = bucketMinutes * 60;
  const buckets = new Map<number, OhlcvBar>();

  for (const bar of bars) {
    const key = Math.floor(bar.time / bucketSec) * bucketSec;
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, { ...bar, time: key });
    } else {
      existing.high = Math.max(existing.high, bar.high);
      existing.low = Math.min(existing.low, bar.low);
      existing.close = bar.close;
      existing.volume += bar.volume;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

function parseYahooBars(raw: YahooChartResult): OhlcvBar[] {
  const timestamps = raw.timestamp ?? [];
  const quote = raw.indicators?.quote?.[0];
  if (!quote || timestamps.length === 0) return [];

  const bars: OhlcvBar[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const t = timestamps[i];
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    const v = quote.volume?.[i] ?? 0;

    if (
      typeof t === 'number' &&
      typeof o === 'number' &&
      typeof h === 'number' &&
      typeof l === 'number' &&
      typeof c === 'number' &&
      Number.isFinite(o) &&
      Number.isFinite(h) &&
      Number.isFinite(l) &&
      Number.isFinite(c)
    ) {
      bars.push({ time: t, open: o, high: h, low: l, close: c, volume: Number(v) || 0 });
    }
  }
  return bars.sort((a, b) => a.time - b.time);
}

export async function getOhlcvChartData(
  rawSymbol: string,
  timeframe: ChartTimeframe = '15m',
  before?: number,
  fresh = false,
  deltaOnly = false
): Promise<ChartDataResponse | null> {
  const symbol = rawSymbol.trim().toUpperCase();
  const spec = TIMEFRAME_MAP[timeframe] ?? TIMEFRAME_MAP['15m'];
  const cacheKey = `${symbol}:${timeframe}:${before ?? 'latest'}`;

  if (!fresh && !deltaOnly) {
    const cached = memCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const isIntraday = ['1m', '3m', '5m', '10m', '15m', '30m', '45m', '1h', '2h', '4h', '1D'].includes(timeframe);
  const fetchRange = deltaOnly && isIntraday ? '1d' : spec.range;

  const raw = await fetchYahooChartRaw(
    symbol,
    fetchRange,
    spec.interval,
    fresh || deltaOnly ? 0 : spec.revalidate
  );
  if (!raw) return null;

  let bars = parseYahooBars(raw);
  if (before && bars.length > 0) {
    bars = bars.filter((b) => b.time < before);
  }
  if (spec.aggregateMinutes && bars.length > 0) {
    bars = aggregateBars(bars, spec.aggregateMinutes);
  }
  if (deltaOnly && bars.length > 8) {
    bars = bars.slice(-8);
  }

  const meta = raw.meta ?? {};
  const lastBar = bars[bars.length - 1];
  const currentPrice = meta.regularMarketPrice ?? lastBar?.close ?? 0;
  const previousClose = meta.chartPreviousClose ?? meta.previousClose ?? bars[0]?.open ?? currentPrice;
  const marketOpen = isIndiaMarketOpenNow();

  const dataStatus: 'live' | 'delayed' | 'historical' = !isIntraday
    ? 'historical'
    : marketOpen
      ? fresh || deltaOnly
        ? 'live'
        : 'delayed'
      : 'historical';

  const result: ChartDataResponse = {
    symbol,
    name: meta.longName || meta.shortName || symbol,
    exchange: meta.fullExchangeName || meta.exchangeName || (symbol.endsWith('.BO') ? 'BSE' : 'NSE'),
    currency: meta.currency || 'INR',
    timeframe,
    dataStatus,
    marketOpen,
    currentPrice,
    previousClose,
    dayHigh: meta.regularMarketDayHigh,
    dayLow: meta.regularMarketDayLow,
    bars,
  };

  if (!deltaOnly) {
    memCache.set(cacheKey, { expiresAt: Date.now() + spec.revalidate * 1000, data: result });
  }
  return result;
}
