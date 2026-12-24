'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { connectToDatabase } from '@/database/mongoose';
import { PortfolioHolding } from '@/database/models/portfolio.model';
import { auth } from '@/lib/better-auth/auth';
import { getUnifiedStockDetails } from '@/lib/market-data';
import { detectMarketMeta } from '@/lib/market-data/utils';

export interface PortfolioHoldingDTO {
  symbol: string;
  company: string;
  market: 'IN' | 'US';
  exchange: string;
  currency: 'INR' | 'USD';
  shares: number;
  avgBuyPrice: number;
  currentPrice: number;
  changePercent: number;
  investedValue: number;
  currentValue: number;
  totalPnl: number;
  totalPnlPercent: number;
  dayPnl: number;
}

export interface CurrencyPortfolioTotals {
  currency: 'INR' | 'USD';
  totalInvested: number;
  totalCurrentValue: number;
  totalPnl: number;
  totalPnlPercent: number;
  totalDayPnl: number;
  holdingsCount: number;
}

export interface PortfolioSummaryDTO {
  holdings: PortfolioHoldingDTO[];
  inTotals: CurrencyPortfolioTotals;
  usTotals: CurrencyPortfolioTotals;
  // Backwards-compatible aggregate for single-market views
  totalInvested: number;
  totalCurrentValue: number;
  totalPnl: number;
  totalPnlPercent: number;
  totalDayPnl: number;
}

function sumByCurrency(
  holdings: PortfolioHoldingDTO[],
  currency: 'INR' | 'USD'
): CurrencyPortfolioTotals {
  const list = holdings.filter((h) => h.currency === currency);
  const totalInvested = list.reduce((s, h) => s + h.investedValue, 0);
  const totalCurrentValue = list.reduce((s, h) => s + h.currentValue, 0);
  const totalPnl = totalCurrentValue - totalInvested;
  const totalPnlPercent = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;
  const totalDayPnl = list.reduce((s, h) => s + h.dayPnl, 0);
  return {
    currency,
    totalInvested,
    totalCurrentValue,
    totalPnl,
    totalPnlPercent,
    totalDayPnl,
    holdingsCount: list.length,
  };
}

async function getCurrentUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id || null;
}

export async function getUserPortfolio(): Promise<PortfolioSummaryDTO> {
  const emptyTotals = (currency: 'INR' | 'USD'): CurrencyPortfolioTotals => ({
    currency,
    totalInvested: 0,
    totalCurrentValue: 0,
    totalPnl: 0,
    totalPnlPercent: 0,
    totalDayPnl: 0,
    holdingsCount: 0,
  });

  const empty: PortfolioSummaryDTO = {
    holdings: [],
    inTotals: emptyTotals('INR'),
    usTotals: emptyTotals('USD'),
    totalInvested: 0,
    totalCurrentValue: 0,
    totalPnl: 0,
    totalPnlPercent: 0,
    totalDayPnl: 0,
  };

  try {
    const userId = await getCurrentUserId();
    if (!userId) return empty;

    await connectToDatabase();
    const docs = await PortfolioHolding.find({ userId }).sort({ addedAt: -1 }).lean();
    if (!docs.length) return empty;
    const indiaDocs = docs.filter((doc) => {
      const symbol = String(doc.symbol).toUpperCase();
      return String(doc.market || '').toUpperCase() === 'IN' ||
        symbol.endsWith('.NS') ||
        symbol.endsWith('.BO');
    });
    if (!indiaDocs.length) return empty;

    const enriched = await Promise.all(
      indiaDocs.map(async (doc) => {
        const symbol = String(doc.symbol);
        const inferred = detectMarketMeta(symbol);
        const shares = Number(doc.shares);
        const avgBuyPrice = Number(doc.avgBuyPrice);
        const details = await getUnifiedStockDetails(symbol);
        const market = (doc.market as 'IN' | 'US') || details.market || inferred.market;
        const currency = (doc.currency as 'INR' | 'USD') || details.currency || inferred.currency;
        const exchange = String(doc.exchange || details.exchange || inferred.exchange);

        const currentPrice = details.currentPrice ?? avgBuyPrice;
        const changePercent = details.changePercent ?? 0;
        const changePerShare = details.change ?? 0;

        const investedValue = shares * avgBuyPrice;
        const currentValue = shares * currentPrice;
        const totalPnl = currentValue - investedValue;
        const totalPnlPercent = investedValue > 0 ? (totalPnl / investedValue) * 100 : 0;
        const dayPnl = shares * changePerShare;

        return {
          symbol,
          company: details.companyName || String(doc.company),
          market,
          exchange,
          currency,
          shares,
          avgBuyPrice,
          currentPrice,
          changePercent,
          investedValue,
          currentValue,
          totalPnl,
          totalPnlPercent,
          dayPnl,
        } satisfies PortfolioHoldingDTO;
      })
    );

    const inTotals = sumByCurrency(enriched, 'INR');
    const usTotals = sumByCurrency(enriched, 'USD');
    const primary = inTotals.holdingsCount > 0 ? inTotals : usTotals;

    return {
      holdings: enriched,
      inTotals,
      usTotals,
      totalInvested: primary.totalInvested,
      totalCurrentValue: primary.totalCurrentValue,
      totalPnl: primary.totalPnl,
      totalPnlPercent: primary.totalPnlPercent,
      totalDayPnl: primary.totalDayPnl,
    };
  } catch (err) {
    console.error('getUserPortfolio error:', err);
    return empty;
  }
}

export async function upsertPortfolioHoldingAction(input: {
  symbol: string;
  company?: string;
  shares: number;
  avgBuyPrice: number;
}): Promise<{ success: boolean; error?: string }> {
  const meta = detectMarketMeta(input.symbol);
  const shares = Number(input.shares);
  const avgBuyPrice = Number(input.avgBuyPrice);

  if (!meta.symbol) return { success: false, error: 'Stock symbol is required.' };
  if (!Number.isFinite(shares) || shares <= 0) {
    return { success: false, error: 'Shares must be greater than 0.' };
  }
  if (!Number.isFinite(avgBuyPrice) || avgBuyPrice < 0) {
    return { success: false, error: 'Buy price must be 0 or greater.' };
  }

  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, error: 'Please sign in first.' };

    await connectToDatabase();
    const details = await getUnifiedStockDetails(meta.symbol);
    const company = input.company?.trim() || details.companyName || meta.ticker;

    await PortfolioHolding.findOneAndUpdate(
      { userId, symbol: meta.symbol },
      {
        $set: {
          company,
          market: meta.market,
          exchange: details.exchange || meta.exchange,
          currency: meta.currency,
          shares,
          avgBuyPrice,
        },
        $setOnInsert: { addedAt: new Date() },
      },
      { upsert: true, new: true }
    );

    revalidatePath('/portfolio');
    revalidatePath('/markets/india');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('upsertPortfolioHoldingAction error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save holding.',
    };
  }
}

export async function deletePortfolioHoldingAction(
  symbol: string
): Promise<{ success: boolean; error?: string }> {
  const meta = detectMarketMeta(symbol);
  if (!meta.symbol) return { success: false, error: 'Invalid symbol.' };

  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, error: 'Please sign in first.' };

    await connectToDatabase();
    await PortfolioHolding.deleteOne({ userId, symbol: meta.symbol });

    revalidatePath('/portfolio');
    revalidatePath('/markets/india');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('deletePortfolioHoldingAction error:', err);
    return { success: false, error: 'Failed to remove holding.' };
  }
}
