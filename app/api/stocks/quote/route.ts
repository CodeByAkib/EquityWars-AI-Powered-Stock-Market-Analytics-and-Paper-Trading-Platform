import { NextRequest, NextResponse } from 'next/server';
import { getUnifiedStockDetails } from '@/lib/market-data';
import { getMarketStatuses } from '@/lib/market-hours';
import type { UnifiedStockDetails } from '@/lib/market-data/types';
import type { MarketSessionStatus } from '@/lib/market-hours';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

interface CachedQuoteEntry {
  expiresAt: number;
  payload: {
    details: UnifiedStockDetails;
    marketStatus: MarketSessionStatus;
    updatedAt: string;
  };
}

const microQuoteCache = new Map<string, CachedQuoteEntry>();

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(`quote:${getClientIp(req)}`, 120, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many quote requests. Please slow down.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawSymbol = searchParams.get('symbol')?.trim();

  if (!rawSymbol) {
    return NextResponse.json({ error: 'Missing symbol parameter' }, { status: 400 });
  }

  const key = rawSymbol.toUpperCase();
  const cached = microQuoteCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.payload, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
  }

  try {
    const details = await getUnifiedStockDetails(rawSymbol, { fresh: true });
    const statuses = getMarketStatuses();
    const payload = {
      details,
      marketStatus: statuses.india,
      updatedAt: new Date().toISOString(),
    };

    microQuoteCache.set(key, {
      expiresAt: Date.now() + 2000,
      payload,
    });

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch live quote';
    const status = msg.includes('Only NSE and BSE') ? 400 : 502;
    return NextResponse.json({ error: msg }, { status });
  }
}
