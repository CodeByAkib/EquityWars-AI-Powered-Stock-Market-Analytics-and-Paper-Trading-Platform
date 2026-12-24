'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { connectToDatabase } from '@/database/mongoose';
import { Watchlist } from '@/database/models/watchlist.model';
import { auth } from '@/lib/better-auth/auth';
import { getUnifiedStockDetails } from '@/lib/market-data';
import {
  detectMarketMeta,
  formatCurrencyValue,
  formatMarketCapByCurrency,
} from '@/lib/market-data/utils';
import { getYahooSparklinesMap } from '@/lib/market-data/yahoo-shared';
import { formatChangePercent } from '@/lib/utils';

export type WatchlistStockWithSparkline = StockWithData & {
  market: 'IN' | 'US';
  exchange: string;
  currency: 'INR' | 'USD';
  sparkline: number[];
};

async function getCurrentUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id || null;
}

export async function getWatchlistSymbolsByEmail(email: string): Promise<string[]> {
  if (!email) return [];

  try {
    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) throw new Error('MongoDB connection not found');

    const user = await db.collection('user').findOne<{ _id?: unknown; id?: string; email?: string }>({ email });

    if (!user) return [];

    const userId = (user.id as string) || String(user._id || '');
    if (!userId) return [];

    const items = await Watchlist.find({ userId }, { symbol: 1 }).lean();
    return items
      .map((i) => String(i.symbol).toUpperCase())
      .filter((symbol) => symbol.endsWith('.NS') || symbol.endsWith('.BO'));
  } catch (err) {
    console.error('getWatchlistSymbolsByEmail error:', err);
    return [];
  }
}

export async function getUserWatchlistSymbols(): Promise<string[]> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return [];

    await connectToDatabase();
    const items = await Watchlist.find({ userId }, { symbol: 1 }).lean();
    return items
      .map((i) => String(i.symbol).toUpperCase())
      .filter((symbol) => symbol.endsWith('.NS') || symbol.endsWith('.BO'));
  } catch (err) {
    console.error('getUserWatchlistSymbols error:', err);
    return [];
  }
}

export async function isStockInWatchlist(symbol: string): Promise<boolean> {
  const meta = detectMarketMeta(symbol);
  if (!meta.symbol) return false;

  try {
    const userId = await getCurrentUserId();
    if (!userId) return false;

    await connectToDatabase();
    const existing = await Watchlist.exists({ userId, symbol: meta.symbol });
    return Boolean(existing);
  } catch (err) {
    console.error('isStockInWatchlist error:', err);
    return false;
  }
}

export async function toggleWatchlistItem(
  symbol: string,
  company: string
): Promise<{ success: boolean; isInWatchlist: boolean; error?: string }> {
  const meta = detectMarketMeta(symbol);
  const cleanCompany = company.trim() || meta.ticker;
  if (!meta.symbol) {
    return { success: false, isInWatchlist: false, error: 'Invalid stock symbol' };
  }

  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return { success: false, isInWatchlist: false, error: 'Please sign in first' };
    }

    await connectToDatabase();
    const existing = await Watchlist.findOne({ userId, symbol: meta.symbol }).lean();

    if (existing) {
      await Watchlist.deleteOne({ userId, symbol: meta.symbol });
      revalidatePath('/watchlist');
      revalidatePath('/explore');
      revalidatePath('/markets/india');
      revalidatePath('/');
      revalidatePath(`/stocks/${meta.symbol}`);
      return { success: true, isInWatchlist: false };
    }

    const details = await getUnifiedStockDetails(meta.symbol);

    await Watchlist.create({
      userId,
      symbol: meta.symbol,
      company: details.companyName || cleanCompany,
      market: meta.market,
      exchange: details.exchange || meta.exchange,
      currency: meta.currency,
    });

    revalidatePath('/watchlist');
    revalidatePath('/explore');
    revalidatePath('/markets/india');
    revalidatePath('/');
    revalidatePath(`/stocks/${meta.symbol}`);
    return { success: true, isInWatchlist: true };
  } catch (err) {
    console.error('toggleWatchlistItem error:', err);
    return {
      success: false,
      isInWatchlist: false,
      error: err instanceof Error ? err.message : 'Failed to update watchlist',
    };
  }
}

export async function removeFromWatchlist(
  symbol: string
): Promise<{ success: boolean; error?: string }> {
  const meta = detectMarketMeta(symbol);
  if (!meta.symbol) return { success: false, error: 'Invalid stock symbol' };

  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, error: 'Please sign in first' };

    await connectToDatabase();
    await Watchlist.deleteOne({ userId, symbol: meta.symbol });

    revalidatePath('/watchlist');
    revalidatePath('/explore');
    revalidatePath('/markets/india');
    revalidatePath('/');
    revalidatePath(`/stocks/${meta.symbol}`);
    return { success: true };
  } catch (err) {
    console.error('removeFromWatchlist error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to remove from watchlist',
    };
  }
}

export async function getWatchlistWithData(): Promise<WatchlistStockWithSparkline[]> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return [];

    await connectToDatabase();
    const items = await Watchlist.find({ userId }).sort({ addedAt: -1 }).lean();
    if (!items.length) return [];
    const indiaItems = items.filter((i) => {
      const symbol = String(i.symbol).toUpperCase();
      return symbol.endsWith('.NS') || symbol.endsWith('.BO');
    });
    if (!indiaItems.length) return [];

    const symbols = indiaItems.map((i) => String(i.symbol));
    const [sparklineMap, enrichedDetails] = await Promise.all([
      getYahooSparklinesMap(symbols),
      Promise.all(indiaItems.map((item) => getUnifiedStockDetails(String(item.symbol)))),
    ]);

    return indiaItems.map((item, idx) => {
      const sym = String(item.symbol);
      const inferred = detectMarketMeta(sym);
      const details = enrichedDetails[idx];
      const market = (item.market as 'IN' | 'US') || details?.market || inferred.market;
      const currency = (item.currency as 'INR' | 'USD') || details?.currency || inferred.currency;
      const exchange = String(item.exchange || details?.exchange || inferred.exchange);

      const priceFormatted =
        typeof details?.currentPrice === 'number'
          ? formatCurrencyValue(details.currentPrice, currency)
          : 'N/A';
      const changeFormatted =
        typeof details?.changePercent === 'number'
          ? formatChangePercent(details.changePercent) || '0.00%'
          : 'N/A';

      const fallbackSparkline =
        typeof details?.prevClose === 'number' && typeof details?.currentPrice === 'number'
          ? [details.prevClose, details.open ?? details.prevClose, details.currentPrice]
          : [];

      return {
        userId: String(item.userId),
        symbol: sym,
        company: details?.companyName || String(item.company),
        market,
        exchange,
        currency,
        addedAt: new Date(item.addedAt),
        currentPrice: details?.currentPrice,
        changePercent: details?.changePercent,
        priceFormatted,
        changeFormatted,
        marketCap:
          typeof details?.marketCap === 'number'
            ? formatMarketCapByCurrency(details.marketCap, currency)
            : 'N/A',
        peRatio:
          typeof details?.peRatio === 'number' ? details.peRatio.toFixed(2) : 'N/A',
        sparkline: sparklineMap[sym] || fallbackSparkline,
      };
    });
  } catch (err) {
    console.error('getWatchlistWithData error:', err);
    return [];
  }
}
