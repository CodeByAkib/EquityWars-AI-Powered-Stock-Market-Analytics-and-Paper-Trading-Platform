import Link from 'next/link';
import { Compass, Star } from 'lucide-react';
import WatchlistTable from '@/components/WatchlistTable';
import SendDigestButton from '@/components/SendDigestButton';
import SearchCommand from '@/components/SearchCommand';
import { getWatchlistWithData } from '@/lib/actions/watchlist.actions';
import { getNews, searchStocks } from '@/lib/actions/finnhub.actions';
import { formatTimeAgo } from '@/lib/utils';

export default async function WatchlistPage() {
  const [watchlist, initialStocks] = await Promise.all([
    getWatchlistWithData(),
    searchStocks(),
  ]);
  const symbols = watchlist.map((item) => item.symbol);

  let news: MarketNewsArticle[] = [];
  try {
    news = await getNews(symbols.length > 0 ? symbols : undefined);
  } catch (err) {
    console.error('Watchlist news fetch error:', err);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="watchlist-title">My Watchlist</h1>
          <p className="text-sm text-[var(--muted-text)] mt-1">
            Live prices, 5-day sparklines, bullish/bearish momentum, and AI news digests.
          </p>
        </div>
      </div>

      {watchlist.length === 0 ? (
        <section className="watchlist-empty-container py-14 px-6">
          <div className="watchlist-empty">
            <div className="h-14 w-14 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mb-4">
              <Star className="h-7 w-7" />
            </div>
            <h2 className="empty-title">Your watchlist is empty</h2>
            <p className="empty-description">
              Use &ldquo;+ Add Stock&rdquo; or Explore Stocks to star companies and monitor their live
              performance, sparklines, and tailored news.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="/explore" className="search-btn">
                <Compass className="h-4 w-4" />
                Explore Stocks
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <WatchlistTable watchlist={watchlist} />
      )}

      {news.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg md:text-xl font-semibold">
            {symbols.length > 0 ? 'Watchlist News' : 'Latest Market News'}
          </h2>
          <div className="watchlist-news">
            {news.map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="news-item flex flex-col justify-between"
              >
                <div>
                  <span className="news-tag">
                    {article.related || article.category || 'MARKET'}
                  </span>
                  <h3 className="news-title">{article.headline}</h3>
                  <div className="news-meta">
                    <span>{article.source}</span>
                    <span className="mx-2">•</span>
                    <span>{formatTimeAgo(article.datetime)}</span>
                  </div>
                  <p className="news-summary">{article.summary}</p>
                </div>
                <span className="news-cta">Read Full Story →</span>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
