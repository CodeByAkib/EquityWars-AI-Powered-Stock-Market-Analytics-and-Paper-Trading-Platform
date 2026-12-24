import AlertsClient from '@/components/AlertsClient';
import { getUserAlerts } from '@/lib/actions/alert.actions';
import { getMarketStatuses } from '@/lib/market-hours';

export const dynamic = 'force-dynamic';

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ symbol?: string }>;
}) {
  const [{ symbol }, alerts] = await Promise.all([searchParams, getUserAlerts()]);
  const statuses = getMarketStatuses();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="watchlist-title">Price &amp; Percentage Alerts</h1>
        <p className="text-sm text-[var(--muted-text)] mt-1">
          Configure target price thresholds and percentage move alerts evaluated against live NSE/BSE quotes.
        </p>
      </div>

      <AlertsClient
        initialAlerts={alerts}
        initialMarketStatus={statuses.india}
        initialUpdatedAt={new Date().toISOString()}
        defaultSymbol={symbol || ''}
      />
    </div>
  );
}
