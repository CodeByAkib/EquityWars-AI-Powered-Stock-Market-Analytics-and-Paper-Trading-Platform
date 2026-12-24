import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/better-auth/auth';
import PaperHistoryClient from '@/components/paper-trading/PaperHistoryClient';
import { getPaperMarketStatuses } from '@/lib/paper-trading/market-quotes';
import { getPaperTradingTransactionsList } from '@/lib/paper-trading/service';

export const dynamic = 'force-dynamic';

export default async function PaperTradingHistoryPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect('/sign-in');

  const [res, marketStatuses] = await Promise.all([
    getPaperTradingTransactionsList(session.user.id),
    Promise.resolve(getPaperMarketStatuses()),
  ]);
  const firstName = session.user.name?.split(' ')[0] || 'Trader';

  return (
    <PaperHistoryClient
      hasAccount={res.hasAccount}
      account={res.account}
      transactions={res.transactions}
      marketStatuses={marketStatuses}
      userName={firstName}
    />
  );
}
