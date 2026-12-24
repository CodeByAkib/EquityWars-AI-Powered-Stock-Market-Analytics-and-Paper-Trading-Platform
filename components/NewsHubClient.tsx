'use client';

import { useMemo, useState } from 'react';
import { Search, ExternalLink } from 'lucide-react';
import { formatTimeAgo } from '@/lib/utils';

type TabKey = 'india' | 'watchlist';

interface NewsHubClientProps {
  indiaNews: MarketNewsArticle[];
  watchlistNews: MarketNewsArticle[];
}

function getHeadlineTone(headline: string, summary: string): 'Bullish' | 'Bearish' | 'Neutral' {
  const text = `${headline} ${summary}`.toLowerCase();
  if (/\b(surge|rally|gain|beat|jump|record|rise|upgrade|bullish|soar|profit)\b/.test(text)) {
    return 'Bullish';
  }
  if (/\b(drop|fall|plunge|miss|loss|decline|slump|downgrade|bearish|selloff|cut)\b/.test(text)) {
    return 'Bearish';
  }
  return 'Neutral';
}

export default function NewsHubClient({
  indiaNews,
  watchlistNews,
}: NewsHubClientProps) {
  const [tab, setTab] = useState<TabKey>('india');
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');

  const activeList = useMemo(() => {
    switch (tab) {
      case 'watchlist':
        return watchlistNews;
      default:
        return indiaNews;
    }
  }, [tab, indiaNews, watchlistNews]);

  const sources = useMemo(() => {
    const uniq = Array.from(new Set(activeList.map((a) => a.source).filter(Boolean)));
    return ['All', ...uniq];
  }, [activeList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeList.filter((a) => {
      const matchQuery =
        !q ||
        a.headline.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        (a.related || '').toLowerCase().includes(q);
      const matchSource = sourceFilter === 'All' || a.source === sourceFilter;
      return matchQuery && matchSource;
    });
  }, [activeList, query, sourceFilter]);

  const tabs: Array<{ key: TabKey; label: string; count: number }> = [
    { key: 'india', label: '🇮🇳 Markets', count: indiaNews.length },
    { key: 'watchlist', label: 'My Watchlist', count: watchlistNews.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setSourceFilter('All');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 ${
              tab === t.key
                ? 'bg-indigo-500 text-white'
                : 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            <span>{t.label}</span>
            <span className="opacity-75 font-mono">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="fintech-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-text)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search headlines, tickers, keywords..."
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-text)] focus:outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm text-[var(--foreground)]"
        >
          {sources.map((src) => (
            <option key={src} value={src}>
              {src === 'All' ? 'All Sources' : src}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="watchlist-empty-container">
          <p className="empty-title">No news articles found</p>
          <p className="empty-description">
            {tab === 'watchlist'
              ? 'Add NSE/BSE stocks to your watchlist for company news coverage.'
              : 'Try another category or clear your search filter.'}
          </p>
        </div>
      ) : (
        <div className="watchlist-news">
          {filtered.map((article) => {
            const tone = getHeadlineTone(article.headline, article.summary);
            const toneClass =
              tone === 'Bullish'
                ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                : tone === 'Bearish'
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  : 'bg-slate-500/15 text-slate-300 border border-white/10';

            return (
              <a
                key={`${article.id}-${article.url}`}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="news-item group flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-indigo-500/40 hover:shadow-[0_12px_30px_-10px_rgba(99,102,241,0.28)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="news-tag !mb-0">
                      {article.related || article.category || 'MARKET'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${toneClass}`}>
                      {tone}
                    </span>
                  </div>
                  <h3 className="news-title">{article.headline}</h3>
                  <div className="news-meta">
                    <span className="font-medium text-[var(--foreground)]">{article.source}</span>
                    <span className="mx-2">•</span>
                    <span>{formatTimeAgo(article.datetime)}</span>
                  </div>
                  <p className="news-summary">{article.summary}</p>
                </div>
                <span className="news-cta inline-flex items-center gap-1.5 text-indigo-400 group-hover:text-cyan-400 transition-colors">
                  Read Full Story <ExternalLink className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </span>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
