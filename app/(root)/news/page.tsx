import NewsHubClient from '@/components/NewsHubClient';
import { getNews } from '@/lib/actions/finnhub.actions';
import { getUserWatchlistSymbols } from '@/lib/actions/watchlist.actions';

export default async function MarketNewsPage() {
  const watchlistSymbols = await getUserWatchlistSymbols();
  const indiaWatchlistSymbols = watchlistSymbols.filter((s) => s.endsWith('.NS') || s.endsWith('.BO'));

  const [indiaRes, watchlistRes] = await Promise.allSettled([
    getNews(undefined, 'india', 12),
    indiaWatchlistSymbols.length > 0 ? getNews(indiaWatchlistSymbols, 'india', 12) : Promise.resolve([]),
  ]);

  const pick = (r: PromiseSettledResult<MarketNewsArticle[]>) =>
    r.status === 'fulfilled' ? r.value : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="watchlist-title">Market News</h1>
        <p className="text-sm text-[var(--muted-text)] mt-1">
          Live NSE/BSE market headlines and your watchlist coverage.
        </p>
      </div>

      <NewsHubClient
        indiaNews={pick(indiaRes)}
        watchlistNews={pick(watchlistRes)}
      />
    </div>
  );
}
