import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface PortfolioHoldingDoc extends Document {
  userId: string;
  symbol: string;
  company: string;
  market: 'IN' | 'US';
  exchange: string;
  currency: 'INR' | 'USD';
  shares: number;
  avgBuyPrice: number;
  addedAt: Date;
}

const PortfolioHoldingSchema = new Schema<PortfolioHoldingDoc>(
  {
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    company: { type: String, required: true, trim: true },
    market: { type: String, enum: ['IN', 'US'], default: 'US' },
    exchange: { type: String, default: 'US', trim: true },
    currency: { type: String, enum: ['INR', 'USD'], default: 'USD' },
    shares: { type: Number, required: true, min: 0.0001 },
    avgBuyPrice: { type: Number, required: true, min: 0 },
    addedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

PortfolioHoldingSchema.index({ userId: 1, symbol: 1 }, { unique: true });

export const PortfolioHolding: Model<PortfolioHoldingDoc> =
  (models?.PortfolioHolding as Model<PortfolioHoldingDoc>) ||
  model<PortfolioHoldingDoc>('PortfolioHolding', PortfolioHoldingSchema);
