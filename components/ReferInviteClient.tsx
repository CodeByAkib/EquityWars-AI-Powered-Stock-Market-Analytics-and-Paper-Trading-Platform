'use client';

import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  History,
  Link2,
  Mail,
  MessageCircle,
  Send,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SharingMethod } from '@/database/models/referral.model';

interface ActivityItem {
  _id: string;
  activityType: string;
  sharingMethod: SharingMethod;
  createdAt: string;
}

export default function ReferInviteClient({
  initialCode,
  initialActivities,
}: {
  initialCode: string;
  initialActivities: ActivityItem[];
}) {
  const [referralCode] = useState(initialCode);
  const [activities, setActivities] = useState<ActivityItem[]>(initialActivities);
  const [origin, setOrigin] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const inviteLink = origin
    ? `${origin}/sign-up?ref=${encodeURIComponent(referralCode)}`
    : `/sign-up?ref=${encodeURIComponent(referralCode)}`;

  const inviteMessage = `Hey! Join me on EquityWars, a platform to explore stocks, track market movements, analyze stocks and experience paper trading.\n\nJoin using my invitation link:\n\n${inviteLink}`;

  const recordActivity = async (sharingMethod: SharingMethod) => {
    try {
      const res = await fetch('/api/referrals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sharingMethod }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.activity) {
          setActivities((prev) => [json.activity, ...prev].slice(0, 50));
        }
      }
    } catch {
      // ignore background logging error
    }
  };

  const copyText = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through to legacy fallback
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyCode = async () => {
    const ok = await copyText(referralCode);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      toast.success('Referral code copied');
    } else {
      toast.error('Unable to copy referral code');
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyText(inviteLink);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      toast.success('Invitation link copied');
    } else {
      toast.error('Unable to copy invitation link');
    }
  };

  const handleWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(inviteMessage)}`, '_blank', 'noopener,noreferrer');
  };

  const handleTelegram = () => {
    recordActivity('Telegram');
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(
        'Hey! Join me on EquityWars, a platform to explore stocks, track market movements, analyze stocks and experience paper trading.'
      )}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleEmail = () => {
    recordActivity('Email');
    window.location.href = `mailto:?subject=${encodeURIComponent('Join me on EquityWars')}&body=${encodeURIComponent(
      inviteMessage
    )}`;
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Join EquityWars',
          text: inviteMessage,
          url: inviteLink,
        });
      } catch {
        // user cancelled native share
      }
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Hero Section (Groww-inspired) */}
      <section className="rounded-2xl border border-white/10 bg-[var(--card)] p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto h-20 w-20 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 flex items-center justify-center shadow-lg">
          <Gift className="h-10 w-10 text-emerald-400" />
        </div>

        <div className="space-y-2 max-w-md mx-auto">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
            Refer your friends to EquityWars
          </h1>
          <p className="text-sm text-[var(--muted-text)]">
            Invite your friends to EquityWars, and share the joy of investing with them!
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleWhatsApp}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-6 py-3 text-sm font-semibold text-white shadow-md transition-colors cursor-pointer"
          >
            <MessageCircle className="h-4 w-4" />
            Invite via WhatsApp
          </button>
          <button
            type="button"
            onClick={handleNativeShare}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[var(--secondary-bg)] hover:border-indigo-500/50 px-6 py-3 text-sm font-semibold text-[var(--foreground)] transition-colors cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            Share link
          </button>
        </div>

        <p className="text-xs text-[var(--muted-text)] underline decoration-dotted underline-offset-4">
          How do referrals work? Copy your code or link below and share with friends.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Unique Referral Code Card */}
        <section className="min-w-0 rounded-2xl border border-white/10 bg-[var(--card)] p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Gift className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Your Referral Code</h2>
              <p className="text-xs text-[var(--muted-text)]">Permanent unique code for your account</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3">
            <span className="font-mono text-lg font-bold tracking-wider text-cyan-400">
              {referralCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6B00] hover:bg-[#E55F00] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>
          </div>
        </section>

        {/* Personal Invitation Link Card */}
        <section className="min-w-0 rounded-2xl border border-white/10 bg-[var(--card)] p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
              <Link2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Personal Invitation Link</h2>
              <p className="text-xs text-[var(--muted-text)]">Direct sign-up link with your referral code</p>
            </div>
          </div>

          <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[var(--secondary-bg)] px-3.5 py-2.5">
            <span className="flex-1 min-w-0 font-mono text-xs text-slate-300 truncate">{inviteLink}</span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#FF6B00] hover:bg-[#E55F00] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </section>
      </div>

      {/* Invite History Section */}
      <section className="rounded-2xl border border-white/10 bg-[var(--card)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-[var(--foreground)]">Invite History</h2>
          </div>
          <span className="text-xs text-[var(--muted-text)]">{activities.length} activities</span>
        </div>

        {activities.length === 0 ? (
          <div className="py-10 text-center space-y-1.5 border border-dashed border-white/10 rounded-xl">
            <p className="text-sm font-medium text-[var(--foreground)]">No invitation activity yet</p>
            <p className="text-xs text-[var(--muted-text)]">
              Copy your code, copy your link, or share an invitation to see your history here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[var(--muted-text)] uppercase">
                  <th className="py-2.5 px-3">Activity</th>
                  <th className="py-2.5 px-3">Method</th>
                  <th className="py-2.5 px-3 text-right">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody>
                {activities.map((a) => (
                  <tr key={a._id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 font-medium text-[var(--foreground)]">{a.activityType}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-[11px] font-medium">
                        {a.sharingMethod}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[var(--muted-text)]">
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
