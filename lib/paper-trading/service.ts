import { connectToDatabase } from '@/database/mongoose';
import {
  PaperTradingAccount,
  PaperTradingOrder,
  PaperTradingPosition,
  PaperTradingResetLog,
  PaperTradingTransaction,
  PortfolioSnapshot,
  type PaperCurrency,
  type PaperMarket,
  type PaperTradingAccountDoc,
} from '@/database/models/paper-trading.model';
import type { UnifiedStockDetails } from '@/lib/market-data/types';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import {
  detectPaperMarketMeta,
  getPaperMarketStatuses,
  getPaperStockQuote,
  type PaperMarketStatuses,
} from '@/lib/paper-trading/market-quotes';
import {
  calculateSimulatedCharges,
  fromMinorUnits,
  INITIAL_VIRTUAL_CAPITAL_MINOR,
  toMinorUnits,
} from '@/lib/paper-trading/charges';
import {
  computeGrossAmountMinor,
  computeRealizedPnlMinor,
  computeUnrealizedPnlMinor,
  computeWeightedAvgBuyMinor,
  evaluateOrderExecution,
  isQuoteFresh,
  validateOrderInputs,
  type PaperOrderSide,
  type PaperOrderStatus,
  type PaperOrderType,
} from '@/lib/paper-trading/engine';

const ORDER_RATE_WINDOW_MS = 30_000;
const ORDER_RATE_MAX_REQUESTS = 20;
const userOrderRateBuckets = new Map<string, number[]>();

export function assertOrderRateLimit(userId: string): { ok: true } | { ok: false; error: string } {
  const now = Date.now();
  const prev = userOrderRateBuckets.get(userId) || [];
  const recent = prev.filter((ts) => now - ts < ORDER_RATE_WINDOW_MS);
  if (recent.length >= ORDER_RATE_MAX_REQUESTS) {
    return { ok: false, error: 'Too many order requests. Please wait a few seconds.' };
  }
  recent.push(now);
  userOrderRateBuckets.set(userId, recent);
  return { ok: true };
}

