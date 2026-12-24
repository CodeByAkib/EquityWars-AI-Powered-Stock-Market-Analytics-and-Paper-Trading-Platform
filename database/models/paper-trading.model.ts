import mongoose, { type Document, type Model, type Types } from 'mongoose';
import type { PaperOrderSide, PaperOrderStatus, PaperOrderType } from '@/lib/paper-trading/engine';

const { Schema, model, models } = mongoose;

export type PaperMarket = 'IN';
export type PaperCurrency = 'INR';

export interface PaperTradingAccountDoc extends Document {
  userId: string;
  displayName: string;
  preferredMarket: PaperMarket;
  strictMarketHours: boolean;
  currentEpoch: number;
  inInitialCapitalMinor: number;
  inCashMinor: number;
  inReservedCashMinor: number;
  inRealizedPnlMinor: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaperTradingOrderDoc extends Document {
  userId: string;
  accountId: Types.ObjectId;
  accountEpoch: number;
  orderNumber: string;
  idempotencyKey?: string;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  side: PaperOrderSide;
  orderType: PaperOrderType;
  quantity: number;
  filledQuantity: number;
  limitPriceMinor?: number;
  stopPriceMinor?: number;
  executionPriceMinor?: number;
  reservedAmountMinor: number;
  estimatedChargesMinor: number;
  status: PaperOrderStatus;
  statusReason?: string;
  quoteTimestamp?: Date;
  createdAt: Date;
  executedAt?: Date;
  cancelledAt?: Date;
}

export interface PaperTradingPositionDoc extends Document {
  userId: string;
  accountId: Types.ObjectId;
  accountEpoch: number;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  sector: string;
  quantity: number;
  reservedQuantity: number;
  avgBuyPriceMinor: number;
  investedMinor: number;
  realizedPnlMinor: number;
  openedAt: Date;
  updatedAt: Date;
}

export interface PaperTradingTransactionDoc extends Document {
  userId: string;
  accountId: Types.ObjectId;
  accountEpoch: number;
  orderId: Types.ObjectId;
  transactionNumber: string;
  symbol: string;
  companyName: string;
  market: PaperMarket;
  exchange: string;
  currency: PaperCurrency;
  side: PaperOrderSide;
  orderType: PaperOrderType;
  quantity: number;
  executionPriceMinor: number;
  grossAmountMinor: number;
  chargesMinor: number;
  chargesBreakdown: {
    brokerageMinor: number;
    sttMinor: number;
    exchangeMinor: number;
    sebiMinor: number;
    stampDutyMinor: number;
    gstMinor: number;
    regulatoryMinor: number;
  };
  netAmountMinor: number;
  realizedPnlMinor?: number;
  executedAt: Date;
}

export interface PortfolioSnapshotDoc extends Document {
  userId: string;
  accountId: Types.ObjectId;
  accountEpoch: number;
  market: PaperMarket;
  currency: PaperCurrency;
  cashMinor: number;
  investedMinor: number;
  holdingsValueMinor: number;
  totalEquityMinor: number;
  realizedPnlMinor: number;
  unrealizedPnlMinor: number;
  timestamp: Date;
}

export interface PaperTradingResetLogDoc extends Document {
  userId: string;
  accountId: Types.ObjectId;
  previousEpoch: number;
  inFinalEquityMinor: number;
  inRealizedPnlMinor: number;
  closedPositionsCount: number;
  cancelledOrdersCount: number;
  reason: string;
  resetAt: Date;
}

const PaperTradingAccountSchema = new Schema<PaperTradingAccountDoc>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, required: true, trim: true, default: 'Trader' },
    preferredMarket: { type: String, enum: ['IN'], default: 'IN' },
    strictMarketHours: { type: Boolean, default: true },
    currentEpoch: { type: Number, required: true, default: 1, min: 1 },
    inInitialCapitalMinor: { type: Number, required: true, min: 0 },
    inCashMinor: { type: Number, required: true, min: 0 },
    inReservedCashMinor: { type: Number, required: true, default: 0, min: 0 },
    inRealizedPnlMinor: { type: Number, required: true, default: 0 },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const PaperTradingOrderSchema = new Schema<PaperTradingOrderDoc>(
  {
    userId: { type: String, required: true, index: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'PaperTradingAccount', required: true },
    accountEpoch: { type: Number, required: true, default: 1 },
    orderNumber: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, trim: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    market: { type: String, enum: ['IN'], default: 'IN', required: true },
    exchange: { type: String, required: true, trim: true },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    side: { type: String, enum: ['BUY', 'SELL'], required: true },
    orderType: { type: String, enum: ['MARKET', 'LIMIT', 'STOP_LOSS'], required: true },
    quantity: { type: Number, required: true, min: 0.0001 },
    filledQuantity: { type: Number, required: true, default: 0, min: 0 },
    limitPriceMinor: { type: Number, min: 0 },
    stopPriceMinor: { type: Number, min: 0 },
    executionPriceMinor: { type: Number, min: 0 },
    reservedAmountMinor: { type: Number, required: true, default: 0, min: 0 },
    estimatedChargesMinor: { type: Number, required: true, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'EXECUTED', 'CANCELLED', 'REJECTED', 'EXPIRED'],
      required: true,
      index: true,
    },
    statusReason: { type: String, trim: true },
    quoteTimestamp: { type: Date },
    createdAt: { type: Date, default: Date.now, index: true },
    executedAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { timestamps: false }
);

PaperTradingOrderSchema.index({ userId: 1, accountEpoch: 1, createdAt: -1 });
PaperTradingOrderSchema.index({ status: 1, market: 1, createdAt: 1 });
PaperTradingOrderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

