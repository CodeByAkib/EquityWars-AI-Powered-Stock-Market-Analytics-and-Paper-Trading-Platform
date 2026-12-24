import type { CurrencyCode, ExchangeCode, MarketCode } from '@/lib/market-data/types';

export function normalizeCanonicalSymbol(rawSymbol: string): string {
  const trimmed = rawSymbol.trim().toUpperCase();
  if (trimmed.startsWith('NSE:')) {
    return `${trimmed.slice(4)}.NS`;
  }
  if (trimmed.startsWith('BSE:')) {
    return `${trimmed.slice(4)}.BO`;
  }
  return trimmed;
}

export function detectMarketMeta(rawSymbol: string): {
  symbol: string;
  ticker: string;
  market: MarketCode;
  exchange: ExchangeCode;
  currency: CurrencyCode;
} {
  const symbol = normalizeCanonicalSymbol(rawSymbol);
  if (symbol.endsWith('.NS')) {
    return {
      symbol,
      ticker: symbol.slice(0, -3),
      market: 'IN',
      exchange: 'NSE',
      currency: 'INR',
    };
  }
  if (symbol.endsWith('.BO')) {
    return {
      symbol,
      ticker: symbol.slice(0, -3),
      market: 'IN',
      exchange: 'BSE',
      currency: 'INR',
    };
  }
  if (symbol.startsWith('^')) {
    return {
      symbol,
      ticker: symbol,
      market: 'IN',
      exchange: 'INDEX',
      currency: 'INR',
    };
  }
  return {
    symbol: `${symbol}.NS`,
    ticker: symbol,
    market: 'IN',
    exchange: 'NSE',
    currency: 'INR',
  };
}

export function formatCurrencyValue(value: number, currency: CurrencyCode): string {
  if (!Number.isFinite(value)) return 'N/A';
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatMarketCapByCurrency(amount: number, currency: CurrencyCode): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'N/A';
  if (currency === 'INR') {
    const crores = amount / 1e7; // 1 Crore = 10,000,000
    if (crores >= 1e5) return `₹${(crores / 1e5).toFixed(2)}L Cr`;
    if (crores >= 1) return `₹${crores.toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`;
    return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  }
  if (amount >= 1e12) return `$${(amount / 1e12).toFixed(2)}T`;
  if (amount >= 1e9) return `$${(amount / 1e9).toFixed(2)}B`;
  if (amount >= 1e6) return `$${(amount / 1e6).toFixed(2)}M`;
  return `$${amount.toFixed(2)}`;
}

export function formatVolumeCompact(volume?: number): string {
  if (typeof volume !== 'number' || !Number.isFinite(volume) || volume <= 0) return 'N/A';
  if (volume >= 1e7) return `${(volume / 1e7).toFixed(2)}Cr`;
  if (volume >= 1e6) return `${(volume / 1e6).toFixed(2)}M`;
  if (volume >= 1e3) return `${(volume / 1e3).toFixed(1)}K`;
  return volume.toLocaleString('en-US');
}
