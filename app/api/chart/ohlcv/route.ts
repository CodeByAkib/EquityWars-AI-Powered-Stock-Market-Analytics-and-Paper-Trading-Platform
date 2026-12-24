import { NextRequest, NextResponse } from 'next/server';
import { getOhlcvChartData, type ChartTimeframe } from '@/lib/market-data/chart-service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get('symbol')?.trim();
  const timeframe = (searchParams.get('timeframe')?.trim() || '15m') as ChartTimeframe;
  const beforeParam = searchParams.get('before');
  const before = beforeParam ? Number(beforeParam) : undefined;
  const live = searchParams.get('live') === '1';
  const delta = searchParams.get('delta') === '1';

  if (!symbol) {
    return NextResponse.json({ error: 'Missing symbol parameter' }, { status: 400 });
  }

  try {
    const data = await getOhlcvChartData(
      symbol,
      timeframe,
      before && Number.isFinite(before) ? before : undefined,
      live,
      delta
    );
    if (!data) {
      return NextResponse.json(
        { error: `No chart data available for ${symbol}` },
        { status: 404 }
      );
    }
    return NextResponse.json(data, {
      headers: live || delta ? { 'Cache-Control': 'no-store, no-cache, must-revalidate' } : undefined,
    });
  } catch (err) {
    console.warn('OHLCV API error:', err);
    return NextResponse.json(
      { error: 'Failed to fetch market chart data' },
      { status: 502 }
    );
  }
}