const PaperTradingPositionSchema = new Schema<PaperTradingPositionDoc>(
  {
    userId: { type: String, required: true, index: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'PaperTradingAccount', required: true },
    accountEpoch: { type: Number, required: true, default: 1 },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    market: { type: String, enum: ['IN'], default: 'IN', required: true },
    exchange: { type: String, required: true, trim: true },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    sector: { type: String, trim: true, default: 'General' },
    quantity: { type: Number, required: true, min: 0 },
    reservedQuantity: { type: Number, required: true, default: 0, min: 0 },
    avgBuyPriceMinor: { type: Number, required: true, min: 0 },
    investedMinor: { type: Number, required: true, min: 0 },
    realizedPnlMinor: { type: Number, required: true, default: 0 },
    openedAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

PaperTradingPositionSchema.index({ userId: 1, accountEpoch: 1, symbol: 1 }, { unique: true });

const PaperTradingTransactionSchema = new Schema<PaperTradingTransactionDoc>(
  {
    userId: { type: String, required: true, index: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'PaperTradingAccount', required: true },
    accountEpoch: { type: Number, required: true, default: 1 },
    orderId: { type: Schema.Types.ObjectId, ref: 'PaperTradingOrder', required: true },
    transactionNumber: { type: String, required: true, unique: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    market: { type: String, enum: ['IN'], default: 'IN', required: true },
    exchange: { type: String, required: true, trim: true },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    side: { type: String, enum: ['BUY', 'SELL'], required: true },
    orderType: { type: String, enum: ['MARKET', 'LIMIT', 'STOP_LOSS'], required: true },
    quantity: { type: Number, required: true, min: 0.0001 },
    executionPriceMinor: { type: Number, required: true, min: 0 },
    grossAmountMinor: { type: Number, required: true, min: 0 },
    chargesMinor: { type: Number, required: true, min: 0 },
    chargesBreakdown: {
      brokerageMinor: { type: Number, default: 0 },
      sttMinor: { type: Number, default: 0 },
      exchangeMinor: { type: Number, default: 0 },
      sebiMinor: { type: Number, default: 0 },
      stampDutyMinor: { type: Number, default: 0 },
      gstMinor: { type: Number, default: 0 },
      regulatoryMinor: { type: Number, default: 0 },
    },
    netAmountMinor: { type: Number, required: true, min: 0 },
    realizedPnlMinor: { type: Number },
    executedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

PaperTradingTransactionSchema.index({ userId: 1, accountEpoch: 1, executedAt: -1 });
PaperTradingTransactionSchema.index({ market: 1, accountEpoch: 1 });

const PortfolioSnapshotSchema = new Schema<PortfolioSnapshotDoc>(
  {
    userId: { type: String, required: true, index: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'PaperTradingAccount', required: true },
    accountEpoch: { type: Number, required: true, default: 1 },
    market: { type: String, enum: ['IN'], default: 'IN', required: true },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    cashMinor: { type: Number, required: true },
    investedMinor: { type: Number, required: true },
    holdingsValueMinor: { type: Number, required: true },
    totalEquityMinor: { type: Number, required: true },
    realizedPnlMinor: { type: Number, required: true, default: 0 },
    unrealizedPnlMinor: { type: Number, required: true, default: 0 },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

PortfolioSnapshotSchema.index({ userId: 1, accountEpoch: 1, market: 1, timestamp: 1 });

const PaperTradingResetLogSchema = new Schema<PaperTradingResetLogDoc>(
  {
    userId: { type: String, required: true, index: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'PaperTradingAccount', required: true },
    previousEpoch: { type: Number, required: true },
    inFinalEquityMinor: { type: Number, required: true },
    inRealizedPnlMinor: { type: Number, required: true },
    closedPositionsCount: { type: Number, required: true },
    cancelledOrdersCount: { type: Number, required: true },
    reason: { type: String, default: 'Manual reset' },
    resetAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

export const PaperTradingAccount: Model<PaperTradingAccountDoc> =
  (models?.PaperTradingAccount as Model<PaperTradingAccountDoc>) ||
  model<PaperTradingAccountDoc>('PaperTradingAccount', PaperTradingAccountSchema);

export const PaperTradingOrder: Model<PaperTradingOrderDoc> =
  (models?.PaperTradingOrder as Model<PaperTradingOrderDoc>) ||
  model<PaperTradingOrderDoc>('PaperTradingOrder', PaperTradingOrderSchema);

export const PaperTradingPosition: Model<PaperTradingPositionDoc> =
  (models?.PaperTradingPosition as Model<PaperTradingPositionDoc>) ||
  model<PaperTradingPositionDoc>('PaperTradingPosition', PaperTradingPositionSchema);

export const PaperTradingTransaction: Model<PaperTradingTransactionDoc> =
  (models?.PaperTradingTransaction as Model<PaperTradingTransactionDoc>) ||
  model<PaperTradingTransactionDoc>('PaperTradingTransaction', PaperTradingTransactionSchema);

export const PortfolioSnapshot: Model<PortfolioSnapshotDoc> =
  (models?.PortfolioSnapshot as Model<PortfolioSnapshotDoc>) ||
  model<PortfolioSnapshotDoc>('PortfolioSnapshot', PortfolioSnapshotSchema);

export const PaperTradingResetLog: Model<PaperTradingResetLogDoc> =
  (models?.PaperTradingResetLog as Model<PaperTradingResetLogDoc>) ||
  model<PaperTradingResetLogDoc>('PaperTradingResetLog', PaperTradingResetLogSchema);
