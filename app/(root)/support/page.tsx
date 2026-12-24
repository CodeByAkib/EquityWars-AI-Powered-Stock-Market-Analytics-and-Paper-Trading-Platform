import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import { SupportTicket } from '@/database/models/support.model';
import SupportCenterClient, { type TicketSummary } from '@/components/SupportCenterClient';
import { DEFAULT_FAQS } from '@/lib/support/faqs';

export const dynamic = 'force-dynamic';

export default async function SupportPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect('/sign-in');
  }

  let initialTickets: TicketSummary[] = [];
  try {
    await connectToDatabase();
    const docs = await SupportTicket.find({ userId: session.user.id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    initialTickets = docs.map((d) => ({
      _id: String(d._id),
      ticketId: String(d.ticketId),
      category: String(d.category),
      subject: String(d.subject),
      description: String(d.description),
      priority: d.priority,
      status: d.status,
      isBugReport: Boolean(d.isBugReport),
      createdAt: new Date(d.createdAt).toISOString(),
      updatedAt: new Date(d.updatedAt).toISOString(),
    }));
  } catch (err) {
    console.error('SupportPage load tickets error:', err);
  }

  return (
    <SupportCenterClient
      initialTickets={initialTickets}
      faqs={DEFAULT_FAQS}
      supportEmail={process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'mdaquibkhan1133@gmail.com'}
    />
  );
}
