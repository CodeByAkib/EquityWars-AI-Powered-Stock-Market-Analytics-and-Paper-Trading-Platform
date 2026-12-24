'use server';

import { TRACKED_EXPLORE_UNIVERSE } from '@/lib/constants';
import { cache } from 'react';
import { searchGlobalStocks, getUnifiedStockDetails } from '@/lib/market-data';
import { getIndiaMarketNews, searchIndiaExploreStocks } from '@/lib/market-data/india-provider';
import {
  getYahooHistoricalCandles,
  getYahooSparklinesMap,
} from '@/lib/market-data/yahoo-shared';
import type { ChartCandlePoint, UnifiedStockItem } from '@/lib/market-data/types';


export type NewsCategory = 'general' | 'forex' | 'crypto' | 'merger' | 'india';

export interface MarketIndexQuote {
  symbol: string;
  label: string;
  region: 'IN' | 'US';
  currency: string;
  price: number;
  change: number;
  changePercent: number;
  sparkline: number[];
}

export interface MoverStockItem {
  symbol: string;
  name: string;
  sector: string;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  open: number;
  prevClose: number;
}

export interface EnrichedStockDetails {
  companyName?: string;
  exchange?: string;
  industry?: string;
  logo?: string;
  weburl?: string;
  currentPrice?: number;
  change?: number;
  changePercent?: number;
  open?: number;
  high?: number;
  low?: number;
  prevClose?: number;
  marketCapUsd?: number;
  peRatio?: number;
  forwardPE?: number;
  epsTTM?: number;
  week52High?: number;
  week52Low?: number;
  week52Return?: number;
  avgVolume10D?: number;
  avgVolume3M?: number;
  beta?: number;
  roeTTM?: number;
  operatingMarginTTM?: number;
  dividendYield?: number;
}

async function fetchJSON<T>(url: string, revalidateSeconds?: number): Promise<T> {
  const options: RequestInit & { next?: { revalidate?: number } } = revalidateSeconds
    ? { cache: 'force-cache', next: { revalidate: revalidateSeconds } }
    : { cache: 'no-store' };

  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Fetch failed ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

export { fetchJSON };

export async function getNews(
  _symbols?: string[],
  _category: NewsCategory = 'general',
  limit = 6
): Promise<MarketNewsArticle[]> {
  void _category;
  try {
    return await getIndiaMarketNews(limit);
  } catch (err) {
    console.error('getNews error:', err);
    throw new Error('Failed to fetch news');
  }
}

export const searchStocks = cache(async (query?: string): Promise<StockWithWatchlistStatus[]> => {
  try {
    const unified = await searchGlobalStocks(query);
    return unified.map((u) => ({
      symbol: u.symbol,
      displayTicker: u.displayTicker,
      name: u.name,
      exchange: u.exchange,
      market: u.market,
      currency: u.currency,
      type: u.type,
      price: u.price,
      changePercent: u.changePercent,
      isInWatchlist: false,
    }));
  } catch (err) {
    console.error('Error in stock search:', err);
    return [];
  }
});

export async function getStockDetails(symbol: string): Promise<EnrichedStockDetails> {
  const details = await getUnifiedStockDetails(symbol);
  return {
    companyName: details.companyName,
    exchange: details.exchange,
    industry: details.industry,
    currentPrice: details.currentPrice,
    change: details.change,
    changePercent: details.changePercent,
    open: details.open,
    high: details.high,
    low: details.low,
    prevClose: details.prevClose,
    marketCapUsd: details.marketCap,
    peRatio: details.peRatio,
    week52High: details.week52High,
    week52Low: details.week52Low,
  };
}

export async function getMarketIndices(): Promise<MarketIndexQuote[]> {
  const india = await import('@/lib/market-data/india-provider').then((m) => m.getIndiaIndices());
  return india.map((u) => ({
    symbol: u.symbol,
    label: u.label,
    region: 'IN',
    currency: u.currency,
    price: u.price,
    change: u.change,
    changePercent: u.changePercent,
    sparkline: u.sparkline,
  }));
}

export async function getSparklines(symbols: string[]): Promise<Record<string, number[]>> {
  return getYahooSparklinesMap(symbols);
}

export async function getMarketMoversAndQuotes(
  _universe = TRACKED_EXPLORE_UNIVERSE
): Promise<MoverStockItem[]> {
  void _universe;
  const { getIndiaStocksUniverse } = await import('@/lib/market-data/india-provider');
  const items = await getIndiaStocksUniverse();
  return items.map((s) => ({
    symbol: s.symbol,
    name: s.name,
    sector: s.sector,
    price: s.price,
    change: s.change,
    changePercent: s.changePercent,
    high: s.high ?? s.price,
    low: s.low ?? s.price,
    open: s.open ?? s.price,
    prevClose: s.prevClose ?? s.price,
  }));
}

export async function getStockChartCandlesAction(
  symbol: string,
  timeframe: string = '3M'
): Promise<ChartCandlePoint[]> {
  return getYahooHistoricalCandles(symbol, timeframe);
}

export async function exploreSearchStocksAction(
  query: string,
  _market: 'india' | 'us' = 'india'
): Promise<UnifiedStockItem[]> {
  void _market;
  return searchIndiaExploreStocks(query);
}

export async function getLiveStockQuoteAction(symbol: string): Promise<{
  symbol: string;
  companyName: string;
  currency: 'INR' | 'USD';
  exchange: string;
  price?: number;
  changePercent?: number;
}> {
  const details = await getUnifiedStockDetails(symbol);
  return {
    symbol: details.symbol,
    companyName: details.companyName,
    currency: details.currency,
    exchange: details.exchange,
    price: details.currentPrice,
    changePercent: details.changePercent,
  };
}
