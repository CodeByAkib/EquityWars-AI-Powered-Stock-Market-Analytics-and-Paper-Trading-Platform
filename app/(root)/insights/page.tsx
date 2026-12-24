import AIInsightsClient from '@/components/AIInsightsClient';
import { generateMarketInsightsAction } from '@/lib/actions/ai.actions';
import { getUserWatchlistSymbols } from '@/lib/actions/watchlist.actions';

export default async function AIInsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ symbol?: string }>;
}) {
  const [{ symbol }, watchlistSymbols] = await Promise.all([
    searchParams,
    getUserWatchlistSymbols(),
  ]);

  const cleanSymbol = symbol?.trim() || '';
  const initialRes = cleanSymbol
    ? await generateMarketInsightsAction(cleanSymbol)
    : null;
  const quickSymbols = Array.from(
    new Set([
      ...watchlistSymbols,
      'RELIANCE.NS',
      'TCS.NS',
      'HDFCBANK.NS',
      'INFY.NS',
    ])
  ).slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="watchlist-title">AI Market Insights</h1>
        <p className="text-sm text-[var(--muted-text)] mt-1">
          Structured sentiment, risk, and news synthesis powered by Google Gemini across NSE/BSE markets.
        </p>
      </div>

      <AIInsightsClient
        initialInsight={initialRes?.data || null}
        quickSymbols={quickSymbols}
        initialSymbol={cleanSymbol}
      />
    </div>
  );
}
