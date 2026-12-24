import { Schema, model, models, type Document, type Model } from 'mongoose';

export type AlertRuleType = 'upper' | 'lower' | 'percent_up' | 'percent_down';
export type AlertNotifyFrequency = 'once' | 'everytime';

export interface AlertDoc extends Document {
  userId: string;
  symbol: string;
  company: string;
  market: 'IN' | 'US';
  exchange: string;
  currency: 'INR' | 'USD';
  alertName: string;
  alertType: AlertRuleType;
  threshold: number;
  notifyFrequency: AlertNotifyFrequency;
  isActive: boolean;
  triggeredAt: Date | null;
  lastTriggeredPrice: number | null;
  notificationReadAt: Date | null;
  createdAt: Date;
}

const AlertSchema = new Schema<AlertDoc>(
  {
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    company: { type: String, required: true, trim: true },
    market: { type: String, enum: ['IN', 'US'], default: 'US' },
    exchange: { type: String, default: 'US', trim: true },
    currency: { type: String, enum: ['INR', 'USD'], default: 'USD' },
    alertName: { type: String, required: true, trim: true },
    alertType: {
      type: String,
      enum: ['upper', 'lower', 'percent_up', 'percent_down'],
      required: true,
    },
    threshold: { type: Number, required: true },
    notifyFrequency: {
      type: String,
      enum: ['once', 'everytime'],
      default: 'once',
    },
    isActive: { type: Boolean, default: true },
    triggeredAt: { type: Date, default: null },
    lastTriggeredPrice: { type: Number, default: null },
    notificationReadAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

AlertSchema.index({ userId: 1, createdAt: -1 });

export const AlertModel: Model<AlertDoc> =
  (models?.Alert as Model<AlertDoc>) || model<AlertDoc>('Alert', AlertSchema);
