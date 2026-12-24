export const MINOR_PER_MAJOR = 100;

/**
 * Default starting virtual capital for Indian Markets stored in paise:
 * ₹50,000.00 = 5,000,000 paise
 */
export const INITIAL_VIRTUAL_CAPITAL_MINOR = 5_000_000;

/** Configurable simulation slippage in basis points (5 bps = 0.05%) */
export const DEFAULT_SIMULATED_SLIPPAGE_BPS = 5;

export interface SimulatedChargeConfig {
  inBrokerageRateBps: number; // e.g., 3 bps (0.03%) capped at inMaxBrokerageMinor
  inMaxBrokerageMinor: number; // ₹20 = 2000 paise
  inSttRateBps: number; // 10 bps (0.10%) delivery STT
  inNseTxnBps: number; // 0.297 bps (~0.00297%)
  inBseTxnBps: number; // 0.375 bps (~0.00375%)
  inSebiBps: number; // 0.10 bps (₹10/crore)
  inStampDutyBuyBps: number; // 1.5 bps on BUY
  inGstPercent: number; // 18% GST on brokerage + exchange + SEBI
}

export const DEFAULT_SIMULATED_CHARGE_CONFIG: SimulatedChargeConfig = {
  inBrokerageRateBps: 3,
  inMaxBrokerageMinor: 2000,
  inSttRateBps: 10,
  inNseTxnBps: 0.297,
  inBseTxnBps: 0.375,
  inSebiBps: 0.1,
  inStampDutyBuyBps: 1.5,
  inGstPercent: 18,
};

export interface SimulatedChargesBreakdown {
  brokerageMinor: number;
  sttMinor: number;
  exchangeMinor: number;
  sebiMinor: number;
  stampDutyMinor: number;
  gstMinor: number;
  regulatoryMinor: number;
  totalMinor: number;
  isSimulated: true;
  disclaimer: string;
}

export function toMinorUnits(majorAmount: number): number {
  if (!Number.isFinite(majorAmount)) return 0;
  return Math.round(majorAmount * MINOR_PER_MAJOR);
}

export function fromMinorUnits(minorAmount: number): number {
  if (!Number.isFinite(minorAmount)) return 0;
  return Number((minorAmount / MINOR_PER_MAJOR).toFixed(2));
}

export function computeSlippedExecutionMinor(
  ltpMinor: number,
  side: 'BUY' | 'SELL',
  slippageBps = DEFAULT_SIMULATED_SLIPPAGE_BPS
): number {
  if (ltpMinor <= 0) return 0;
  const delta = Math.round((ltpMinor * slippageBps) / 10_000);
  if (side === 'BUY') return ltpMinor + delta;
  return Math.max(1, ltpMinor - delta);
}

export function calculateSimulatedCharges(
  input: {
    market?: 'IN';
    exchange: string;
    side: 'BUY' | 'SELL';
    quantity: number;
    grossAmountMinor: number;
  },
  config: SimulatedChargeConfig = DEFAULT_SIMULATED_CHARGE_CONFIG
): SimulatedChargesBreakdown {
  const gross = Math.max(0, Math.round(input.grossAmountMinor));
  if (gross <= 0 || input.quantity <= 0) {
    return {
      brokerageMinor: 0,
      sttMinor: 0,
      exchangeMinor: 0,
      sebiMinor: 0,
      stampDutyMinor: 0,
      gstMinor: 0,
      regulatoryMinor: 0,
      totalMinor: 0,
      isSimulated: true,
      disclaimer: 'Simulated Indian equity trading costs only — no real brokerage charges.',
    };
  }

  const rawBrok = Math.round((gross * config.inBrokerageRateBps) / 10_000);
  const brokerageMinor = Math.min(config.inMaxBrokerageMinor, Math.max(1, rawBrok));
  const sttMinor = Math.round((gross * config.inSttRateBps) / 10_000);
  const exchBps = input.exchange.toUpperCase() === 'BSE' ? config.inBseTxnBps : config.inNseTxnBps;
  const exchangeMinor = Math.round((gross * exchBps) / 10_000);
  const sebiMinor = Math.round((gross * config.inSebiBps) / 10_000);
  const stampDutyMinor =
    input.side === 'BUY' ? Math.round((gross * config.inStampDutyBuyBps) / 10_000) : 0;
  const gstBase = brokerageMinor + exchangeMinor + sebiMinor;
  const gstMinor = Math.round((gstBase * config.inGstPercent) / 100);
  const totalMinor =
    brokerageMinor + sttMinor + exchangeMinor + sebiMinor + stampDutyMinor + gstMinor;

  return {
    brokerageMinor,
    sttMinor,
    exchangeMinor,
    sebiMinor,
    stampDutyMinor,
    gstMinor,
    regulatoryMinor: 0,
    totalMinor,
    isSimulated: true,
    disclaimer: 'Simulated Indian equity trading costs (STT/Exchange/SEBI/Stamp/GST estimate).',
  };
}
