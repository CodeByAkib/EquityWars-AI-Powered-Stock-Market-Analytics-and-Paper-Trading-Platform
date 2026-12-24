import { NextResponse } from 'next/server';
import { getUserAlerts } from '@/lib/actions/alert.actions';
import { getMarketStatuses } from '@/lib/market-hours';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [alerts, statuses] = await Promise.all([
      getUserAlerts(),
      Promise.resolve(getMarketStatuses()),
    ]);

    return NextResponse.json(
      {
        alerts,
        marketStatus: statuses.india,
        updatedAt: new Date().toISOString(),
      },
      {
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
      }
    );
  } catch (err) {
    console.error('GET /api/alerts/live error:', err);
    return NextResponse.json({ error: 'Failed to fetch live alerts' }, { status: 500 });
  }
}
