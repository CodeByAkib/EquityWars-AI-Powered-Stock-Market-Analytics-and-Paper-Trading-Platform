import StockDetailLiveClient from '@/components/stocks/StockDetailLiveClient';
import { getUnifiedStockDetails } from '@/lib/market-data';
import { getOhlcvChartData } from '@/lib/market-data/chart-service';
import { detectMarketMeta } from '@/lib/market-data/utils';
import { isStockInWatchlist } from '@/lib/actions/watchlist.actions';
import { getMarketStatuses } from '@/lib/market-hours';

export const dynamic = 'force-dynamic';

export default async function StockDetails({ params }: StockDetailsPageProps) {
  const { symbol } = await params;
  const decodedSymbol = decodeURIComponent(symbol).toUpperCase();
  const meta = detectMarketMeta(decodedSymbol);
  const statuses = getMarketStatuses();

  const [details, inWatchlist, initialChartData] = await Promise.all([
    getUnifiedStockDetails(decodedSymbol),
    isStockInWatchlist(meta.symbol),
    getOhlcvChartData(meta.symbol, '15m'),
  ]);

  const isIndia = details.market === 'IN';

  return (
    <StockDetailLiveClient
      initialDetails={details}
      initialMarketStatus={statuses.india}
      initialUpdatedAt={new Date().toISOString()}
      inWatchlist={inWatchlist}
      isIndia={isIndia}
      initialChartData={initialChartData}
    />
  );
}