function makeOrderCode(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export interface PaperMarketSummaryDTO {
  market: PaperMarket;
  currency: PaperCurrency;
  initialCapital: number;
  availableCash: number;
  reservedCash: number;
  investedAmount: number;
  holdingsValue: number;
  totalPortfolioValue: number;
  unrealizedPnl: number;
  realizedPnl: number;
  totalPnl: number;
  dayPnl: number;
  overallReturnPercent: number;
  openPositionsCount: number;
}

export interface PaperPositionDTO {
  id: string;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  sector: string;
  quantity: number;
  reservedQuantity: number;
  availableToSell: number;
  avgBuyPrice: number;
  currentPrice: number;
  dayChangePercent: number;
  investedAmount: number;
  currentValue: number;
  unrealizedPnl: number;
  returnPercent: number;
  dayPnl: number;
  quoteTimestamp: string;
  isStaleQuote: boolean;
}

export interface PaperOrderDTO {
  id: string;
  orderNumber: string;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  side: PaperOrderSide;
  orderType: PaperOrderType;
  quantity: number;
  filledQuantity: number;
  orderPrice?: number;
  executionPrice?: number;
  estimatedCharges: number;
  status: PaperOrderStatus;
  statusReason?: string;
  createdAt: string;
  executedAt?: string;
}

export interface PaperTransactionDTO {
  id: string;
  transactionNumber: string;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  side: PaperOrderSide;
  orderType: PaperOrderType;
  quantity: number;
  executionPrice: number;
  grossAmount: number;
  charges: number;
  netAmount: number;
  realizedPnl?: number;
  executedAt: string;
}

export interface PortfolioSnapshotDTO {
  timestamp: string;
  market: PaperMarket;
  totalValue: number;
  invested: number;
  cash: number;
  totalPnl: number;
}

export interface PaperAccountDTO {
  id: string;
  displayName: string;
  preferredMarket: PaperMarket;
  strictMarketHours: boolean;
  currentEpoch: number;
  createdAt: string;
}

export interface PaperTradingDashboardDTO {
  hasAccount: boolean;
  account: PaperAccountDTO | null;
  summary: PaperMarketSummaryDTO;
  positions: PaperPositionDTO[];
  recentOrders: PaperOrderDTO[];
  recentTransactions: PaperTransactionDTO[];
  snapshots: PortfolioSnapshotDTO[];
  marketStatuses: PaperMarketStatuses;
}

export interface MarketTradeStatsDTO {
  market: PaperMarket;
  currency: PaperCurrency;
  totalTrades: number;
  buyTrades: number;
  sellTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRatePercent: number;
  avgProfitPerWin: number;
  avgLossPerLoss: number;
  totalChargesPaid: number;
  bestStock: { symbol: string; pnl: number; returnPercent: number } | null;
  worstStock: { symbol: string; pnl: number; returnPercent: number } | null;
}

export interface PaperAnalyticsDTO {
  hasAccount: boolean;
  account: PaperAccountDTO | null;
  summary: PaperMarketSummaryDTO;
  snapshots: PortfolioSnapshotDTO[];
  stats: MarketTradeStatsDTO;
  recentTrades: PaperTransactionDTO[];
  chargesBreakdown: {
    brokerage: number;
    stt: number;
    exchange: number;
    sebi: number;
    stampDuty: number;
    gst: number;
  };
  assetAllocation: Array<{
    symbol: string;
    market: PaperMarket;
    currency: PaperCurrency;
    value: number;
    percent: number;
  }>;
  sectorAllocation: Array<{
    sector: string;
    market: PaperMarket;
    value: number;
    percent: number;
  }>;
}

function serializeAccount(doc: PaperTradingAccountDoc | Record<string, unknown>): PaperAccountDTO {
  const d = doc as PaperTradingAccountDoc;
  return {
    id: String(d._id),
    displayName: String(d.displayName || 'Trader'),
    preferredMarket: 'IN',
    strictMarketHours: Boolean(d.strictMarketHours ?? true),
    currentEpoch: Number(d.currentEpoch || 1),
    createdAt: new Date(d.createdAt).toISOString(),
  };
}

export async function createPaperTradingAccountForUser(input: {
  userId: string;
  displayName: string;
  preferredMarket?: PaperMarket;
  strictMarketHours?: boolean;
}): Promise<{ success: boolean; error?: string; account?: PaperAccountDTO }> {
  await connectToDatabase();
  const existing = await PaperTradingAccount.findOne({ userId: input.userId }).lean();
  if (existing) {
    return { success: false, error: 'Virtual trading account already exists for your profile.' };
  }

  const now = new Date();
  const safeName = (input.displayName || 'Trader').trim().slice(0, 48) || 'Trader';

  const account = await PaperTradingAccount.create({
    userId: input.userId,
    displayName: safeName,
    preferredMarket: 'IN',
    strictMarketHours: input.strictMarketHours ?? true,
    currentEpoch: 1,
    inInitialCapitalMinor: INITIAL_VIRTUAL_CAPITAL_MINOR,
    inCashMinor: INITIAL_VIRTUAL_CAPITAL_MINOR,
    inReservedCashMinor: 0,
    inRealizedPnlMinor: 0,
    createdAt: now,
    updatedAt: now,
  });

  await PortfolioSnapshot.create({
    userId: input.userId,
    accountId: account._id,
    accountEpoch: 1,
    market: 'IN',
    currency: 'INR',
    cashMinor: INITIAL_VIRTUAL_CAPITAL_MINOR,
    investedMinor: 0,
    holdingsValueMinor: 0,
    totalEquityMinor: INITIAL_VIRTUAL_CAPITAL_MINOR,
    realizedPnlMinor: 0,
    unrealizedPnlMinor: 0,
    timestamp: now,
  });

  return { success: true, account: serializeAccount(account) };
}

export async function updatePaperAccountPreferencesForUser(input: {
  userId: string;
  strictMarketHours?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  await connectToDatabase();
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof input.strictMarketHours === 'boolean') {
    update.strictMarketHours = input.strictMarketHours;
  }

  const res = await PaperTradingAccount.findOneAndUpdate(
    { userId: input.userId },
    { $set: update },
    { new: true }
  );
  if (!res) return { success: false, error: 'Virtual trading account not found.' };
  return { success: true };
}

interface QuoteMapValue {
  details: UnifiedStockDetails;
  fetchedAtMs: number;
  isStaleFallback: boolean;
}

async function fetchQuotesMap(symbols: string[]): Promise<Map<string, QuoteMapValue>> {
  const unique = Array.from(new Set(symbols.map((s) => s.toUpperCase())));
  const entries = await Promise.all(
    unique.map(async (sym) => {
      try {
        const res = await getPaperStockQuote(sym);
        return [sym, res] as const;
      } catch {
        return [sym, null] as const;
      }
    })
  );
  const map = new Map<string, QuoteMapValue>();
  for (const [sym, q] of entries) {
    if (q) map.set(sym, q);
  }
  return map;
}

async function recordSnapshotsForAccount(account: PaperTradingAccountDoc) {
  const positions = await PaperTradingPosition.find({
    userId: account.userId,
    accountEpoch: account.currentEpoch,
    market: 'IN',
    quantity: { $gt: 0 },
  }).lean();

  const quotes = positions.length
    ? await fetchQuotesMap(positions.map((p) => String(p.symbol)))
    : new Map<string, QuoteMapValue>();

  const now = new Date();
  const cashMinor = account.inCashMinor + account.inReservedCashMinor;
  const realizedPnlMinor = account.inRealizedPnlMinor;

  let investedMinor = 0;
  let holdingsValueMinor = 0;
  let unrealizedPnlMinor = 0;

  for (const pos of positions) {
    const q = Number(pos.quantity);
    const avgMinor = Number(pos.avgBuyPriceMinor);
    const ltpMinor = toMinorUnits(quotes.get(pos.symbol)?.details.currentPrice ?? avgMinor / 100);
    investedMinor += Math.round(avgMinor * q);
    holdingsValueMinor += Math.round(ltpMinor * q);
    unrealizedPnlMinor += computeUnrealizedPnlMinor(ltpMinor, avgMinor, q);
  }

  await PortfolioSnapshot.create({
    userId: account.userId,
    accountId: account._id,
    accountEpoch: account.currentEpoch,
    market: 'IN',
    currency: 'INR',
    cashMinor,
    investedMinor,
    holdingsValueMinor,
    totalEquityMinor: cashMinor + holdingsValueMinor,
    realizedPnlMinor,
    unrealizedPnlMinor,
    timestamp: now,
  });
}

function getCashField(): 'inCashMinor' {
  return 'inCashMinor';
}
function getReservedCashField(): 'inReservedCashMinor' {
  return 'inReservedCashMinor';
}
function getRealizedField(): 'inRealizedPnlMinor' {
  return 'inRealizedPnlMinor';
}

function serializeOrder(doc: Record<string, unknown> | { _id: unknown }): PaperOrderDTO {
  const o = doc as Record<string, unknown>;
  return {
    id: String(o._id),
    orderNumber: String(o.orderNumber),
    symbol: String(o.symbol),
    companyName: String(o.companyName),
    market: (o.market as PaperMarket) || 'IN',
    exchange: String(o.exchange || 'NSE'),
    currency: (o.currency as PaperCurrency) || 'INR',
    side: o.side as PaperOrderSide,
    orderType: o.orderType as PaperOrderType,
    quantity: Number(o.quantity ?? 0),
    filledQuantity: Number(o.filledQuantity ?? 0),
    orderPrice:
      typeof o.limitPriceMinor === 'number'
        ? fromMinorUnits(o.limitPriceMinor)
        : typeof o.stopPriceMinor === 'number'
          ? fromMinorUnits(o.stopPriceMinor)
          : undefined,
    executionPrice:
      typeof o.executionPriceMinor === 'number'
        ? fromMinorUnits(o.executionPriceMinor)
        : undefined,
    estimatedCharges: fromMinorUnits(Number(o.estimatedChargesMinor ?? 0)),
    status: o.status as PaperOrderStatus,
    statusReason: typeof o.statusReason === 'string' ? o.statusReason : undefined,
    createdAt: new Date(String(o.createdAt)).toISOString(),
    executedAt: o.executedAt ? new Date(String(o.executedAt)).toISOString() : undefined,
  };
}

function serializeTransaction(doc: Record<string, unknown> | { _id: unknown }): PaperTransactionDTO {
  const t = doc as Record<string, unknown>;
  return {
    id: String(t._id),
    transactionNumber: String(t.transactionNumber),
    symbol: String(t.symbol),
    companyName: String(t.companyName),
    market: (t.market as PaperMarket) || 'IN',
    exchange: String(t.exchange || 'NSE'),
    currency: (t.currency as PaperCurrency) || 'INR',
    side: t.side as PaperOrderSide,
    orderType: t.orderType as PaperOrderType,
    quantity: Number(t.quantity ?? 0),
    executionPrice: fromMinorUnits(Number(t.executionPriceMinor ?? 0)),
    grossAmount: fromMinorUnits(Number(t.grossAmountMinor ?? 0)),
    charges: fromMinorUnits(Number(t.chargesMinor ?? 0)),
    netAmount: fromMinorUnits(Number(t.netAmountMinor ?? 0)),
    realizedPnl:
      typeof t.realizedPnlMinor === 'number' ? fromMinorUnits(t.realizedPnlMinor) : undefined,
    executedAt: new Date(String(t.executedAt)).toISOString(),
  };
}

async function applyImmediateBuyFill(params: {
  account: PaperTradingAccountDoc;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  sector: string;
  quantity: number;
  orderType: PaperOrderType;
  executionPriceMinor: number;
  limitPriceMinor?: number;
  stopPriceMinor?: number;
  idempotencyKey?: string;
  quoteTimestamp: Date;
}): Promise<{ success: true; order: PaperOrderDTO } | { success: false; error: string }> {
  const {
    account,
    symbol,
    companyName,
    market,
    exchange,
    currency,
    sector,
    quantity,
    orderType,
    executionPriceMinor,
    limitPriceMinor,
    stopPriceMinor,
    idempotencyKey,
    quoteTimestamp,
  } = params;

  const grossMinor = computeGrossAmountMinor(executionPriceMinor, quantity);
  const charges = calculateSimulatedCharges({
    market,
    exchange,
    side: 'BUY',
    quantity,
    grossAmountMinor: grossMinor,
  });
  const totalDebitMinor = grossMinor + charges.totalMinor;
  const cashField = getCashField();

  const debitedAccount = await PaperTradingAccount.findOneAndUpdate(
    {
      _id: account._id,
      userId: account.userId,
      currentEpoch: account.currentEpoch,
      [cashField]: { $gte: totalDebitMinor },
    },
    {
      $inc: { [cashField]: -totalDebitMinor },
      $set: { updatedAt: new Date() },
    },
    { new: true }
  );

  if (!debitedAccount) {
    const avail = Number(account[cashField] ?? 0);
    await PaperTradingOrder.create({
      userId: account.userId,
      accountId: account._id,
      accountEpoch: account.currentEpoch,
      orderNumber: makeOrderCode('ORD'),
      ...(idempotencyKey ? { idempotencyKey } : {}),
      symbol,
      companyName,
      market,
      exchange,
      currency,
      side: 'BUY',
      orderType,
      quantity,
      filledQuantity: 0,
      limitPriceMinor,
      stopPriceMinor,
      reservedAmountMinor: 0,
      estimatedChargesMinor: charges.totalMinor,
      status: 'REJECTED',
      statusReason: `Insufficient ${currency} cash balance.`,
      quoteTimestamp,
      createdAt: new Date(),
    });
    return {
      success: false,
      error: `Insufficient ${currency} virtual balance. Available: ${formatCurrencyValue(
        fromMinorUnits(avail),
        currency
      )}, Required (incl. simulated charges): ${formatCurrencyValue(
        fromMinorUnits(totalDebitMinor),
        currency
      )}.`,
    };
  }

  const now = new Date();
  const order = await PaperTradingOrder.create({
    userId: account.userId,
    accountId: account._id,
    accountEpoch: account.currentEpoch,
    orderNumber: makeOrderCode('ORD'),
    ...(idempotencyKey ? { idempotencyKey } : {}),
    symbol,
    companyName,
    market,
    exchange,
    currency,
    side: 'BUY',
    orderType,
    quantity,
    filledQuantity: quantity,
    limitPriceMinor,
    stopPriceMinor,
    executionPriceMinor,
    reservedAmountMinor: 0,
    estimatedChargesMinor: charges.totalMinor,
    status: 'EXECUTED',
    statusReason: 'Executed at simulated market price.',
    quoteTimestamp,
    createdAt: now,
    executedAt: now,
  });

  const existingPos = await PaperTradingPosition.findOne({
    userId: account.userId,
    accountEpoch: account.currentEpoch,
    symbol,
  });

  if (existingPos) {
    const prevQty = Number(existingPos.quantity);
    const prevAvgMinor = Number(existingPos.avgBuyPriceMinor);
    const nextQty = Number((prevQty + quantity).toFixed(4));
    const nextAvgMinor = computeWeightedAvgBuyMinor(prevQty, prevAvgMinor, quantity, executionPriceMinor);
    existingPos.quantity = nextQty;
    existingPos.avgBuyPriceMinor = nextAvgMinor;
    existingPos.investedMinor = Math.round(nextAvgMinor * nextQty);
    existingPos.companyName = companyName;
    existingPos.sector = sector || existingPos.sector;
    existingPos.updatedAt = now;
    await existingPos.save();
  } else {
    await PaperTradingPosition.create({
      userId: account.userId,
      accountId: account._id,
      accountEpoch: account.currentEpoch,
      symbol,
      companyName,
      market,
      exchange,
      currency,
      sector: sector || 'General',
      quantity,
      reservedQuantity: 0,
      avgBuyPriceMinor: executionPriceMinor,
      investedMinor: grossMinor,
      realizedPnlMinor: 0,
      openedAt: now,
      updatedAt: now,
    });
  }

  await PaperTradingTransaction.create({
    userId: account.userId,
    accountId: account._id,
    accountEpoch: account.currentEpoch,
    orderId: order._id,
    transactionNumber: makeOrderCode('TXN'),
    symbol,
    companyName,
    market,
    exchange,
    currency,
    side: 'BUY',
    orderType,
    quantity,
    executionPriceMinor,
    grossAmountMinor: grossMinor,
    chargesMinor: charges.totalMinor,
    chargesBreakdown: {
      brokerageMinor: charges.brokerageMinor,
      sttMinor: charges.sttMinor,
      exchangeMinor: charges.exchangeMinor,
      sebiMinor: charges.sebiMinor,
      stampDutyMinor: charges.stampDutyMinor,
      gstMinor: charges.gstMinor,
      regulatoryMinor: charges.regulatoryMinor,
    },
    netAmountMinor: totalDebitMinor,
    executedAt: now,
  });

  await recordSnapshotsForAccount(debitedAccount);
  return { success: true, order: serializeOrder(order) };
}

async function applyImmediateSellFill(params: {
  account: PaperTradingAccountDoc;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  quantity: number;
  orderType: PaperOrderType;
  executionPriceMinor: number;
  limitPriceMinor?: number;
  stopPriceMinor?: number;
  idempotencyKey?: string;
  quoteTimestamp: Date;
}): Promise<{ success: true; order: PaperOrderDTO } | { success: false; error: string }> {
  const {
    account,
    symbol,
    companyName,
    market,
    exchange,
    currency,
    quantity,
    orderType,
    executionPriceMinor,
    limitPriceMinor,
    stopPriceMinor,
    idempotencyKey,
    quoteTimestamp,
  } = params;

  const pos = await PaperTradingPosition.findOne({
    userId: account.userId,
    accountEpoch: account.currentEpoch,
    symbol,
  });

  const availableShares = pos ? Number((pos.quantity - pos.reservedQuantity).toFixed(4)) : 0;
  if (!pos || availableShares < quantity - 1e-6) {
    return {
      success: false,
      error: `Insufficient available shares to sell ${symbol}. Available: ${availableShares}.`,
    };
  }

  const decrementedPos = await PaperTradingPosition.findOneAndUpdate(
    {
      _id: pos._id,
      userId: account.userId,
      accountEpoch: account.currentEpoch,
      $expr: { $gte: [{ $subtract: ['$quantity', '$reservedQuantity'] }, quantity - 1e-6] },
    },
    {
      $inc: { quantity: -quantity },
      $set: { updatedAt: new Date() },
    },
    { new: true }
  );

  if (!decrementedPos) {
    return {
      success: false,
      error: `Insufficient available shares to sell ${symbol}.`,
    };
  }

  const grossMinor = computeGrossAmountMinor(executionPriceMinor, quantity);
  const charges = calculateSimulatedCharges({
    market,
    exchange,
    side: 'SELL',
    quantity,
    grossAmountMinor: grossMinor,
  });
  const netCreditMinor = Math.max(0, grossMinor - charges.totalMinor);
  const avgBuyMinor = Number(decrementedPos.avgBuyPriceMinor);
  const realizedPnlMinor = computeRealizedPnlMinor(
    executionPriceMinor,
    avgBuyMinor,
    quantity,
    charges.totalMinor
  );

  const remainingQty = Number(Math.max(0, decrementedPos.quantity).toFixed(4));
  if (remainingQty <= 0.0001 && decrementedPos.reservedQuantity <= 0.0001) {
    await PaperTradingPosition.deleteOne({ _id: decrementedPos._id });
  } else {
    decrementedPos.quantity = remainingQty;
    decrementedPos.investedMinor = Math.round(avgBuyMinor * remainingQty);
    decrementedPos.realizedPnlMinor = Number(decrementedPos.realizedPnlMinor || 0) + realizedPnlMinor;
    await decrementedPos.save();
  }

  const cashField = getCashField();
  const realizedField = getRealizedField();
  const updatedAccount = await PaperTradingAccount.findOneAndUpdate(
    { _id: account._id, userId: account.userId },
    {
      $inc: {
        [cashField]: netCreditMinor,
        [realizedField]: realizedPnlMinor,
      },
      $set: { updatedAt: new Date() },
    },
    { new: true }
  );

  const now = new Date();
  const order = await PaperTradingOrder.create({
    userId: account.userId,
    accountId: account._id,
    accountEpoch: account.currentEpoch,
    orderNumber: makeOrderCode('ORD'),
    ...(idempotencyKey ? { idempotencyKey } : {}),
    symbol,
    companyName,
    market,
    exchange,
    currency,
    side: 'SELL',
    orderType,
    quantity,
    filledQuantity: quantity,
    limitPriceMinor,
    stopPriceMinor,
    executionPriceMinor,
    reservedAmountMinor: 0,
    estimatedChargesMinor: charges.totalMinor,
    status: 'EXECUTED',
    statusReason: 'Executed at simulated market price.',
    quoteTimestamp,
    createdAt: now,
    executedAt: now,
  });

  await PaperTradingTransaction.create({
    userId: account.userId,
    accountId: account._id,
    accountEpoch: account.currentEpoch,
    orderId: order._id,
    transactionNumber: makeOrderCode('TXN'),
    symbol,
    companyName,
    market,
    exchange,
    currency,
    side: 'SELL',
    orderType,
    quantity,
    executionPriceMinor,
    grossAmountMinor: grossMinor,
    chargesMinor: charges.totalMinor,
    chargesBreakdown: {
      brokerageMinor: charges.brokerageMinor,
      sttMinor: charges.sttMinor,
      exchangeMinor: charges.exchangeMinor,
      sebiMinor: charges.sebiMinor,
      stampDutyMinor: charges.stampDutyMinor,
      gstMinor: charges.gstMinor,
      regulatoryMinor: charges.regulatoryMinor,
    },
    netAmountMinor: netCreditMinor,
    realizedPnlMinor,
    executedAt: now,
  });

  if (updatedAccount) {
    await recordSnapshotsForAccount(updatedAccount);
  }
  return { success: true, order: serializeOrder(order) };
}

export async function placePaperOrderForUser(
  userId: string,
  raw: {
    symbol: string;
    side: string;
    orderType: string;
    quantity: number;
    limitPrice?: number;
    stopPrice?: number;
    idempotencyKey?: string;
  }
): Promise<{ success: boolean; duplicate?: boolean; error?: string; order?: PaperOrderDTO }> {
  const rate = assertOrderRateLimit(userId);
  if (!rate.ok) return { success: false, error: rate.error };

  const validated = validateOrderInputs(raw);
  if (!validated.ok) return { success: false, error: validated.error };
  const { symbol, side, orderType, quantity, limitPriceMinor, stopPriceMinor } = validated.value;

  await connectToDatabase();
  const account = await PaperTradingAccount.findOne({ userId });
  if (!account) {
    return { success: false, error: 'Please create a virtual trading account first.' };
  }

  const idem = raw.idempotencyKey?.trim() || undefined;
  if (idem) {
    const dupOrder = await PaperTradingOrder.findOne({ userId, idempotencyKey: idem }).lean();
    if (dupOrder) {
      return { success: true, duplicate: true, order: serializeOrder(dupOrder) };
    }
  }

  if (/^(US:|NASDAQ:|NYSE:)/i.test(raw.symbol)) {
    return {
      success: false,
      error: 'Only Indian NSE/BSE stocks (INR) are supported in EquityWars.',
    };
  }

  const inferred = detectPaperMarketMeta(symbol);
  const { details, fetchedAtMs, isStaleFallback } = await getPaperStockQuote(inferred.symbol);
  const currentPriceMajor = details.currentPrice;

  if (typeof currentPriceMajor !== 'number' || !Number.isFinite(currentPriceMajor) || currentPriceMajor <= 0) {
    return {
      success: false,
      error: `Live market price is currently unavailable for ${inferred.symbol}. Order rejected to prevent inaccurate execution.`,
    };
  }

  const market = 'IN' as const;
  const currency = 'INR' as const;
  const exchange = details.exchange || inferred.exchange;
  const companyName = details.companyName || inferred.ticker;
  const sector = details.industry || 'General';
  const ltpMinor = toMinorUnits(currentPriceMajor);
  const quoteTimestamp = new Date(fetchedAtMs);
  const now = new Date();

  const statuses = getPaperMarketStatuses();
  const isMarketOpen = statuses.india.isOpen;

  if (account.strictMarketHours && (isStaleFallback || !isQuoteFresh(fetchedAtMs, Date.now(), isMarketOpen))) {
    return { success: false, error: `Quote data for ${inferred.symbol} is stale. Order rejected.` };
  }

  const decision = evaluateOrderExecution({
    orderType,
    side,
    ltpMinor,
    limitPriceMinor,
    stopPriceMinor,
    isMarketOpen,
    strictMarketHours: account.strictMarketHours,
  });

  if (decision.shouldExecute && decision.executionPriceMinor) {
    if (side === 'BUY') {
      return applyImmediateBuyFill({
        account,
        symbol: inferred.symbol,
        companyName,
        market,
        exchange,
        currency,
        sector,
        quantity,
        orderType,
        executionPriceMinor: decision.executionPriceMinor,
        limitPriceMinor,
        stopPriceMinor,
        idempotencyKey: idem,
        quoteTimestamp,
      });
    }
    return applyImmediateSellFill({
      account,
      symbol: inferred.symbol,
      companyName,
      market,
      exchange,
      currency,
      quantity,
      orderType,
      executionPriceMinor: decision.executionPriceMinor,
      limitPriceMinor,
      stopPriceMinor,
      idempotencyKey: idem,
      quoteTimestamp,
    });
  }

  if (side === 'BUY') {
    const reservePriceMinor = limitPriceMinor ?? stopPriceMinor ?? ltpMinor;
    const estGrossMinor = computeGrossAmountMinor(reservePriceMinor, quantity);
    const estCharges = calculateSimulatedCharges({
      market,
      exchange,
      side: 'BUY',
      quantity,
      grossAmountMinor: estGrossMinor,
    });
    const reserveTotalMinor = estGrossMinor + estCharges.totalMinor;
    const cashField = getCashField();
    const reservedField = getReservedCashField();

    const lockedAccount = await PaperTradingAccount.findOneAndUpdate(
      {
        _id: account._id,
        userId,
        currentEpoch: account.currentEpoch,
        [cashField]: { $gte: reserveTotalMinor },
      },
      {
        $inc: {
          [cashField]: -reserveTotalMinor,
          [reservedField]: reserveTotalMinor,
        },
        $set: { updatedAt: now },
      },
      { new: true }
    );

    if (!lockedAccount) {
      return {
        success: false,
        error: `Insufficient ${currency} virtual balance to place pending order.`,
      };
    }

    const order = await PaperTradingOrder.create({
      userId,
      accountId: account._id,
      accountEpoch: account.currentEpoch,
      orderNumber: makeOrderCode('ORD'),
      ...(idem ? { idempotencyKey: idem } : {}),
      symbol: inferred.symbol,
      companyName,
      market,
      exchange,
      currency,
      side: 'BUY',
      orderType,
      quantity,
      filledQuantity: 0,
      limitPriceMinor,
      stopPriceMinor,
      reservedAmountMinor: reserveTotalMinor,
      estimatedChargesMinor: estCharges.totalMinor,
      status: 'PENDING',
      statusReason: decision.reason,
      quoteTimestamp,
      createdAt: now,
    });

    return { success: true, order: serializeOrder(order) };
  }

  const reservedPos = await PaperTradingPosition.findOneAndUpdate(
    {
      userId,
      accountEpoch: account.currentEpoch,
      symbol: inferred.symbol,
      $expr: { $gte: [{ $subtract: ['$quantity', '$reservedQuantity'] }, quantity - 1e-6] },
    },
    {
      $inc: { reservedQuantity: quantity },
      $set: { updatedAt: now },
    },
    { new: true }
  );

  if (!reservedPos) {
    return {
      success: false,
      error: `Insufficient available shares of ${inferred.symbol} to place SELL order.`,
    };
  }

  const sellEstPrice = limitPriceMinor ?? stopPriceMinor ?? ltpMinor;
  const sellEstGross = computeGrossAmountMinor(sellEstPrice, quantity);
  const estCharges = calculateSimulatedCharges({
    market,
    exchange,
    side: 'SELL',
    quantity,
    grossAmountMinor: sellEstGross,
  });

  const order = await PaperTradingOrder.create({
    userId,
    accountId: account._id,
    accountEpoch: account.currentEpoch,
    orderNumber: makeOrderCode('ORD'),
    ...(idem ? { idempotencyKey: idem } : {}),
    symbol: inferred.symbol,
    companyName,
    market,
    exchange,
    currency,
    side: 'SELL',
    orderType,
    quantity,
    filledQuantity: 0,
    limitPriceMinor,
    stopPriceMinor,
    reservedAmountMinor: 0,
    estimatedChargesMinor: estCharges.totalMinor,
    status: 'PENDING',
    statusReason: decision.reason,
    quoteTimestamp,
    createdAt: now,
  });

  return { success: true, order: serializeOrder(order) };
}

export async function cancelPaperOrderForUser(
  userId: string,
  orderId: string
): Promise<{ success: boolean; error?: string }> {
  await connectToDatabase();
  const cancelledOrder = await PaperTradingOrder.findOneAndUpdate(
    { _id: orderId, userId, status: 'PENDING' },
    {
      $set: {
        status: 'CANCELLED',
        statusReason: 'Cancelled by user.',
        cancelledAt: new Date(),
      },
    },
    { new: true }
  );

  if (!cancelledOrder) {
    return { success: false, error: 'Order not found or is no longer eligible to cancel.' };
  }

  if (cancelledOrder.side === 'BUY' && cancelledOrder.reservedAmountMinor > 0) {
    const cashField = getCashField();
    const reservedField = getReservedCashField();
    await PaperTradingAccount.findOneAndUpdate(
      { _id: cancelledOrder.accountId, userId },
      {
        $inc: {
          [cashField]: cancelledOrder.reservedAmountMinor,
          [reservedField]: -cancelledOrder.reservedAmountMinor,
        },
        $set: { updatedAt: new Date() },
      }
    );
  } else if (cancelledOrder.side === 'SELL') {
    await PaperTradingPosition.findOneAndUpdate(
      {
        userId,
        accountEpoch: cancelledOrder.accountEpoch,
        symbol: cancelledOrder.symbol,
        reservedQuantity: { $gte: cancelledOrder.quantity - 1e-6 },
      },
      {
        $inc: { reservedQuantity: -cancelledOrder.quantity },
        $set: { updatedAt: new Date() },
      }
    );
  }

  return { success: true };
}

export async function processPendingPaperOrders(targetUserId?: string): Promise<{
  checked: number;
  executed: number;
}> {
  await connectToDatabase();
  const query: Record<string, unknown> = { status: 'PENDING' };
  if (targetUserId) query.userId = targetUserId;

  const pendingOrders = await PaperTradingOrder.find(query).sort({ createdAt: 1 }).limit(100);
  if (!pendingOrders.length) return { checked: 0, executed: 0 };

  const statuses = getPaperMarketStatuses();
  const quotes = await fetchQuotesMap(pendingOrders.map((o) => String(o.symbol)));
  let executedCount = 0;

  for (const ord of pendingOrders) {
    const account = await PaperTradingAccount.findById(ord.accountId);
    if (!account || account.currentEpoch !== ord.accountEpoch) continue;

    const quote = quotes.get(ord.symbol);
    const details = quote?.details;
    if (!details?.currentPrice || details.currentPrice <= 0) continue;

    const isMarketOpen = statuses.india.isOpen;
    if (account.strictMarketHours && quote?.isStaleFallback) continue;

    const ltpMinor = toMinorUnits(details.currentPrice);
    const decision = evaluateOrderExecution({
      orderType: ord.orderType,
      side: ord.side,
      ltpMinor,
      limitPriceMinor: ord.limitPriceMinor,
      stopPriceMinor: ord.stopPriceMinor,
      isMarketOpen,
      strictMarketHours: account.strictMarketHours,
    });

    if (!decision.shouldExecute || !decision.executionPriceMinor) continue;

    const execMinor = decision.executionPriceMinor;
    const now = new Date();
    const claimed = await PaperTradingOrder.findOneAndUpdate(
      { _id: ord._id, status: 'PENDING' },
      {
        $set: {
          status: 'EXECUTED',
          executedAt: now,
          executionPriceMinor: execMinor,
          filledQuantity: ord.quantity,
          statusReason: decision.reason,
        },
      },
      { new: true }
    );
    if (!claimed) continue;

    if (claimed.side === 'BUY') {
      const grossMinor = computeGrossAmountMinor(execMinor, claimed.quantity);
      const charges = calculateSimulatedCharges({
        market: claimed.market,
        exchange: claimed.exchange,
        side: 'BUY',
        quantity: claimed.quantity,
        grossAmountMinor: grossMinor,
      });
      const actualDebitMinor = grossMinor + charges.totalMinor;
      const reservedMinor = claimed.reservedAmountMinor;
      const diffMinor = actualDebitMinor - reservedMinor;
      const cashField = getCashField();
      const reservedField = getReservedCashField();

      if (diffMinor <= 0) {
        await PaperTradingAccount.findOneAndUpdate(
          { _id: account._id },
          {
            $inc: {
              [reservedField]: -reservedMinor,
              [cashField]: Math.abs(diffMinor),
            },
            $set: { updatedAt: now },
          }
        );
      } else {
        const covered = await PaperTradingAccount.findOneAndUpdate(
          { _id: account._id, [cashField]: { $gte: diffMinor } },
          {
            $inc: {
              [reservedField]: -reservedMinor,
              [cashField]: -diffMinor,
            },
            $set: { updatedAt: now },
          },
          { new: true }
        );
        if (!covered) {
          await PaperTradingOrder.updateOne(
            { _id: claimed._id },
            {
              $set: {
                status: 'REJECTED',
                filledQuantity: 0,
                statusReason: 'Execution total exceeded reserved virtual funds.',
              },
            }
          );
          await PaperTradingAccount.updateOne(
            { _id: account._id },
            { $inc: { [reservedField]: -reservedMinor, [cashField]: reservedMinor } }
          );
          continue;
        }
      }

      const existingPos = await PaperTradingPosition.findOne({
        userId: account.userId,
        accountEpoch: account.currentEpoch,
        symbol: claimed.symbol,
      });
      if (existingPos) {
        const prevQty = Number(existingPos.quantity);
        const prevAvg = Number(existingPos.avgBuyPriceMinor);
        const nextQty = Number((prevQty + claimed.quantity).toFixed(4));
        const nextAvg = computeWeightedAvgBuyMinor(prevQty, prevAvg, claimed.quantity, execMinor);
        existingPos.quantity = nextQty;
        existingPos.avgBuyPriceMinor = nextAvg;
        existingPos.investedMinor = Math.round(nextAvg * nextQty);
        existingPos.updatedAt = now;
        await existingPos.save();
      } else {
        await PaperTradingPosition.create({
          userId: account.userId,
          accountId: account._id,
          accountEpoch: account.currentEpoch,
          symbol: claimed.symbol,
          companyName: claimed.companyName,
          market: claimed.market,
          exchange: claimed.exchange,
          currency: claimed.currency,
          sector: details.industry || 'General',
          quantity: claimed.quantity,
          reservedQuantity: 0,
          avgBuyPriceMinor: execMinor,
          investedMinor: grossMinor,
          realizedPnlMinor: 0,
          openedAt: now,
          updatedAt: now,
        });
      }

      await PaperTradingTransaction.create({
        userId: account.userId,
        accountId: account._id,
        accountEpoch: account.currentEpoch,
        orderId: claimed._id,
        transactionNumber: makeOrderCode('TXN'),
        symbol: claimed.symbol,
        companyName: claimed.companyName,
        market: claimed.market,
        exchange: claimed.exchange,
        currency: claimed.currency,
        side: 'BUY',
        orderType: claimed.orderType,
        quantity: claimed.quantity,
        executionPriceMinor: execMinor,
        grossAmountMinor: grossMinor,
        chargesMinor: charges.totalMinor,
        chargesBreakdown: {
          brokerageMinor: charges.brokerageMinor,
          sttMinor: charges.sttMinor,
          exchangeMinor: charges.exchangeMinor,
          sebiMinor: charges.sebiMinor,
          stampDutyMinor: charges.stampDutyMinor,
          gstMinor: charges.gstMinor,
          regulatoryMinor: charges.regulatoryMinor,
        },
        netAmountMinor: actualDebitMinor,
        executedAt: now,
      });

      const refreshedAcc = await PaperTradingAccount.findById(account._id);
      if (refreshedAcc) await recordSnapshotsForAccount(refreshedAcc);
      executedCount++;
      continue;
    }

    const pos = await PaperTradingPosition.findOne({
      userId: account.userId,
      accountEpoch: account.currentEpoch,
      symbol: claimed.symbol,
    });
    if (!pos || pos.quantity < claimed.quantity - 1e-6) {
      await PaperTradingOrder.updateOne(
        { _id: claimed._id },
        {
          $set: {
            status: 'REJECTED',
            filledQuantity: 0,
            statusReason: 'Position insufficient at execution time.',
          },
        }
      );
      continue;
    }

    const grossMinor = computeGrossAmountMinor(execMinor, claimed.quantity);
    const charges = calculateSimulatedCharges({
      market: claimed.market,
      exchange: claimed.exchange,
      side: 'SELL',
      quantity: claimed.quantity,
      grossAmountMinor: grossMinor,
    });
    const netCreditMinor = Math.max(0, grossMinor - charges.totalMinor);
    const avgBuyMinor = Number(pos.avgBuyPriceMinor);
    const realizedPnlMinor = computeRealizedPnlMinor(
      execMinor,
      avgBuyMinor,
      claimed.quantity,
      charges.totalMinor
    );

    const remainingQty = Number(Math.max(0, pos.quantity - claimed.quantity).toFixed(4));
    const remainingReserved = Number(Math.max(0, pos.reservedQuantity - claimed.quantity).toFixed(4));
    if (remainingQty <= 0.0001 && remainingReserved <= 0.0001) {
      await PaperTradingPosition.deleteOne({ _id: pos._id });
    } else {
      pos.quantity = remainingQty;
      pos.reservedQuantity = remainingReserved;
      pos.investedMinor = Math.round(avgBuyMinor * remainingQty);
      pos.realizedPnlMinor = Number(pos.realizedPnlMinor || 0) + realizedPnlMinor;
      pos.updatedAt = now;
      await pos.save();
    }

    const cashField = getCashField();
    const realizedField = getRealizedField();
    const updatedAcc = await PaperTradingAccount.findOneAndUpdate(
      { _id: account._id },
      {
        $inc: { [cashField]: netCreditMinor, [realizedField]: realizedPnlMinor },
        $set: { updatedAt: now },
      },
      { new: true }
    );

    await PaperTradingTransaction.create({
      userId: account.userId,
      accountId: account._id,
      accountEpoch: account.currentEpoch,
      orderId: claimed._id,
      transactionNumber: makeOrderCode('TXN'),
      symbol: claimed.symbol,
      companyName: claimed.companyName,
      market: claimed.market,
      exchange: claimed.exchange,
      currency: claimed.currency,
      side: 'SELL',
      orderType: claimed.orderType,
      quantity: claimed.quantity,
      executionPriceMinor: execMinor,
      grossAmountMinor: grossMinor,
      chargesMinor: charges.totalMinor,
      chargesBreakdown: {
        brokerageMinor: charges.brokerageMinor,
        sttMinor: charges.sttMinor,
        exchangeMinor: charges.exchangeMinor,
        sebiMinor: charges.sebiMinor,
        stampDutyMinor: charges.stampDutyMinor,
        gstMinor: charges.gstMinor,
        regulatoryMinor: charges.regulatoryMinor,
      },
      netAmountMinor: netCreditMinor,
      realizedPnlMinor,
      executedAt: now,
    });

    if (updatedAcc) await recordSnapshotsForAccount(updatedAcc);
    executedCount++;
  }

  return { checked: pendingOrders.length, executed: executedCount };
}

export async function resetPaperTradingAccountForUser(
  userId: string,
  reason = 'Manual account reset'
): Promise<{ success: boolean; error?: string }> {
  await connectToDatabase();
  const account = await PaperTradingAccount.findOne({ userId });
  if (!account) return { success: false, error: 'Virtual trading account not found.' };

  const previousEpoch = account.currentEpoch;
  const openPositions = await PaperTradingPosition.find({ userId, accountEpoch: previousEpoch }).lean();
  const quotes = openPositions.length
    ? await fetchQuotesMap(openPositions.map((p) => String(p.symbol)))
    : new Map<string, QuoteMapValue>();

  let inHoldingsMinor = 0;
  for (const pos of openPositions) {
    const ltpMinor = toMinorUnits(
      quotes.get(pos.symbol)?.details.currentPrice ?? Number(pos.avgBuyPriceMinor) / 100
    );
    const val = Math.round(ltpMinor * Number(pos.quantity));
    if (pos.market === 'IN') inHoldingsMinor += val;
  }

  const cancelledRes = await PaperTradingOrder.updateMany(
    { userId, accountEpoch: previousEpoch, status: 'PENDING' },
    {
      $set: {
        status: 'CANCELLED',
        statusReason: 'Cancelled due to account reset.',
        cancelledAt: new Date(),
      },
    }
  );

  await PaperTradingResetLog.create({
    userId,
    accountId: account._id,
    previousEpoch,
    inFinalEquityMinor: account.inCashMinor + account.inReservedCashMinor + inHoldingsMinor,
    inRealizedPnlMinor: account.inRealizedPnlMinor,
    closedPositionsCount: openPositions.length,
    cancelledOrdersCount: cancelledRes.modifiedCount ?? 0,
    reason,
    resetAt: new Date(),
  });

  await PaperTradingPosition.deleteMany({ userId, accountEpoch: previousEpoch });

  const nextEpoch = previousEpoch + 1;
  const now = new Date();
  const resetAccount = await PaperTradingAccount.findOneAndUpdate(
    { _id: account._id, userId },
    {
      $set: {
        currentEpoch: nextEpoch,
        inInitialCapitalMinor: INITIAL_VIRTUAL_CAPITAL_MINOR,
        inCashMinor: INITIAL_VIRTUAL_CAPITAL_MINOR,
        inReservedCashMinor: 0,
        inRealizedPnlMinor: 0,
        updatedAt: now,
      },
    },
    { new: true }
  );

  if (resetAccount) {
    await PortfolioSnapshot.create({
      userId,
      accountId: resetAccount._id,
      accountEpoch: nextEpoch,
      market: 'IN',
      currency: 'INR',
      cashMinor: INITIAL_VIRTUAL_CAPITAL_MINOR,
      investedMinor: 0,
      holdingsValueMinor: 0,
      totalEquityMinor: INITIAL_VIRTUAL_CAPITAL_MINOR,
      realizedPnlMinor: 0,
      unrealizedPnlMinor: 0,
      timestamp: now,
    });
  }

  return { success: true };
}

function emptyMarketSummary(): PaperMarketSummaryDTO {
  return {
    market: 'IN',
    currency: 'INR',
    initialCapital: fromMinorUnits(INITIAL_VIRTUAL_CAPITAL_MINOR),
    availableCash: fromMinorUnits(INITIAL_VIRTUAL_CAPITAL_MINOR),
    reservedCash: 0,
    investedAmount: 0,
    holdingsValue: 0,
    totalPortfolioValue: fromMinorUnits(INITIAL_VIRTUAL_CAPITAL_MINOR),
    unrealizedPnl: 0,
    realizedPnl: 0,
    totalPnl: 0,
    dayPnl: 0,
    overallReturnPercent: 0,
    openPositionsCount: 0,
  };
}

function emptyTradeStats(): MarketTradeStatsDTO {
  return {
    market: 'IN',
    currency: 'INR',
    totalTrades: 0,
    buyTrades: 0,
    sellTrades: 0,
    winningTrades: 0,
    losingTrades: 0,
    winRatePercent: 0,
    avgProfitPerWin: 0,
    avgLossPerLoss: 0,
    totalChargesPaid: 0,
    bestStock: null,
    worstStock: null,
  };
}

async function processPendingOrdersSafe(userId: string) {
  try {
    await processPendingPaperOrders(userId);
  } catch (err) {
    console.error('processPendingOrdersSafe error:', err);
  }
}

async function buildAccountSummaryAndPositions(account: PaperTradingAccountDoc) {
  const rawPositions = await PaperTradingPosition.find({
    userId: account.userId,
    accountEpoch: account.currentEpoch,
    market: 'IN',
    quantity: { $gt: 0 },
  })
    .sort({ openedAt: -1 })
    .lean();

  const quotes = rawPositions.length
    ? await fetchQuotesMap(rawPositions.map((p) => String(p.symbol)))
    : new Map<string, QuoteMapValue>();

  const positions: PaperPositionDTO[] = rawPositions.map((p) => {
    const qty = Number(p.quantity);
    const reservedQty = Number(p.reservedQuantity ?? 0);
    const avgMinor = Number(p.avgBuyPriceMinor);
    const quote = quotes.get(p.symbol);
    const details = quote?.details;
    const ltpMajor = details?.currentPrice ?? fromMinorUnits(avgMinor);
    const ltpMinor = toMinorUnits(ltpMajor);
    const dayChangePct = details?.changePercent ?? 0;
    const dayChangeMajor = details?.change ?? 0;

    const investedMinor = Math.round(avgMinor * qty);
    const currentValueMinor = Math.round(ltpMinor * qty);
    const unrealizedPnlMinor = computeUnrealizedPnlMinor(ltpMinor, avgMinor, qty);
    const returnPercent = investedMinor > 0 ? (unrealizedPnlMinor / investedMinor) * 100 : 0;

    return {
      id: String(p._id),
      symbol: String(p.symbol),
      companyName: details?.companyName || String(p.companyName),
      market: p.market as PaperMarket,
      exchange: String(p.exchange),
      currency: p.currency as PaperCurrency,
      sector: String(details?.industry || p.sector || 'General'),
      quantity: qty,
      reservedQuantity: reservedQty,
      availableToSell: Number(Math.max(0, qty - reservedQty).toFixed(4)),
      avgBuyPrice: fromMinorUnits(avgMinor),
      currentPrice: fromMinorUnits(ltpMinor),
      dayChangePercent: dayChangePct,
      investedAmount: fromMinorUnits(investedMinor),
      currentValue: fromMinorUnits(currentValueMinor),
      unrealizedPnl: fromMinorUnits(unrealizedPnlMinor),
      returnPercent: Number(returnPercent.toFixed(2)),
      dayPnl: Number((dayChangeMajor * qty).toFixed(2)),
      quoteTimestamp: new Date(quote?.fetchedAtMs ?? Date.now()).toISOString(),
      isStaleQuote: Boolean(quote?.isStaleFallback ?? !details?.currentPrice),
    };
  });

  const initialMinor = account.inInitialCapitalMinor;
  const availCashMinor = account.inCashMinor;
  const reservedCashMinor = account.inReservedCashMinor;
  const realizedPnlMinor = account.inRealizedPnlMinor;

  const investedMinor = positions.reduce((s, p) => s + toMinorUnits(p.investedAmount), 0);
  const holdingsValueMinor = positions.reduce((s, p) => s + toMinorUnits(p.currentValue), 0);
  const unrealizedPnlMinor = positions.reduce((s, p) => s + toMinorUnits(p.unrealizedPnl), 0);
  const totalPortfolioMinor = availCashMinor + reservedCashMinor + holdingsValueMinor;
  const totalPnlMinor = totalPortfolioMinor - initialMinor;
  const overallReturnPercent =
    initialMinor > 0 ? Number(((totalPnlMinor / initialMinor) * 100).toFixed(2)) : 0;
  const dayPnl = Number(positions.reduce((s, p) => s + p.dayPnl, 0).toFixed(2));

  const summary: PaperMarketSummaryDTO = {
    market: 'IN',
    currency: 'INR',
    initialCapital: fromMinorUnits(initialMinor),
    availableCash: fromMinorUnits(availCashMinor),
    reservedCash: fromMinorUnits(reservedCashMinor),
    investedAmount: fromMinorUnits(investedMinor),
    holdingsValue: fromMinorUnits(holdingsValueMinor),
    totalPortfolioValue: fromMinorUnits(totalPortfolioMinor),
    unrealizedPnl: fromMinorUnits(unrealizedPnlMinor),
    realizedPnl: fromMinorUnits(realizedPnlMinor),
    totalPnl: fromMinorUnits(totalPnlMinor),
    dayPnl,
    overallReturnPercent,
    openPositionsCount: positions.length,
  };

  return {
    positions,
    summary,
  };
}

export async function getPaperTradingDashboardData(userId: string): Promise<PaperTradingDashboardDTO> {
  await connectToDatabase();
  const statuses = getPaperMarketStatuses();
  const account = await PaperTradingAccount.findOne({ userId });

  if (!account) {
    return {
      hasAccount: false,
      account: null,
      summary: emptyMarketSummary(),
      positions: [],
      recentOrders: [],
      recentTransactions: [],
      snapshots: [],
      marketStatuses: statuses,
    };
  }

  await processPendingOrdersSafe(userId);
  const freshAccount = (await PaperTradingAccount.findById(account._id)) || account;

  const [{ positions, summary }, orders, txns, snapshotDocs] = await Promise.all([
    buildAccountSummaryAndPositions(freshAccount),
    PaperTradingOrder.find({ userId, accountEpoch: freshAccount.currentEpoch, market: 'IN' })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean(),
    PaperTradingTransaction.find({ userId, accountEpoch: freshAccount.currentEpoch, market: 'IN' })
      .sort({ executedAt: -1 })
      .limit(12)
      .lean(),
    PortfolioSnapshot.find({ userId, accountEpoch: freshAccount.currentEpoch, market: 'IN' })
      .sort({ timestamp: 1 })
      .limit(200)
      .lean(),
  ]);

  const snapshots: PortfolioSnapshotDTO[] = snapshotDocs.map((s) => ({
    timestamp: new Date(s.timestamp).toISOString(),
    market: 'IN',
    totalValue: fromMinorUnits(s.totalEquityMinor),
    invested: fromMinorUnits(s.investedMinor),
    cash: fromMinorUnits(s.cashMinor),
    totalPnl: fromMinorUnits(s.totalEquityMinor - freshAccount.inInitialCapitalMinor),
  }));

  const liveTimestamp = new Date().toISOString();
  const lastSnap = snapshots[snapshots.length - 1];
  if (
    !lastSnap ||
    lastSnap.totalValue !== summary.totalPortfolioValue ||
    Date.now() - new Date(lastSnap.timestamp).getTime() > 15_000
  ) {
    snapshots.push({
      timestamp: liveTimestamp,
      market: 'IN',
      totalValue: summary.totalPortfolioValue,
      invested: summary.investedAmount,
      cash: summary.availableCash + summary.reservedCash,
      totalPnl: summary.totalPnl,
    });
  }

  return {
    hasAccount: true,
    account: serializeAccount(freshAccount),
    summary,
    positions,
    recentOrders: orders.map((o) => serializeOrder(o)),
    recentTransactions: txns.map((t) => serializeTransaction(t)),
    snapshots,
    marketStatuses: statuses,
  };
}

export async function getPaperTradingOrdersList(userId: string): Promise<{
  hasAccount: boolean;
  account: PaperAccountDTO | null;
  orders: PaperOrderDTO[];
}> {
  await connectToDatabase();
  const account = await PaperTradingAccount.findOne({ userId });
  if (!account) return { hasAccount: false, account: null, orders: [] };

  await processPendingOrdersSafe(userId);
  const docs = await PaperTradingOrder.find({
    userId,
    accountEpoch: account.currentEpoch,
    market: 'IN',
  })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  return {
    hasAccount: true,
    account: serializeAccount(account),
    orders: docs.map((o) => serializeOrder(o)),
  };
}

export async function getPaperTradingTransactionsList(userId: string): Promise<{
  hasAccount: boolean;
  account: PaperAccountDTO | null;
  transactions: PaperTransactionDTO[];
}> {
  await connectToDatabase();
  const account = await PaperTradingAccount.findOne({ userId }).lean();
  if (!account) return { hasAccount: false, account: null, transactions: [] };

  const docs = await PaperTradingTransaction.find({
    userId,
    accountEpoch: account.currentEpoch,
    market: 'IN',
  })
    .sort({ executedAt: -1 })
    .limit(500)
    .lean();

  return {
    hasAccount: true,
    account: serializeAccount(account),
    transactions: docs.map((t) => serializeTransaction(t)),
  };
}

export async function getPaperTradingAnalyticsData(userId: string): Promise<PaperAnalyticsDTO> {
  await connectToDatabase();
  const account = await PaperTradingAccount.findOne({ userId });
  if (!account) {
    return {
      hasAccount: false,
      account: null,
      summary: emptyMarketSummary(),
      snapshots: [],
      stats: emptyTradeStats(),
      recentTrades: [],
      chargesBreakdown: {
        brokerage: 0,
        stt: 0,
        exchange: 0,
        sebi: 0,
        stampDuty: 0,
        gst: 0,
      },
      assetAllocation: [],
      sectorAllocation: [],
    };
  }

  const [{ positions, summary }, txns, snapshotDocs] = await Promise.all([
    buildAccountSummaryAndPositions(account),
    PaperTradingTransaction.find({ userId, accountEpoch: account.currentEpoch, market: 'IN' })
      .sort({ executedAt: 1 })
      .lean(),
    PortfolioSnapshot.find({ userId, accountEpoch: account.currentEpoch, market: 'IN' })
      .sort({ timestamp: 1 })
      .limit(300)
      .lean(),
  ]);

  const buys = txns.filter((t) => t.side === 'BUY');
  const sells = txns.filter((t) => t.side === 'SELL');
  const wins = sells.filter((t) => (t.realizedPnlMinor ?? 0) > 0);
  const losses = sells.filter((t) => (t.realizedPnlMinor ?? 0) < 0);

  const winSumMinor = wins.reduce((s, t) => s + Number(t.realizedPnlMinor ?? 0), 0);
  const lossSumMinor = losses.reduce((s, t) => s + Number(t.realizedPnlMinor ?? 0), 0);
  const totalChargesMinor = txns.reduce((s, t) => s + Number(t.chargesMinor ?? 0), 0);

  const sortedPos = [...positions].sort((a, b) => b.unrealizedPnl - a.unrealizedPnl);
  const bestPos = sortedPos[0];
  const worstPos = sortedPos[sortedPos.length - 1];

  const stats: MarketTradeStatsDTO = {
    market: 'IN',
    currency: 'INR',
    totalTrades: txns.length,
    buyTrades: buys.length,
    sellTrades: sells.length,
    winningTrades: wins.length,
    losingTrades: losses.length,
    winRatePercent:
      wins.length + losses.length > 0
        ? Number(((wins.length / (wins.length + losses.length)) * 100).toFixed(1))
        : 0,
    avgProfitPerWin: wins.length ? fromMinorUnits(Math.round(winSumMinor / wins.length)) : 0,
    avgLossPerLoss: losses.length ? fromMinorUnits(Math.round(lossSumMinor / losses.length)) : 0,
    totalChargesPaid: fromMinorUnits(totalChargesMinor),
    bestStock: bestPos
      ? { symbol: bestPos.symbol, pnl: bestPos.unrealizedPnl, returnPercent: bestPos.returnPercent }
      : null,
    worstStock: worstPos
      ? { symbol: worstPos.symbol, pnl: worstPos.unrealizedPnl, returnPercent: worstPos.returnPercent }
      : null,
  };

  const assetAllocation: PaperAnalyticsDTO['assetAllocation'] = [];
  const sectorMap = new Map<string, number>();
  const totalHoldings = positions.reduce((s, p) => s + p.currentValue, 0);

  for (const p of positions) {
    assetAllocation.push({
      symbol: p.symbol,
      market: 'IN',
      currency: 'INR',
      value: p.currentValue,
      percent: totalHoldings > 0 ? Number(((p.currentValue / totalHoldings) * 100).toFixed(1)) : 0,
    });
    const prev = sectorMap.get(p.sector) ?? 0;
    sectorMap.set(p.sector, prev + p.currentValue);
  }

  const sectorAllocation: PaperAnalyticsDTO['sectorAllocation'] = Array.from(sectorMap.entries()).map(
    ([sector, value]) => ({
      sector: sector || 'General',
      market: 'IN',
      value: Number(value.toFixed(2)),
      percent: summary.holdingsValue > 0 ? Number(((value / summary.holdingsValue) * 100).toFixed(1)) : 0,
    })
  );

  const snapshots: PortfolioSnapshotDTO[] = snapshotDocs.map((s) => ({
    timestamp: new Date(s.timestamp).toISOString(),
    market: 'IN',
    totalValue: fromMinorUnits(s.totalEquityMinor),
    invested: fromMinorUnits(s.investedMinor),
    cash: fromMinorUnits(s.cashMinor),
    totalPnl: fromMinorUnits(s.totalEquityMinor - account.inInitialCapitalMinor),
  }));

  const liveTs = new Date().toISOString();
  const lastAnalyticsSnap = snapshots[snapshots.length - 1];
  if (
    !lastAnalyticsSnap ||
    lastAnalyticsSnap.totalValue !== summary.totalPortfolioValue ||
    Date.now() - new Date(lastAnalyticsSnap.timestamp).getTime() > 15_000
  ) {
    snapshots.push({
      timestamp: liveTs,
      market: 'IN',
      totalValue: summary.totalPortfolioValue,
      invested: summary.investedAmount,
      cash: summary.availableCash + summary.reservedCash,
      totalPnl: summary.totalPnl,
    });
  }

  const chargesTotals = txns.reduce(
    (acc, t) => {
      const cb = (t.chargesBreakdown || {}) as Record<string, number>;
      acc.brokerageMinor += Number(cb.brokerageMinor ?? 0);
      acc.sttMinor += Number(cb.sttMinor ?? 0);
      acc.exchangeMinor += Number(cb.exchangeMinor ?? 0);
      acc.sebiMinor += Number(cb.sebiMinor ?? 0);
      acc.stampDutyMinor += Number(cb.stampDutyMinor ?? 0);
      acc.gstMinor += Number(cb.gstMinor ?? 0);
      return acc;
    },
    {
      brokerageMinor: 0,
      sttMinor: 0,
      exchangeMinor: 0,
      sebiMinor: 0,
      stampDutyMinor: 0,
      gstMinor: 0,
    }
  );

  return {
    hasAccount: true,
    account: serializeAccount(account),
    summary,
    snapshots,
    stats,
    recentTrades: txns.slice(-20).map((t) => serializeTransaction(t)),
    chargesBreakdown: {
      brokerage: fromMinorUnits(chargesTotals.brokerageMinor),
      stt: fromMinorUnits(chargesTotals.sttMinor),
      exchange: fromMinorUnits(chargesTotals.exchangeMinor),
      sebi: fromMinorUnits(chargesTotals.sebiMinor),
      stampDuty: fromMinorUnits(chargesTotals.stampDutyMinor),
      gst: fromMinorUnits(chargesTotals.gstMinor),
    },
    assetAllocation,
    sectorAllocation,
  };
}
