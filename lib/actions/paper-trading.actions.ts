'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { calculateSimulatedCharges, fromMinorUnits, toMinorUnits } from '@/lib/paper-trading/charges';
import type { PaperOrderSide, PaperOrderType } from '@/lib/paper-trading/engine';
import {
  detectPaperMarketMeta,
  getPaperMarketStatuses,
  getPaperStockQuote,
  searchPaperStocks,
} from '@/lib/paper-trading/market-quotes';
import type { PaperCurrency, PaperMarket } from '@/database/models/paper-trading.model';
import {
  cancelPaperOrderForUser,
  createPaperTradingAccountForUser,
  getPaperTradingAnalyticsData,
  getPaperTradingDashboardData,
  getPaperTradingOrdersList,
  getPaperTradingTransactionsList,
  placePaperOrderForUser,
  processPendingPaperOrders,
  resetPaperTradingAccountForUser,
  updatePaperAccountPreferencesForUser,
} from '@/lib/paper-trading/service';

async function getSessionUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;
  return {
    id: session.user.id,
    name: session.user.name || session.user.email?.split('@')[0] || 'Trader',
  };
}

function revalidatePaperPaths(symbol?: string) {
  revalidatePath('/paper-trading');
  revalidatePath('/paper-trading/portfolio');
  revalidatePath('/paper-trading/positions');
  revalidatePath('/paper-trading/orders');
  revalidatePath('/paper-trading/history');
  revalidatePath('/paper-trading/analytics');
  revalidatePath('/watchlist');
  revalidatePath('/markets/india');
  revalidatePath('/profile');
  if (symbol) revalidatePath(`/stocks/${encodeURIComponent(symbol)}`);
}

export async function searchPaperStocksAction(query: string) {
  return searchPaperStocks(query);
}

export async function createPaperAccountAction(input: { strictMarketHours?: boolean }) {
  const user = await getSessionUser();
  if (!user) return { success: false, error: 'Please sign in to create a virtual trading account.' };

  const res = await createPaperTradingAccountForUser({
    userId: user.id,
    displayName: user.name,
    strictMarketHours: input.strictMarketHours ?? true,
  });

  if (res.success) revalidatePaperPaths();
  return res;
}

export async function updatePaperPreferencesAction(input: { strictMarketHours?: boolean }) {
  const user = await getSessionUser();
  if (!user) return { success: false, error: 'Unauthorized' };

  const res = await updatePaperAccountPreferencesForUser({
    userId: user.id,
    strictMarketHours: input.strictMarketHours,
  });
  if (res.success) revalidatePaperPaths();
  return res;
}

export interface PaperOrderPreviewDTO {
  success: boolean;
  error?: string;
  hasAccount: boolean;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  currentPrice: number | null;
  changePercent: number;
  quoteTimestamp: string;
  isStaleQuote: boolean;
  isMarketOpen: boolean;
  marketStatusLabel: string;
  marketStatusDetail: string;
  strictMarketHours: boolean;
  availableCash: number;
  ownedShares: number;
  availableToSell: number;
  avgBuyPrice: number;
  estimatedOrderValue: number;
  estimatedCharges: number;
  chargesBreakdown: {
    brokerage: number;
    stt: number;
    exchange: number;
    sebi: number;
    stampDuty: number;
    gst: number;
  };
  estimatedTotal: number;
  expectedRealizedPnl?: number;
  chargesDisclaimer: string;
}

