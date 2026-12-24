import {
  DEFAULT_SIMULATED_SLIPPAGE_BPS,
  computeSlippedExecutionMinor,
  toMinorUnits,
} from '@/lib/paper-trading/charges';

export type PaperOrderSide = 'BUY' | 'SELL';
export type PaperOrderType = 'MARKET' | 'LIMIT' | 'STOP_LOSS';
export type PaperOrderStatus = 'PENDING' | 'EXECUTED' | 'CANCELLED' | 'REJECTED' | 'EXPIRED';

export interface ValidatedOrderInput {
  symbol: string;
  side: PaperOrderSide;
  orderType: PaperOrderType;
  quantity: number;
  limitPriceMinor?: number;
  stopPriceMinor?: number;
}

const VALID_SYMBOL_REGEX = /^[A-Z0-9^._:-]{1,20}$/;

export function validateOrderInputs(raw: {
  symbol: string;
  side: string;
  orderType: string;
  quantity: number;
  limitPrice?: number;
  stopPrice?: number;
}): { ok: true; value: ValidatedOrderInput } | { ok: false; error: string } {
  const symbol = String(raw.symbol || '').trim().toUpperCase();
  if (!symbol || !VALID_SYMBOL_REGEX.test(symbol)) {
    return { ok: false, error: 'Invalid stock symbol.' };
  }

  const side = String(raw.side || '').toUpperCase();
  if (side !== 'BUY' && side !== 'SELL') {
    return { ok: false, error: 'Order side must be BUY or SELL.' };
  }

  const orderType = String(raw.orderType || '').toUpperCase();
  if (orderType !== 'MARKET' && orderType !== 'LIMIT' && orderType !== 'STOP_LOSS') {
    return { ok: false, error: 'Order type must be MARKET, LIMIT, or STOP_LOSS.' };
  }

  const quantity = Number(raw.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000) {
    return { ok: false, error: 'Quantity must be greater than zero.' };
  }

  const roundedQty = Number(quantity.toFixed(4));
  if (Math.abs(roundedQty - quantity) > 1e-6) {
    return { ok: false, error: 'Quantity precision cannot exceed 4 decimal places.' };
  }

  let limitPriceMinor: number | undefined;
  let stopPriceMinor: number | undefined;

  if (orderType === 'LIMIT') {
    const lp = Number(raw.limitPrice);
    if (!Number.isFinite(lp) || lp <= 0) {
      return { ok: false, error: 'Limit orders require a valid positive limit price.' };
    }
    if (Math.abs(Number(lp.toFixed(2)) - lp) > 1e-6) {
      return { ok: false, error: 'Limit price supports up to 2 decimal places.' };
    }
    limitPriceMinor = toMinorUnits(lp);
  }

  if (orderType === 'STOP_LOSS') {
    const sp = Number(raw.stopPrice);
    if (!Number.isFinite(sp) || sp <= 0) {
      return { ok: false, error: 'Stop-Loss orders require a valid positive trigger price.' };
    }
    if (Math.abs(Number(sp.toFixed(2)) - sp) > 1e-6) {
      return { ok: false, error: 'Stop trigger price supports up to 2 decimal places.' };
    }
    stopPriceMinor = toMinorUnits(sp);
  }

  return {
    ok: true,
    value: {
      symbol,
      side,
      orderType,
      quantity: roundedQty,
      limitPriceMinor,
      stopPriceMinor,
    },
  };
}

export function isQuoteFresh(
  quoteTimestampMs: number,
  nowMs: number,
  isMarketOpen: boolean,
  maxAgeMs = 15 * 60 * 1000
): boolean {
  if (!isMarketOpen) return true;
  if (!Number.isFinite(quoteTimestampMs) || quoteTimestampMs <= 0) return false;
  return nowMs - quoteTimestampMs <= maxAgeMs;
}

