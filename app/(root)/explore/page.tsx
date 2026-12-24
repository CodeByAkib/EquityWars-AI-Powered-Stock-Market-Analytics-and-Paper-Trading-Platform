import ExploreClient from '@/components/ExploreClient';
import { getIndiaStocksUniverse } from '@/lib/market-data/india-provider';
import { getUserWatchlistSymbols } from '@/lib/actions/watchlist.actions';

export default async function ExplorePage() {
  const [indiaStocks, watchlistSymbols] = await Promise.all([
    getIndiaStocksUniverse({ includeSparklines: true, includeTopMarketCap: true }),
    getUserWatchlistSymbols(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="watchlist-title">Explore Markets</h1>
        <p className="text-sm text-[var(--muted-text)] mt-1">
          Screen live NSE &amp; BSE equities in INR (₹).
        </p>
      </div>

      <ExploreClient
        indiaStocks={indiaStocks}
        watchlistSymbols={watchlistSymbols}
      />
    </div>
  );
}
