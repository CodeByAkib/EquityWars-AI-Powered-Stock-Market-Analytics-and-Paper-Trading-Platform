import PortfolioClient from '@/components/PortfolioClient';
import { getUserPortfolio } from '@/lib/actions/portfolio.actions';

export default async function PortfolioPage() {
  const portfolio = await getUserPortfolio();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="watchlist-title">Portfolio Holdings</h1>
        <p className="text-sm text-[var(--muted-text)] mt-1">
          Track your equity positions with real-time Finnhub valuations, P&amp;L, and allocation breakdown.
        </p>
      </div>

      <PortfolioClient portfolio={portfolio} />
    </div>
  );
}
