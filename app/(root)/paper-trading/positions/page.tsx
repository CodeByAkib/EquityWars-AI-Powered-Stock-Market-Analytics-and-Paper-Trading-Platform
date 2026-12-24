import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/better-auth/auth';
import PaperPositionsClient from '@/components/paper-trading/PaperPositionsClient';
import { getPaperTradingDashboardData } from '@/lib/paper-trading/service';

export const dynamic = 'force-dynamic';

export default async function PaperTradingPositionsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect('/sign-in');

  const data = await getPaperTradingDashboardData(session.user.id);
  const firstName = session.user.name?.split(' ')[0] || 'Trader';

  return <PaperPositionsClient data={data} userName={firstName} />;
}