export async function previewPaperOrderAction(input: {
  symbol: string;
  side: PaperOrderSide;
  orderType: PaperOrderType;
  quantity: number;
  limitPrice?: number;
  stopPrice?: number;
}): Promise<PaperOrderPreviewDTO> {
  const user = await getSessionUser();
  const inferred = detectPaperMarketMeta(input.symbol || 'RELIANCE.NS');
  const statuses = getPaperMarketStatuses();

  if (!user) {
    return {
      success: false,
      error: 'Please sign in to access paper trading.',
      hasAccount: false,
      symbol: inferred.symbol,
      companyName: inferred.ticker,
      market: 'IN',
      exchange: inferred.exchange,
      currency: 'INR',
      currentPrice: null,
      changePercent: 0,
      quoteTimestamp: new Date().toISOString(),
      isStaleQuote: false,
      isMarketOpen: statuses.india.isOpen,
      marketStatusLabel: statuses.india.label,
      marketStatusDetail: statuses.india.detail,
      strictMarketHours: true,
      availableCash: 0,
      ownedShares: 0,
      availableToSell: 0,
      avgBuyPrice: 0,
      estimatedOrderValue: 0,
      estimatedCharges: 0,
      chargesBreakdown: {
        brokerage: 0,
        stt: 0,
        exchange: 0,
        sebi: 0,
        stampDuty: 0,
        gst: 0,
      },
      estimatedTotal: 0,
      chargesDisclaimer: 'Simulated Indian equity charges only.',
    };
  }

  const [quoteRes, dashboard] = await Promise.all([
    getPaperStockQuote(inferred.symbol),
    getPaperTradingDashboardData(user.id),
  ]);

  const { details, fetchedAtMs, isStaleFallback } = quoteRes;
  const qty = Math.max(0, Number(input.quantity) || 0);
  const exchange = details.exchange || inferred.exchange;
  const currentPrice =
    typeof details.currentPrice === 'number' && Number.isFinite(details.currentPrice)
      ? details.currentPrice
      : null;

  const unitPrice =
    input.orderType === 'LIMIT' && input.limitPrice && input.limitPrice > 0
      ? input.limitPrice
      : input.orderType === 'STOP_LOSS' && input.stopPrice && input.stopPrice > 0
        ? input.stopPrice
        : currentPrice ?? 0;

  const grossMinor = toMinorUnits(unitPrice * qty);
  const charges = calculateSimulatedCharges({
    market: 'IN',
    exchange,
    side: input.side,
    quantity: qty,
    grossAmountMinor: grossMinor,
  });

  const pos = dashboard.positions.find((p) => p.symbol === inferred.symbol);
  const availableCash = dashboard.summary.availableCash;

  const estOrderValue = fromMinorUnits(grossMinor);
  const estCharges = fromMinorUnits(charges.totalMinor);
  const estTotal =
    input.side === 'BUY'
      ? fromMinorUnits(grossMinor + charges.totalMinor)
      : fromMinorUnits(Math.max(0, grossMinor - charges.totalMinor));

  const expectedRealizedPnl =
    input.side === 'SELL' && pos && unitPrice > 0 && qty > 0
      ? Number(((unitPrice - pos.avgBuyPrice) * qty - estCharges).toFixed(2))
      : undefined;

  return {
    success: true,
    hasAccount: dashboard.hasAccount,
    symbol: inferred.symbol,
    companyName: details.companyName || inferred.ticker,
    market: 'IN',
    exchange,
    currency: 'INR',
    currentPrice,
    changePercent: details.changePercent ?? 0,
    quoteTimestamp: new Date(fetchedAtMs).toISOString(),
    isStaleQuote: isStaleFallback || !currentPrice,
    isMarketOpen: statuses.india.isOpen,
    marketStatusLabel: statuses.india.label,
    marketStatusDetail: statuses.india.detail,
    strictMarketHours: dashboard.account?.strictMarketHours ?? true,
    availableCash,
    ownedShares: pos?.quantity ?? 0,
    availableToSell: pos?.availableToSell ?? 0,
    avgBuyPrice: pos?.avgBuyPrice ?? 0,
    estimatedOrderValue: estOrderValue,
    estimatedCharges: estCharges,
    chargesBreakdown: {
      brokerage: fromMinorUnits(charges.brokerageMinor),
      stt: fromMinorUnits(charges.sttMinor),
      exchange: fromMinorUnits(charges.exchangeMinor),
      sebi: fromMinorUnits(charges.sebiMinor),
      stampDuty: fromMinorUnits(charges.stampDutyMinor),
      gst: fromMinorUnits(charges.gstMinor),
    },
    estimatedTotal: estTotal,
    expectedRealizedPnl,
    chargesDisclaimer: charges.disclaimer,
  };
}

export async function placePaperOrderAction(input: {
  symbol: string;
  side: PaperOrderSide;
  orderType: PaperOrderType;
  quantity: number;
  limitPrice?: number;
  stopPrice?: number;
  idempotencyKey?: string;
}) {
  const user = await getSessionUser();
  if (!user) return { success: false, error: 'Unauthorized' };

  const res = await placePaperOrderForUser(user.id, input);
  if (res.success) revalidatePaperPaths(input.symbol);
  return res;
}

export async function cancelPaperOrderAction(orderId: string) {
  const user = await getSessionUser();
  if (!user) return { success: false, error: 'Unauthorized' };

  const res = await cancelPaperOrderForUser(user.id, orderId);
  if (res.success) revalidatePaperPaths();
  return res;
}

export async function triggerPendingOrderSweepAction() {
  const user = await getSessionUser();
  if (!user) return { checked: 0, executed: 0 };

  const res = await processPendingPaperOrders(user.id);
  if (res.executed > 0) revalidatePaperPaths();
  return res;
}

export async function resetPaperAccountAction(reason?: string) {
  const user = await getSessionUser();
  if (!user) return { success: false, error: 'Unauthorized' };

  const res = await resetPaperTradingAccountForUser(user.id, reason);
  if (res.success) revalidatePaperPaths();
  return res;
}

export async function getPaperDashboardAction() {
  const user = await getSessionUser();
  if (!user) return null;
  return getPaperTradingDashboardData(user.id);
}

export async function getPaperOrdersAction() {
  const user = await getSessionUser();
  if (!user) return null;
  return getPaperTradingOrdersList(user.id);
}

export async function getPaperTransactionsAction() {
  const user = await getSessionUser();
  if (!user) return null;
  return getPaperTradingTransactionsList(user.id);
}

export async function getPaperAnalyticsAction() {
  const user = await getSessionUser();
  if (!user) return null;
  return getPaperTradingAnalyticsData(user.id);
}
