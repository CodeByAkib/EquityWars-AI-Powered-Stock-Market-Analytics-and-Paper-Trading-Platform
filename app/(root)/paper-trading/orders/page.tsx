import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/better-auth/auth';
import PaperOrdersClient from '@/components/paper-trading/PaperOrdersClient';
import { getPaperMarketStatuses } from '@/lib/paper-trading/market-quotes';
import { getPaperTradingOrdersList } from '@/lib/paper-trading/service';

export const dynamic = 'force-dynamic';

export default async function PaperTradingOrdersPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect('/sign-in');

  const [res, marketStatuses] = await Promise.all([
    getPaperTradingOrdersList(session.user.id),
    Promise.resolve(getPaperMarketStatuses()),
  ]);
  const firstName = session.user.name?.split(' ')[0] || 'Trader';

  return (
    <PaperOrdersClient
      hasAccount={res.hasAccount}
      account={res.account}
      orders={res.orders}
      marketStatuses={marketStatuses}
      userName={firstName}
    />
  );
}
