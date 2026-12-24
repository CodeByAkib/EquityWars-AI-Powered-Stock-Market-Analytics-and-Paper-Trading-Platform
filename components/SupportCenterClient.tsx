'use client';

import { useMemo, useRef, useState } from 'react';
import {
  Bug,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  HelpCircle,
  LifeBuoy,
  Mail,
  MessageSquare,
  Paperclip,
  Search,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { SUPPORT_CATEGORIES, type FaqEntry } from '@/lib/support/faqs';
import type { TicketPriority, TicketStatus } from '@/database/models/support.model';

export interface TicketSummary {
  _id: string;
  ticketId: string;
  category: string;
  subject: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  isBugReport: boolean;
  createdAt: string;
  updatedAt: string;
}

interface TicketMessageItem {
  _id: string;
  senderName: string;
  senderRole: 'user' | 'agent';
  body: string;
  createdAt: string;
}

interface TicketAttachmentItem {
  _id: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
}

export default function SupportCenterClient({
  initialTickets,
  faqs,
  supportEmail,
}: {
  initialTickets: TicketSummary[];
  faqs: FaqEntry[];
  supportEmail?: string;
}) {
  const formRef = useRef<HTMLFormElement | null>(null);

  // FAQ state
  const [faqQuery, setFaqQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  // Tickets state
  const [tickets, setTickets] = useState<TicketSummary[]>(initialTickets);
  const [ticketSearch, setTicketSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  // New Ticket Form state
  const [category, setCategory] = useState<string>(SUPPORT_CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('Medium');
  const [isBugReport, setIsBugReport] = useState(false);
  const [attachment, setAttachment] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Ticket Detail Modal state
  const [selectedTicket, setSelectedTicket] = useState<TicketSummary | null>(null);
  const [messages, setMessages] = useState<TicketMessageItem[]>([]);
  const [attachments, setAttachments] = useState<TicketAttachmentItem[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return faqs.filter((f) => {
      if (activeCategory !== 'ALL' && f.category !== activeCategory) return false;
      if (!q) return true;
      return (
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });
  }, [faqs, faqQuery, activeCategory]);

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.ticketId.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [tickets, ticketSearch, statusFilter, priorityFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Only PNG, JPEG, or WEBP images are allowed.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Attachment must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        dataUrl: String(reader.result || ''),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      toast.error('Please enter a subject and description.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          subject: subject.trim(),
          description: description.trim(),
          priority,
          isBugReport,
          attachment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Failed to submit ticket.');
        return;
      }
      setTickets((prev) => [json.ticket, ...prev]);
      setSubject('');
      setDescription('');
      setAttachment(null);
      setIsBugReport(false);
      toast.success(`Ticket ${json.ticket.ticketId} created`);
    } catch {
      toast.error('Network error while creating ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const openTicketDetails = async (t: TicketSummary) => {
    setSelectedTicket(t);
    setMessages([]);
    setAttachments([]);
    try {
      const res = await fetch(`/api/support/${encodeURIComponent(t.ticketId)}`);
      if (!res.ok) return;
      const json = await res.json();
      setMessages(json.messages || []);
      setAttachments(json.attachments || []);
    } catch {
      toast.error('Failed to load ticket conversation.');
    }
  };

  const handleSendReply = async () => {
    if (!selectedTicket || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch(`/api/support/${encodeURIComponent(selectedTicket.ticketId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: replyText.trim(), action: 'reply' }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Failed to send reply.');
        return;
      }
      setMessages((m) => [...m, json.message]);
      setSelectedTicket(json.ticket);
      setTickets((prev) => prev.map((x) => (x.ticketId === json.ticket.ticketId ? json.ticket : x)));
      setReplyText('');
    } finally {
      setSendingReply(false);
    }
  };

  const handleReopen = async () => {
    if (!selectedTicket) return;
    const res = await fetch(`/api/support/${encodeURIComponent(selectedTicket.ticketId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reopen' }),
    });
    if (res.ok) {
      const json = await res.json();
      setSelectedTicket(json.ticket);
      setTickets((prev) => prev.map((x) => (x.ticketId === json.ticket.ticketId ? json.ticket : x)));
      toast.success('Ticket reopened');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* 1. Support Header */}
      <header className="rounded-2xl border border-white/10 bg-[var(--card)] p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-xs font-semibold text-indigo-300">
            <Clock className="h-3.5 w-3.5 text-cyan-400" />
            24×7 Automated Ticket Portal
          </div>
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
            How Can We Help You?
          </h1>
          <p className="text-sm text-[var(--muted-text)] mt-1">
            Welcome to EquityWars Support. Find answers to your questions or contact our support team for assistance.
          </p>
        </div>

        {/* Search Help Center */}
        <div className="relative max-w-xl">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted-text)]" />
          <input
            type="text"
            value={faqQuery}
            onChange={(e) => setFaqQuery(e.target.value)}
            placeholder="Search help articles & FAQs..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-[var(--secondary-bg)] border border-white/10 text-sm text-[var(--foreground)] focus:outline-none focus:border-indigo-500"
          />
        </div>
      </header>

      {/* 2. Contact Support Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => {
            setIsBugReport(false);
            formRef.current?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="rounded-2xl border border-white/10 bg-[var(--card)] hover:border-indigo-500/50 p-5 text-left transition-colors cursor-pointer space-y-2"
        >
          <div className="h-10 w-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <h2 className="font-semibold text-sm text-[var(--foreground)]">Submit a Ticket</h2>
          <p className="text-xs text-[var(--muted-text)]">Create a tracked support ticket and get responses.</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsBugReport(true);
            setCategory('Technical Issues');
            setPriority('High');
            formRef.current?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="rounded-2xl border border-white/10 bg-[var(--card)] hover:border-amber-500/50 p-5 text-left transition-colors cursor-pointer space-y-2"
        >
          <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
            <Bug className="h-5 w-5" />
          </div>
          <h2 className="font-semibold text-sm text-[var(--foreground)]">Report a Bug</h2>
          <p className="text-xs text-[var(--muted-text)]">Report application errors with screenshots.</p>
        </button>

        {supportEmail ? (
          <a
            href={`mailto:${supportEmail}`}
            className="rounded-2xl border border-white/10 bg-[var(--card)] hover:border-cyan-500/50 p-5 text-left transition-colors space-y-2"
          >
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
              <Mail className="h-5 w-5" />
            </div>
            <h2 className="font-semibold text-sm text-[var(--foreground)]">Email Support</h2>
            <p className="text-xs text-[var(--muted-text)]">{supportEmail}</p>
          </a>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[var(--card)] p-5 text-left space-y-2 opacity-80">
            <div className="h-10 w-10 rounded-xl bg-slate-500/15 text-slate-400 flex items-center justify-center">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h2 className="font-semibold text-sm text-[var(--foreground)]">Ticket Support Active</h2>
            <p className="text-xs text-[var(--muted-text)]">Submit a ticket below for tracked assistance.</p>
          </div>
        )}
      </section>

      {/* 3. Help Center & FAQs */}
      <section className="rounded-2xl border border-white/10 bg-[var(--card)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-cyan-400" />
          <h2 className="text-base font-bold text-[var(--foreground)]">Help Center &amp; FAQs</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              activeCategory === 'ALL'
                ? 'bg-indigo-600 text-white'
                : 'bg-[var(--secondary-bg)] text-[var(--muted-text)] hover:text-white'
            }`}
          >
            All Categories
          </button>
          {SUPPORT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                activeCategory === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-[var(--secondary-bg)] text-[var(--muted-text)] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filteredFaqs.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--muted-text)]">
            No matching FAQ articles found. Try another search or submit a ticket below.
          </p>
        ) : (
          <div className="space-y-2">
            {filteredFaqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="rounded-xl border border-white/10 bg-[var(--secondary-bg)]/60">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium cursor-pointer"
                  >
                    <span>{faq.question}</span>
                    {isOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-3.5 text-xs leading-relaxed text-[var(--muted-text)] border-t border-white/5 pt-2.5">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. My Support Tickets */}
      <section className="rounded-2xl border border-white/10 bg-[var(--card)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-bold text-[var(--foreground)]">My Support Tickets</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={ticketSearch}
              onChange={(e) => setTicketSearch(e.target.value)}
              placeholder="Search ID or subject..."
              className="h-8 px-3 rounded-lg bg-[var(--secondary-bg)] border border-white/10 text-xs"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 px-2 rounded-lg bg-[var(--secondary-bg)] border border-white/10 text-xs"
            >
              <option value="ALL">All Status</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Waiting for User">Waiting for User</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-8 px-2 rounded-lg bg-[var(--secondary-bg)] border border-white/10 text-xs"
            >
              <option value="ALL">All Priority</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
        </div>

        {filteredTickets.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--muted-text)] border border-dashed border-white/10 rounded-xl">
            No support tickets found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[var(--muted-text)] uppercase">
                  <th className="py-2.5 px-3">Ticket ID</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Updated</th>
                </tr>
              </thead>
              <tbody>
                {filteredTickets.map((t) => (
                  <tr
                    key={t.ticketId}
                    onClick={() => openTicketDetails(t)}
                    className="border-b border-white/5 hover:bg-white/[0.03] cursor-pointer"
                  >
                    <td className="py-3 px-3 font-mono font-semibold text-cyan-400">{t.ticketId}</td>
                    <td className="py-3 px-3 font-medium text-[var(--foreground)]">{t.subject}</td>
                    <td className="py-3 px-3 text-[var(--muted-text)]">{t.category}</td>
                    <td className="py-3 px-3">{t.priority}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-[11px] font-medium">
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[var(--muted-text)]">
                      {new Date(t.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5. Submit a Ticket Form */}
      <form
        ref={formRef}
        onSubmit={handleCreateTicket}
        className="rounded-2xl border border-white/10 bg-[var(--card)] p-5 sm:p-6 space-y-4"
      >
        <h2 className="text-base font-bold text-[var(--foreground)]">
          {isBugReport ? 'Report a Bug' : 'Submit a Support Ticket'}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1">Issue Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[var(--secondary-bg)] border border-white/10 text-sm"
            >
              {SUPPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TicketPriority)}
              className="w-full h-9 px-3 rounded-lg bg-[var(--secondary-bg)] border border-white/10 text-sm"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1">Subject</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief summary of your issue"
            required
            className="w-full h-9 px-3 rounded-lg bg-[var(--secondary-bg)] border border-white/10 text-sm"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1">Detailed Description</label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened, steps to reproduce, or what you need help with..."
            required
            className="w-full p-3 rounded-lg bg-[var(--secondary-bg)] border border-white/10 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 bg-[var(--secondary-bg)] text-xs cursor-pointer hover:border-indigo-500/50">
            <Paperclip className="h-3.5 w-3.5 text-cyan-400" />
            <span>{attachment ? attachment.fileName : 'Attach Screenshot (PNG/JPG/WEBP, max 2MB)'}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} className="hidden" />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-6 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] cursor-pointer disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </div>
      </form>

      {/* Ticket Details & Conversation Modal */}
      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedTicket(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4 max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <span className="font-mono text-xs font-bold text-cyan-400">{selectedTicket.ticketId}</span>
                <h3 className="text-base font-bold text-white mt-0.5">{selectedTicket.subject}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedTicket.category} · {selectedTicket.priority} · Status: <strong>{selectedTicket.status}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setSelectedTicket(null)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {messages.map((m) => (
                <div
                  key={m._id}
                  className={`rounded-xl p-3 text-xs space-y-1 ${
                    m.senderRole === 'agent'
                      ? 'bg-indigo-500/15 border border-indigo-500/30'
                      : 'bg-white/5 border border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <strong className="text-white">{m.senderName}</strong>
                    <span>{new Date(m.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-slate-200 whitespace-pre-wrap">{m.body}</p>
                </div>
              ))}

              {attachments.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-slate-300">Attachments</p>
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((att) => (
                      <a
                        key={att._id}
                        href={att.dataUrl}
                        download={att.fileName}
                        className="text-xs text-cyan-400 underline"
                      >
                        {att.fileName}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 pt-3 flex gap-2">
              {selectedTicket.status === 'Resolved' ? (
                <button
                  type="button"
                  onClick={handleReopen}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white cursor-pointer"
                >
                  Reopen Ticket
                </button>
              ) : (
                <>
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="flex-1 h-9 px-3 rounded-lg bg-[#1E293B] border border-white/10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSendReply}
                    disabled={sendingReply}
                    className="px-5 py-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] text-xs font-semibold text-white transition-all duration-200 cursor-pointer disabled:opacity-50"
                  >
                    {sendingReply ? 'Sending...' : 'Reply'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
