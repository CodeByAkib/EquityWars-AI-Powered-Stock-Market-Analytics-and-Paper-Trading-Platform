'use client';

import { useState } from 'react';
import { CheckCircle2, Mail, Phone, Send } from 'lucide-react';
import { toast } from 'sonner';
import { pushAppNotification } from '@/lib/notifications';

const HELP_TOPICS = [
  'Account Related',
  'Login / Registration Issue',
  'Stock Market Data Issue',
  'Chart Related Issue',
  'Paper Trading Issue',
  'Orders and Portfolio',
  'Wallet Related',
  'Technical Issue',
  'Feature Request',
  'Other',
] as const;

export default function ContactUsClient({
  defaultEmail = '',
  supportEmail = 'mdaquibkhan1133@gmail.com',
}: {
  defaultEmail?: string;
  supportEmail?: string;
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<string>('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicketId, setSubmittedTicketId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (!subject.trim() || !category || !message.trim()) {
      toast.error('Please fill in all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          subject: subject.trim(),
          category,
          message: message.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Failed to send message.');
        return;
      }
      setSubmittedTicketId(json.ticketId);
      setSubject('');
      setMessage('');
      toast.success(`Message sent! Reference ID: ${json.ticketId}`);
      pushAppNotification({
        title: 'Support Message Sent',
        description: `Your message has been received (Ref: ${json.ticketId}).`,
        badge: 'Sent',
        href: '/contact',
        kind: 'mail',
      });
    } catch {
      toast.error('Network error while sending message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-1.5">
        <h1 className="watchlist-title">Get in touch</h1>
        <p className="text-sm text-[var(--muted-text)]">
          Fill out this quick form and let us know how we can help.
        </p>
      </header>

      {submittedTicketId && (
        <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-[var(--foreground)]">
              Your message has been received.
            </p>
            <p className="text-[var(--muted-text)]">
              Reference Ticket ID: <strong className="font-mono text-cyan-400">{submittedTicketId}</strong>
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-4 shadow-sm"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1.5">
                Email <span className="text-rose-400">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1.5">
                What do you need help with? <span className="text-rose-400">*</span>
              </label>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:border-indigo-500"
              >
                <option value="" disabled>
                  Please select...
                </option>
                {HELP_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1.5">
              Subject <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your inquiry"
              className="w-full h-10 px-3.5 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--muted-text)] block mb-1.5">
              Let us know how we can help <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows={5}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Explain your issue or question in detail..."
              className="w-full p-3.5 rounded-xl bg-[var(--secondary-bg)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] cursor-pointer disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Sending message...' : 'Send message'}
          </button>
        </form>

        {/* Our Details Card */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-[var(--foreground)]">Our Details</h2>
          {supportEmail && (
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                <Mail className="h-4 w-4" />
              </div>
              <div className="text-xs space-y-0.5 min-w-0">
                <p className="font-semibold text-[var(--foreground)]">Support Email</p>
                <a
                  href={`mailto:${supportEmail}`}
                  className="text-cyan-600 dark:text-cyan-400 hover:underline break-all"
                >
                  {supportEmail}
                </a>
              </div>
            </div>
          )}
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Phone className="h-4 w-4" />
            </div>
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-[var(--foreground)]">Phone Number</p>
              <span className="text-indigo-600 dark:text-indigo-400 font-mono">
                +91 62074XXXXX
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