export function evaluateOrderExecution(params: {
  orderType: PaperOrderType;
  side: PaperOrderSide;
  ltpMinor: number;
  limitPriceMinor?: number;
  stopPriceMinor?: number;
  isMarketOpen: boolean;
  strictMarketHours: boolean;
  slippageBps?: number;
}): { shouldExecute: boolean; executionPriceMinor?: number; reason: string } {
  const {
    orderType,
    side,
    ltpMinor,
    limitPriceMinor,
    stopPriceMinor,
    isMarketOpen,
    strictMarketHours,
    slippageBps = DEFAULT_SIMULATED_SLIPPAGE_BPS,
  } = params;

  if (ltpMinor <= 0) {
    return { shouldExecute: false, reason: 'Waiting for valid market price.' };
  }

  if (strictMarketHours && !isMarketOpen) {
    return {
      shouldExecute: false,
      reason: 'Market is currently closed under Strict Market Hours mode. Queued for open session.',
    };
  }

  if (orderType === 'MARKET') {
    return {
      shouldExecute: true,
      executionPriceMinor: computeSlippedExecutionMinor(ltpMinor, side, slippageBps),
      reason: strictMarketHours
        ? 'Market order executed during active session (incl. simulated slippage).'
        : 'Market order executed in 24×7 Practice Simulation mode (incl. simulated slippage).',
    };
  }

  if (orderType === 'LIMIT') {
    if (!limitPriceMinor || limitPriceMinor <= 0) {
      return { shouldExecute: false, reason: 'Invalid limit price.' };
    }
    if (side === 'BUY') {
      if (ltpMinor <= limitPriceMinor) {
        return {
          shouldExecute: true,
          executionPriceMinor: ltpMinor,
          reason: 'Limit BUY condition satisfied (LTP <= Limit Price).',
        };
      }
      return {
        shouldExecute: false,
        reason: 'Pending: waiting for market price to fall to or below Limit Price.',
      };
    } else {
      if (ltpMinor >= limitPriceMinor) {
        return {
          shouldExecute: true,
          executionPriceMinor: ltpMinor,
          reason: 'Limit SELL condition satisfied (LTP >= Limit Price).',
        };
      }
      return {
        shouldExecute: false,
        reason: 'Pending: waiting for market price to rise to or above Limit Price.',
      };
    }
  }

  // STOP_LOSS order
  if (!stopPriceMinor || stopPriceMinor <= 0) {
    return { shouldExecute: false, reason: 'Invalid stop trigger price.' };
  }

  if (side === 'BUY') {
    if (ltpMinor >= stopPriceMinor) {
      return {
        shouldExecute: true,
        executionPriceMinor: computeSlippedExecutionMinor(ltpMinor, 'BUY', slippageBps),
        reason: 'Stop BUY trigger reached (LTP >= Stop Price).',
      };
    }
    return {
      shouldExecute: false,
      reason: 'Pending: waiting for market price to reach or cross Stop Trigger.',
    };
  } else {
    if (ltpMinor <= stopPriceMinor) {
      return {
        shouldExecute: true,
        executionPriceMinor: computeSlippedExecutionMinor(ltpMinor, 'SELL', slippageBps),
        reason: 'Stop-Loss SELL trigger reached (LTP <= Stop Price).',
      };
    }
    return {
      shouldExecute: false,
      reason: 'Pending: monitoring market price for Stop-Loss trigger.',
    };
  }
}

export function computeGrossAmountMinor(priceMinor: number, quantity: number): number {
  return Math.round(priceMinor * quantity);
}

export function computeWeightedAvgBuyMinor(
  prevQty: number,
  prevAvgMinor: number,
  newQty: number,
  execMinor: number
): number {
  const totalQty = prevQty + newQty;
  if (totalQty <= 0) return 0;
  return Math.round((prevQty * prevAvgMinor + newQty * execMinor) / totalQty);
}

export function computeUnrealizedPnlMinor(
  ltpMinor: number,
  avgBuyMinor: number,
  quantity: number
): number {
  return Math.round((ltpMinor - avgBuyMinor) * quantity);
}

export function computeRealizedPnlMinor(
  sellPriceMinor: number,
  avgBuyMinor: number,
  soldQty: number,
  chargesMinor = 0
): number {
  return Math.round((sellPriceMinor - avgBuyMinor) * soldQty) - Math.round(chargesMinor);
}
