import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import { transporter } from '@/lib/nodemailer';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  SupportAuditLog,
  SupportMessage,
  SupportTicket,
} from '@/database/models/support.model';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUPPORT_INBOX_EMAIL = process.env.SUPPORT_EMAIL || 'mdaquibkhan1133@gmail.com';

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

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`contact:${getClientIp(req)}`, 5, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many contact requests. Please wait a few minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);

  const body = (await req.json()) as {
    email?: string;
    subject?: string;
    category?: string;
    affectedUrl?: string;
    message?: string;
  };

  const email = (body.email || session?.user?.email || '').trim();
  const subject = (body.subject || '').trim();
  const category = (body.category || '').trim();
  const affectedUrl = (body.affectedUrl || '').trim();
  const message = (body.message || '').trim();

  if (!email || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }
  if (!subject || !category || !message) {
    return NextResponse.json(
      { error: 'Subject, help topic, and message are required.' },
      { status: 400 }
    );
  }

  await connectToDatabase();
  const ticketId = await generateUniqueTicketId();
  const userId = session?.user?.id || `guest:${email.toLowerCase()}`;
  const userName = session?.user?.name || email.split('@')[0] || 'Guest';
  const fullDescription = affectedUrl
    ? `${message}\n\nAffected URL: ${affectedUrl}`
    : message;

  const ticket = await SupportTicket.create({
    ticketId,
    userId,
    userEmail: email,
    userName,
    category,
    subject,
    description: fullDescription,
    priority: 'Medium',
    status: 'Open',
    isBugReport: category === 'Technical Issue',
  });

  await SupportMessage.create({
    ticketId,
    senderId: userId,
    senderName: userName,
    senderRole: 'user',
    body: fullDescription,
    isInternalNote: false,
  });

  await SupportAuditLog.create({
    ticketId,
    actorId: userId,
    actorEmail: email,
    action: 'CONTACT_US_SUBMITTED',
    details: `Category: ${category}`,
  });

  try {
    await transporter.sendMail({
      from: `"EquityWars Support" <${process.env.NODEMAILER_EMAIL || SUPPORT_INBOX_EMAIL}>`,
      to: SUPPORT_INBOX_EMAIL,
      replyTo: email,
      subject: `[${ticketId}] ${category}: ${subject}`,
      text: [
        `Ticket ID: ${ticketId}`,
        `From: ${userName} (${email})`,
        `Topic: ${category}`,
        `Subject: ${subject}`,
        affectedUrl ? `Affected URL: ${affectedUrl}` : null,
        '',
        'Message:',
        message,
      ]
        .filter(Boolean)
        .join('\n'),
    });
  } catch (err) {
    console.warn('Contact Us email forward failed:', err);
  }

  return NextResponse.json(
    {
      ticketId: ticket.ticketId,
      status: ticket.status,
      createdAt: ticket.createdAt,
    },
    { status: 201 }
  );
}

