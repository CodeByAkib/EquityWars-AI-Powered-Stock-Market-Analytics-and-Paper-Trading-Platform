import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/database/mongoose';
import {
  SupportAgentAssignment,
  SupportAttachment,
  SupportAuditLog,
  SupportMessage,
  SupportTicket,
  type TicketPriority,
  type TicketStatus,
} from '@/database/models/support.model';
import { isSupportAdminEmail } from '@/app/api/support/route';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ ticketId: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { ticketId } = await context.params;
  const isAdmin = isSupportAdminEmail(session.user.email);

  await connectToDatabase();
  const ticket = await SupportTicket.findOne({ ticketId }).lean();
  if (!ticket) {
    return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  }

  if (ticket.userId !== session.user.id && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const msgQuery: Record<string, unknown> = { ticketId };
  if (!isAdmin) msgQuery.isInternalNote = false;

  const [messages, attachments, assignment, auditLogs] = await Promise.all([
    SupportMessage.find(msgQuery).sort({ createdAt: 1 }).lean(),
    SupportAttachment.find({ ticketId }).sort({ createdAt: 1 }).lean(),
    isAdmin ? SupportAgentAssignment.findOne({ ticketId }).lean() : null,
    isAdmin ? SupportAuditLog.find({ ticketId }).sort({ createdAt: -1 }).lean() : [],
  ]);

  return NextResponse.json({
    ticket,
    messages,
    attachments,
    assignment,
    auditLogs,
    isAdmin,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ ticketId: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { ticketId } = await context.params;
  const isAdmin = isSupportAdminEmail(session.user.email);

  await connectToDatabase();
  const ticket = await SupportTicket.findOne({ ticketId });
  if (!ticket) {
    return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  }

  if (ticket.userId !== session.user.id && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = (await req.json()) as {
    message?: string;
    isInternalNote?: boolean;
    action?: 'reply' | 'reopen';
  };

  if (body.action === 'reopen') {
    if (ticket.status !== 'Resolved') {
      return NextResponse.json({ error: 'Only resolved tickets can be reopened.' }, { status: 400 });
    }
    ticket.status = 'Open';
    await ticket.save();
    await SupportAuditLog.create({
      ticketId,
      actorId: session.user.id,
      actorEmail: session.user.email || '',
      action: 'TICKET_REOPENED',
    });
    return NextResponse.json({ ticket: ticket.toObject() });
  }

  const text = body.message?.trim();
  if (!text) {
    return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
  }

  const isInternal = Boolean(body.isInternalNote && isAdmin);
  const msg = await SupportMessage.create({
    ticketId,
    senderId: session.user.id,
    senderName: session.user.name || (isAdmin ? 'Support Agent' : 'User'),
    senderRole: isAdmin ? 'agent' : 'user',
    body: text,
    isInternalNote: isInternal,
  });

  if (!isInternal) {
    ticket.status = isAdmin ? 'Waiting for User' : 'Open';
    await ticket.save();
  }

  return NextResponse.json({ message: msg.toObject(), ticket: ticket.toObject() }, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ ticketId: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupportAdminEmail(session.user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { ticketId } = await context.params;
  const body = (await req.json()) as {
    status?: TicketStatus;
    priority?: TicketPriority;
    assignAgentEmail?: string;
  };

  await connectToDatabase();
  const ticket = await SupportTicket.findOne({ ticketId });
  if (!ticket) {
    return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  }

  if (body.status) ticket.status = body.status;
  if (body.priority) ticket.priority = body.priority;
  await ticket.save();

  if (body.assignAgentEmail) {
    await SupportAgentAssignment.findOneAndUpdate(
      { ticketId },
      { $set: { ticketId, agentEmail: body.assignAgentEmail, assignedBy: session.user.email || '' } },
      { upsert: true }
    );
  }

  await SupportAuditLog.create({
    ticketId,
    actorId: session.user.id,
    actorEmail: session.user.email || '',
    action: 'TICKET_UPDATED',
    details: JSON.stringify(body),
  });

  return NextResponse.json({ ticket: ticket.toObject() });
}
