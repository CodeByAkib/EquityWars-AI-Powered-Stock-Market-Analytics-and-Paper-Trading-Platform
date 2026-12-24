import { Schema, model, models, type Document, type Model } from 'mongoose';

// 1. UserChartSettings
export interface UserChartSettingsDoc extends Document {
  userId: string;
  background: string;
  gridVisible: boolean;
  gridOpacity: number;
  priceScaleMode: 'normal' | 'logarithmic' | 'percentage';
  timeScaleVisible: boolean;
  crosshairStyle: 'solid' | 'dashed' | 'dotted';
  upColor: string;
  downColor: string;
  wickUpColor: string;
  wickDownColor: string;
  borderVisible: boolean;
  showVolume: boolean;
  showPreviousClose: boolean;
  showCurrentPriceLine: boolean;
  showOhlcHeader: boolean;
  updatedAt: Date;
}

const UserChartSettingsSchema = new Schema<UserChartSettingsDoc>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    background: { type: String, default: 'auto' },
    gridVisible: { type: Boolean, default: true },
    gridOpacity: { type: Number, default: 0.12 },
    priceScaleMode: { type: String, enum: ['normal', 'logarithmic', 'percentage'], default: 'normal' },
    timeScaleVisible: { type: Boolean, default: true },
    crosshairStyle: { type: String, enum: ['solid', 'dashed', 'dotted'], default: 'dashed' },
    upColor: { type: String, default: '#10B981' }, // Green bullish
    downColor: { type: String, default: '#EF4444' }, // Red bearish
    wickUpColor: { type: String, default: '#10B981' },
    wickDownColor: { type: String, default: '#EF4444' },
    borderVisible: { type: Boolean, default: false },
    showVolume: { type: Boolean, default: true },
    showPreviousClose: { type: Boolean, default: true },
    showCurrentPriceLine: { type: Boolean, default: true },
    showOhlcHeader: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// 2. SavedChartLayouts
export interface SavedChartLayoutsDoc extends Document {
  userId: string;
  name: string;
  symbol: string;
  timeframe: string;
  chartType: string;
  isDefault: boolean;
  updatedAt: Date;
}

const SavedChartLayoutsSchema = new Schema<SavedChartLayoutsDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    symbol: { type: String, required: true, trim: true },
    timeframe: { type: String, default: '15m' },
    chartType: { type: String, default: 'candlestick' },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);
SavedChartLayoutsSchema.index({ userId: 1, name: 1 }, { unique: true });

// 3. ChartDrawings
export interface ChartDrawingItem {
  id: string;
  tool: string;
  points: Array<{ time: number; price: number }>;
  color: string;
  lineWidth: number;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  text?: string;
  locked?: boolean;
}

export interface ChartDrawingsDoc extends Document {
  userId: string;
  symbol: string;
  drawings: ChartDrawingItem[];
  updatedAt: Date;
}

const ChartDrawingsSchema = new Schema<ChartDrawingsDoc>(
  {
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    drawings: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);
ChartDrawingsSchema.index({ userId: 1, symbol: 1 }, { unique: true });

// 4. ChartIndicators
export interface ChartIndicatorConfigItem {
  id: string;
  type: string;
  params: Record<string, number>;
  color: string;
  lineWidth: number;
  visible: boolean;
}

export interface ChartIndicatorsDoc extends Document {
  userId: string;
  symbol: string;
  indicators: ChartIndicatorConfigItem[];
  updatedAt: Date;
}

const ChartIndicatorsSchema = new Schema<ChartIndicatorsDoc>(
  {
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    indicators: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);
ChartIndicatorsSchema.index({ userId: 1, symbol: 1 }, { unique: true });

// 5. StockPriceAlerts
export interface StockPriceAlertsDoc extends Document {
  userId: string;
  symbol: string;
  condition: 'crosses_above' | 'crosses_below' | 'reaches' | 'percent_move' | 'indicator';
  targetValue: number;
  indicatorName?: string;
  isActive: boolean;
  isTriggered: boolean;
  triggeredAt?: Date;
  note?: string;
  createdAt: Date;
}

const StockPriceAlertsSchema = new Schema<StockPriceAlertsDoc>(
  {
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true, uppercase: true, trim: true, index: true },
    condition: {
      type: String,
      enum: ['crosses_above', 'crosses_below', 'reaches', 'percent_move', 'indicator'],
      required: true,
    },
    targetValue: { type: Number, required: true },
    indicatorName: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    isTriggered: { type: Boolean, default: false },
    triggeredAt: { type: Date },
    note: { type: String, trim: true },
  },
  { timestamps: true }
);

// 6. StockComparisonPreferences
export interface StockComparisonPreferencesDoc extends Document {
  userId: string;
  baseSymbol: string;
  comparedSymbols: Array<{ symbol: string; color: string }>;
  normalizePercent: boolean;
  updatedAt: Date;
}

const StockComparisonPreferencesSchema = new Schema<StockComparisonPreferencesDoc>(
  {
    userId: { type: String, required: true, index: true },
    baseSymbol: { type: String, required: true, uppercase: true, trim: true },
    comparedSymbols: { type: Schema.Types.Mixed, default: [] },
    normalizePercent: { type: Boolean, default: true },
  },
  { timestamps: true }
);
StockComparisonPreferencesSchema.index({ userId: 1, baseSymbol: 1 }, { unique: true });

export const UserChartSettings: Model<UserChartSettingsDoc> =
  (models?.UserChartSettings as Model<UserChartSettingsDoc>) ||
  model<UserChartSettingsDoc>('UserChartSettings', UserChartSettingsSchema);

export const SavedChartLayouts: Model<SavedChartLayoutsDoc> =
  (models?.SavedChartLayouts as Model<SavedChartLayoutsDoc>) ||
  model<SavedChartLayoutsDoc>('SavedChartLayouts', SavedChartLayoutsSchema);

export const ChartDrawings: Model<ChartDrawingsDoc> =
  (models?.ChartDrawings as Model<ChartDrawingsDoc>) ||
  model<ChartDrawingsDoc>('ChartDrawings', ChartDrawingsSchema);

export const ChartIndicators: Model<ChartIndicatorsDoc> =
  (models?.ChartIndicators as Model<ChartIndicatorsDoc>) ||
  model<ChartIndicatorsDoc>('ChartIndicators', ChartIndicatorsSchema);

export const StockPriceAlerts: Model<StockPriceAlertsDoc> =
  (models?.StockPriceAlerts as Model<StockPriceAlertsDoc>) ||
  model<StockPriceAlertsDoc>('StockPriceAlerts', StockPriceAlertsSchema);

export const StockComparisonPreferences: Model<StockComparisonPreferencesDoc> =
  (models?.StockComparisonPreferences as Model<StockComparisonPreferencesDoc>) ||
  model<StockComparisonPreferencesDoc>('StockComparisonPreferences', StockComparisonPreferencesSchema);
