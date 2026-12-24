export type MarketCode = 'IN' | 'US';
export type ExchangeCode = 'NSE' | 'BSE' | 'NASDAQ' | 'NYSE' | 'US' | 'INDEX';
export type CurrencyCode = 'INR' | 'USD';

export interface UnifiedIndexQuote {
  symbol: string;
  label: string;
  market: MarketCode;
  currency: CurrencyCode;
  price: number;
  change: number;
  changePercent: number;
  sparkline: number[];
}

export interface UnifiedStockItem {
  symbol: string; // Canonical symbol: e.g. RELIANCE.NS, RELIANCE.BO, AAPL
  ticker: string; // Display ticker: e.g. RELIANCE, AAPL
  name: string;
  market: MarketCode;
  exchange: ExchangeCode;
  currency: CurrencyCode;
  sector: string;
  price: number;
  change: number;
  changePercent: number;
  volume?: number;
  marketCap?: number;
  peRatio?: number;
  high?: number;
  low?: number;
  open?: number;
  prevClose?: number;
  sparkline?: number[];
}

export interface UnifiedStockDetails {
  symbol: string;
  ticker: string;
  companyName: string;
  market: MarketCode;
  exchange: string;
  currency: CurrencyCode;
  industry?: string;
  logo?: string;
  currentPrice?: number;
  change?: number;
  changePercent?: number;
  open?: number;
  high?: number;
  low?: number;
  prevClose?: number;
  volume?: number;
  marketCap?: number;
  peRatio?: number;
  forwardPE?: number;
  epsTTM?: number;
  week52High?: number;
  week52Low?: number;
  week52Return?: number;
  avgVolume10D?: number;
  avgVolume3M?: number;
  beta?: number;
  roeTTM?: number;
  operatingMarginTTM?: number;
  dividendYield?: number;
  dataNotice?: string;
}

export interface UnifiedSearchStock {
  symbol: string; // Canonical symbol: RELIANCE.NS, RELIANCE.BO, AAPL
  displayTicker: string;
  name: string;
  market: MarketCode;
  exchange: string;
  currency: CurrencyCode;
  type: string;
  price?: number;
  changePercent?: number;
  isInWatchlist: boolean;
}

export interface ChartCandlePoint {
  time: number;
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
