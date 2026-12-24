import { getIndiaStockDetails, searchIndiaExploreStocks } from '@/lib/market-data/india-provider';
import { getMarketStatuses, type MarketSessionStatus } from '@/lib/market-hours';
import type { UnifiedStockDetails, UnifiedStockItem } from '@/lib/market-data/types';

export interface PaperMarketStatuses {
  india: MarketSessionStatus;
}

export function getPaperMarketStatuses(): PaperMarketStatuses {
  return getMarketStatuses();
}

export function detectPaperMarketMeta(rawSymbol: string): {
  symbol: string;
  ticker: string;
  market: 'IN';
  exchange: 'NSE' | 'BSE';
  currency: 'INR';
} {
  const trimmed = rawSymbol.trim().toUpperCase();
  if (trimmed.startsWith('NSE:')) {
    const ticker = trimmed.slice(4);
    return { symbol: `${ticker}.NS`, ticker, market: 'IN', exchange: 'NSE', currency: 'INR' };
  }
  if (trimmed.startsWith('BSE:')) {
    const ticker = trimmed.slice(4);
    return { symbol: `${ticker}.BO`, ticker, market: 'IN', exchange: 'BSE', currency: 'INR' };
  }
  if (trimmed.endsWith('.NS')) {
    return { symbol: trimmed, ticker: trimmed.slice(0, -3), market: 'IN', exchange: 'NSE', currency: 'INR' };
  }
  if (trimmed.endsWith('.BO')) {
    return { symbol: trimmed, ticker: trimmed.slice(0, -3), market: 'IN', exchange: 'BSE', currency: 'INR' };
  }
  return {
    symbol: `${trimmed}.NS`,
    ticker: trimmed,
    market: 'IN',
    exchange: 'NSE',
    currency: 'INR',
  };
}

interface CachedQuoteEntry {
  details: UnifiedStockDetails;
  fetchedAtMs: number;
  isStaleFallback: boolean;
}

const QUOTE_CACHE_TTL_MS = 20_000;
const quoteCache = new Map<string, CachedQuoteEntry>();

/**
 * Indian-only quote resolver dedicated to Paper Trading.
 * Supports NSE/BSE (.NS/.BO) via india-provider with 20s caching and last-available fallback timestamps.
 */
export async function getPaperStockQuote(rawSymbol: string): Promise<{
  details: UnifiedStockDetails;
  fetchedAtMs: number;
  isStaleFallback: boolean;
}> {
  const meta = detectPaperMarketMeta(rawSymbol);
  const key = meta.symbol;
  const now = Date.now();
  const cached = quoteCache.get(key);

  if (cached && now - cached.fetchedAtMs < QUOTE_CACHE_TTL_MS && !cached.isStaleFallback) {
    return {
      details: cached.details,
      fetchedAtMs: cached.fetchedAtMs,
      isStaleFallback: false,
    };
  }

  try {
    const details = await getIndiaStockDetails(meta.symbol);

    if (
      typeof details.currentPrice === 'number' &&
      Number.isFinite(details.currentPrice) &&
      details.currentPrice > 0
    ) {
      const entry: CachedQuoteEntry = {
        details,
        fetchedAtMs: now,
        isStaleFallback: false,
      };
      quoteCache.set(key, entry);
      return entry;
    }

    if (cached) {
      return {
        details: cached.details,
        fetchedAtMs: cached.fetchedAtMs,
        isStaleFallback: true,
      };
    }

    return { details, fetchedAtMs: now, isStaleFallback: true };
  } catch (err) {
    if (cached) {
      return {
        details: cached.details,
        fetchedAtMs: cached.fetchedAtMs,
        isStaleFallback: true,
      };
    }
    throw err;
  }
}

export async function searchPaperStocks(query: string): Promise<UnifiedStockItem[]> {
  return searchIndiaExploreStocks(query);
}
