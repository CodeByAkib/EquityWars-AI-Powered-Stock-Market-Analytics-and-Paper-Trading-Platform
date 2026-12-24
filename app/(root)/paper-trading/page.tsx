import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/better-auth/auth';
import PaperDashboardClient from '@/components/paper-trading/PaperDashboardClient';
import { getPaperTradingDashboardData } from '@/lib/paper-trading/service';

export const dynamic = 'force-dynamic';

export default async function PaperTradingPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect('/sign-in');

  const data = await getPaperTradingDashboardData(session.user.id);
  const firstName = session.user.name?.split(' ')[0] || 'Trader';

  return <PaperDashboardClient data={data} userName={firstName} />;
}
