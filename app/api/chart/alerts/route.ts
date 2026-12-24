import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import { StockPriceAlerts } from '@/database/models/chart.model';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const symbol = new URL(req.url).searchParams.get('symbol')?.trim().toUpperCase();
  await connectToDatabase();

  const query: Record<string, unknown> = { userId: session.user.id };
  if (symbol) query.symbol = symbol;

  const alerts = await StockPriceAlerts.find(query).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ alerts });
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json()) as {
    symbol: string;
    condition: 'crosses_above' | 'crosses_below' | 'reaches' | 'percent_move' | 'indicator';
    targetValue: number;
    indicatorName?: string;
    note?: string;
  };

  if (!body.symbol || !body.condition || typeof body.targetValue !== 'number') {
    return NextResponse.json({ error: 'Missing required alert fields' }, { status: 400 });
  }

  await connectToDatabase();
  const created = await StockPriceAlerts.create({
    userId: session.user.id,
    symbol: body.symbol.trim().toUpperCase(),
    condition: body.condition,
    targetValue: body.targetValue,
    indicatorName: body.indicatorName,
    note: body.note,
    isActive: true,
    isTriggered: false,
  });

  return NextResponse.json({ alert: created.toObject() }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json()) as {
    id: string;
    isActive?: boolean;
    targetValue?: number;
    condition?: string;
    isTriggered?: boolean;
  };

  if (!body.id) {
    return NextResponse.json({ error: 'Missing alert id' }, { status: 400 });
  }

  await connectToDatabase();
  const update: Record<string, unknown> = {};
  if (typeof body.isActive === 'boolean') update.isActive = body.isActive;
  if (typeof body.targetValue === 'number') update.targetValue = body.targetValue;
  if (typeof body.condition === 'string') update.condition = body.condition;
  if (typeof body.isTriggered === 'boolean') {
    update.isTriggered = body.isTriggered;
    if (body.isTriggered) update.triggeredAt = new Date();
  }

  const updated = await StockPriceAlerts.findOneAndUpdate(
    { _id: body.id, userId: session.user.id },
    { $set: update },
    { new: true }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: 'Alert not found' }, { status: 404 });
  }
  return NextResponse.json({ alert: updated });
}

export async function DELETE(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const id = new URL(req.url).searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing alert id' }, { status: 400 });
  }

  await connectToDatabase();
  await StockPriceAlerts.deleteOne({ _id: id, userId: session.user.id });
  return NextResponse.json({ ok: true });
}
