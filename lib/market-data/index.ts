import type { UnifiedSearchStock, UnifiedStockDetails } from '@/lib/market-data/types';
import { detectMarketMeta } from '@/lib/market-data/utils';
import {
  getIndiaStockDetails,
  searchIndiaStocks,
} from '@/lib/market-data/india-provider';

export async function getUnifiedStockDetails(
  rawSymbol: string,
  options?: { fresh?: boolean }
): Promise<UnifiedStockDetails> {
  const meta = detectMarketMeta(rawSymbol);
  if (meta.market !== 'IN') {
    throw new Error('Only NSE and BSE Indian stocks are supported');
  }
  return getIndiaStockDetails(meta.symbol, options);
}

export async function searchGlobalStocks(query?: string): Promise<UnifiedSearchStock[]> {
  const trimmed = typeof query === 'string' ? query.trim() : '';
  return (await searchIndiaStocks(trimmed)).slice(0, 18);
}
