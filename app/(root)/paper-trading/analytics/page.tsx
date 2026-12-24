import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/better-auth/auth';
import PaperAnalyticsClient from '@/components/paper-trading/PaperAnalyticsClient';
import { getPaperMarketStatuses } from '@/lib/paper-trading/market-quotes';
import { getPaperTradingAnalyticsData } from '@/lib/paper-trading/service';

export const dynamic = 'force-dynamic';

export default async function PaperTradingAnalyticsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect('/sign-in');

  const [data, marketStatuses] = await Promise.all([
    getPaperTradingAnalyticsData(session.user.id),
    Promise.resolve(getPaperMarketStatuses()),
  ]);
  const firstName = session.user.name?.split(' ')[0] || 'Trader';

  return (
    <PaperAnalyticsClient
      data={data}
      marketStatuses={marketStatuses}
      userName={firstName}
    />
  );
}
