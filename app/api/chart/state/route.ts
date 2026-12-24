import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import {
  UserChartSettings,
  ChartDrawings,
  ChartIndicators,
  StockComparisonPreferences,
  SavedChartLayouts,
} from '@/database/models/chart.model';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const symbol = new URL(req.url).searchParams.get('symbol')?.trim().toUpperCase() || '';
  await connectToDatabase();
  const userId = session.user.id;

  const [settings, drawingsDoc, indicatorsDoc, comparisonsDoc, layouts] = await Promise.all([
    UserChartSettings.findOne({ userId }).lean(),
    symbol ? ChartDrawings.findOne({ userId, symbol }).lean() : null,
    symbol ? ChartIndicators.findOne({ userId, symbol }).lean() : null,
    symbol ? StockComparisonPreferences.findOne({ userId, baseSymbol: symbol }).lean() : null,
    SavedChartLayouts.find({ userId }).sort({ updatedAt: -1 }).lean(),
  ]);

  return NextResponse.json({
    settings: settings ?? null,
    drawings: drawingsDoc?.drawings ?? [],
    indicators: indicatorsDoc?.indicators ?? [],
    comparisons: comparisonsDoc?.comparedSymbols ?? [],
    normalizePercent: comparisonsDoc?.normalizePercent ?? true,
    layouts: layouts ?? [],
  });
}

export async function PUT(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json()) as {
    kind: 'settings' | 'drawings' | 'indicators' | 'comparisons' | 'layout';
    symbol?: string;
    payload: Record<string, unknown>;
  };

  await connectToDatabase();
  const userId = session.user.id;
  const symbol = (body.symbol || '').trim().toUpperCase();

  if (body.kind === 'settings') {
    const updated = await UserChartSettings.findOneAndUpdate(
      { userId },
      { $set: { ...body.payload, userId } },
      { upsert: true, new: true }
    ).lean();
    return NextResponse.json({ settings: updated });
  }

  if (body.kind === 'drawings' && symbol) {
    const updated = await ChartDrawings.findOneAndUpdate(
      { userId, symbol },
      { $set: { drawings: body.payload.drawings ?? [], userId, symbol } },
      { upsert: true, new: true }
    ).lean();
    return NextResponse.json({ drawings: updated?.drawings ?? [] });
  }

  if (body.kind === 'indicators' && symbol) {
    const updated = await ChartIndicators.findOneAndUpdate(
      { userId, symbol },
      { $set: { indicators: body.payload.indicators ?? [], userId, symbol } },
      { upsert: true, new: true }
    ).lean();
    return NextResponse.json({ indicators: updated?.indicators ?? [] });
  }

  if (body.kind === 'comparisons' && symbol) {
    const updated = await StockComparisonPreferences.findOneAndUpdate(
      { userId, baseSymbol: symbol },
      {
        $set: {
          comparedSymbols: body.payload.comparedSymbols ?? [],
          normalizePercent: body.payload.normalizePercent ?? true,
          userId,
          baseSymbol: symbol,
        },
      },
      { upsert: true, new: true }
    ).lean();
    return NextResponse.json({ comparisons: updated?.comparedSymbols ?? [] });
  }

  if (body.kind === 'layout') {
    const name = String(body.payload.name || 'Default').trim();
    const updated = await SavedChartLayouts.findOneAndUpdate(
      { userId, name },
      {
        $set: {
          userId,
          name,
          symbol: symbol || String(body.payload.symbol || 'RELIANCE.NS'),
          timeframe: String(body.payload.timeframe || '15m'),
          chartType: String(body.payload.chartType || 'candlestick'),
          isDefault: Boolean(body.payload.isDefault),
        },
      },
      { upsert: true, new: true }
    ).lean();
    return NextResponse.json({ layout: updated });
  }

  return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
}
