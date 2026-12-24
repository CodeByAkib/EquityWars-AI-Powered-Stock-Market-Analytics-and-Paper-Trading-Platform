import type { ChartCandlePoint } from '@/lib/market-data/types';

export interface YahooChartMeta {
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  currency?: string;
  longName?: string;
  shortName?: string;
  fullExchangeName?: string;
  exchangeName?: string;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketVolume?: number;
  regularMarketTime?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  fulldayChange?: number;
  fulldayChangePercent?: number;
}

export interface YahooChartResult {
  meta?: YahooChartMeta;
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      open?: Array<number | null>;
      high?: Array<number | null>;
      low?: Array<number | null>;
      close?: Array<number | null>;
      volume?: Array<number | null>;
    }>;
  };
}

interface YahooChartResponse {
  chart?: {
    result?: YahooChartResult[];
  };
}

export interface YahooSearchQuote {
  symbol: string;
  shortname?: string;
  longname?: string;
  exchDisp?: string;
  exchange?: string;
  quoteType?: string;
}

export interface YahooSearchNewsItem {
  uuid?: string;
  title?: string;
  publisher?: string;
  link?: string;
  providerPublishTime?: number;
  relatedTickers?: string[];
}

export async function fetchYahooChartRaw(
  symbol: string,
  range = '1d',
  interval = '15m',
  revalidateSeconds = 120
): Promise<YahooChartResult | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?range=${range}&interval=${interval}`;
    const signal = AbortSignal.timeout(3500);
    const fetchInit: RequestInit & { next?: { revalidate: number } } =
      revalidateSeconds <= 0
        ? {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            cache: 'no-store',
            signal,
          }
        : {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            next: { revalidate: revalidateSeconds },
            signal,
          };
    const res = await fetch(url, fetchInit);
    if (!res.ok) return null;
    const json = (await res.json()) as YahooChartResponse;
    return json?.chart?.result?.[0] ?? null;
  } catch {
    return null;
  }
}

export async function fetchYahooSearchRaw(
  query: string,
  quotesCount = 12,
  newsCount = 0
): Promise<{ quotes: YahooSearchQuote[]; news: YahooSearchNewsItem[] }> {
  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      query
    )}&quotesCount=${quotesCount}&newsCount=${newsCount}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 300 },
    });
    if (!res.ok) return { quotes: [], news: [] };
    const json = (await res.json()) as {
      quotes?: YahooSearchQuote[];
      news?: YahooSearchNewsItem[];
    };
    return {
      quotes: Array.isArray(json.quotes) ? json.quotes : [],
      news: Array.isArray(json.news) ? json.news : [],
    };
  } catch {
    return { quotes: [], news: [] };
  }
}

export async function getYahooSparklinesMap(
  symbols: string[]
): Promise<Record<string, number[]>> {
  const clean = Array.from(
    new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))
  ).slice(0, 24);

  const entries = await Promise.allSettled(
    clean.map(async (sym) => {
      const result = await fetchYahooChartRaw(sym, '5d', '60m', 120);
      const rawCloses = result?.indicators?.quote?.[0]?.close ?? [];
      const points = rawCloses.filter(
        (v): v is number => typeof v === 'number' && Number.isFinite(v)
      );
      return [sym, points] as const;
    })
  );

  const map: Record<string, number[]> = {};
  for (const res of entries) {
    if (res.status === 'fulfilled' && res.value[1].length >= 2) {
      map[res.value[0]] = res.value[1];
    }
  }
  return map;
}

const TIMEFRAME_TO_YAHOO: Record<string, { range: string; interval: string }> = {
  '1D': { range: '1d', interval: '5m' },
  '1W': { range: '5d', interval: '30m' },
  '1M': { range: '1mo', interval: '1d' },
  '3M': { range: '3mo', interval: '1d' },
  '6M': { range: '6mo', interval: '1d' },
  '1Y': { range: '1y', interval: '1wk' },
  ALL: { range: '5y', interval: '1mo' },
};

export async function getYahooHistoricalCandles(
  symbol: string,
  timeframe: string = '3M'
): Promise<ChartCandlePoint[]> {
  const cfg = TIMEFRAME_TO_YAHOO[timeframe] || TIMEFRAME_TO_YAHOO['3M'];
  const result = await fetchYahooChartRaw(symbol, cfg.range, cfg.interval, 120);
  if (!result) return [];

  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0];
  if (!quote || timestamps.length === 0) return [];

  const points: ChartCandlePoint[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    const v = quote.volume?.[i] ?? 0;

    if (
      typeof o !== 'number' ||
      typeof h !== 'number' ||
      typeof l !== 'number' ||
      typeof c !== 'number'
    ) {
      continue;
    }

    const d = new Date(timestamps[i] * 1000);
    const label =
      timeframe === '1D' || timeframe === '1W'
        ? d.toLocaleString('en-IN', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : d.toLocaleDateString('en-IN', {
            month: 'short',
            day: 'numeric',
            year: timeframe === 'ALL' || timeframe === '1Y' ? '2-digit' : undefined,
          });

    points.push({
      time: timestamps[i],
      label,
      open: o,
      high: h,
      low: l,
      close: c,
      volume: typeof v === 'number' ? v : 0,
    });
  }

  return points;
}
