import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import {
  SupportAttachment,
  SupportAuditLog,
  SupportFAQ,
  SupportMessage,
  SupportTicket,
  type TicketPriority,
} from '@/database/models/support.model';
import { DEFAULT_FAQS } from '@/lib/support/faqs';
import { checkRateLimit } from '@/lib/rate-limit';

export function isSupportAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const raw = process.env.SUPPORT_ADMIN_EMAILS || '';
  const list = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

async function generateUniqueTicketId(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await SupportTicket.countDocuments({});
  for (let offset = 1; offset <= 10; offset++) {
    const seq = String(count + offset).padStart(5, '0');
    const candidate = `EW-${year}-${seq}`;
    const exists = await SupportTicket.exists({ ticketId: candidate });
    if (!exists) return candidate;
  }
  return `EW-${year}-${Date.now().toString().slice(-5)}`;
}

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const priority = searchParams.get('priority');
  const q = searchParams.get('q')?.trim();
  const scope = searchParams.get('scope');
  const isAdmin = isSupportAdminEmail(session.user.email);

  await connectToDatabase();

  const query: Record<string, unknown> =
    scope === 'admin' && isAdmin ? {} : { userId: session.user.id };

  if (status && status !== 'ALL') query.status = status;
  if (priority && priority !== 'ALL') query.priority = priority;
  if (q) {
    query.$or = [
      { ticketId: { $regex: q, $options: 'i' } },
      { subject: { $regex: q, $options: 'i' } },
      { category: { $regex: q, $options: 'i' } },
    ];
  }

  const [tickets, dbFaqs] = await Promise.all([
    SupportTicket.find(query).sort({ updatedAt: -1 }).limit(100).lean(),
    SupportFAQ.find({}).sort({ order: 1 }).lean(),
  ]);

  return NextResponse.json({
    tickets,
    faqs: dbFaqs.length > 0 ? dbFaqs : DEFAULT_FAQS,
    isAdmin,
  });
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rate = checkRateLimit(`support:${session.user.id}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many support tickets created. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  const body = (await req.json()) as {
    category?: string;
    subject?: string;
    description?: string;
    priority?: TicketPriority;
    isBugReport?: boolean;
    attachment?: { fileName: string; mimeType: string; sizeBytes: number; dataUrl: string } | null;
  };

  const category = body.category?.trim();
  const subject = body.subject?.trim();
  const description = body.description?.trim();
  const priority: TicketPriority = body.priority ?? 'Medium';

  if (!category || !subject || !description) {
    return NextResponse.json({ error: 'Category, subject, and description are required.' }, { status: 400 });
  }

  if (body.attachment) {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(body.attachment.mimeType)) {
      return NextResponse.json({ error: 'Only PNG, JPEG, or WEBP attachments are allowed.' }, { status: 400 });
    }
    if (body.attachment.sizeBytes > 2 * 1024 * 1024) {
      return NextResponse.json({ error: 'Attachment must be 2 MB or smaller.' }, { status: 400 });
    }
  }

  await connectToDatabase();
  const ticketId = await generateUniqueTicketId();

  const ticket = await SupportTicket.create({
    ticketId,
    userId: session.user.id,
    userEmail: session.user.email || '',
    userName: session.user.name || 'User',
    category,
    subject,
    description,
    priority,
    status: 'Open',
    isBugReport: Boolean(body.isBugReport),
  });

  const msg = await SupportMessage.create({
    ticketId,
    senderId: session.user.id,
    senderName: session.user.name || 'User',
    senderRole: 'user',
    body: description,
    isInternalNote: false,
  });

  if (body.attachment) {
    await SupportAttachment.create({
      ticketId,
      messageId: String(msg._id),
      userId: session.user.id,
      fileName: body.attachment.fileName,
      mimeType: body.attachment.mimeType,
      sizeBytes: body.attachment.sizeBytes,
      dataUrl: body.attachment.dataUrl,
    });
  }

  await SupportAuditLog.create({
    ticketId,
    actorId: session.user.id,
    actorEmail: session.user.email || '',
    action: 'TICKET_CREATED',
    details: `Priority: ${priority}, Category: ${category}`,
  });

  return NextResponse.json({ ticket: ticket.toObject() }, { status: 201 });
}
