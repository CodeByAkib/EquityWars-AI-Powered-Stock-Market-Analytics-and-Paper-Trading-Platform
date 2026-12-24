import Link from 'next/link';
import SignOutButton from '@/components/SignOutButton';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  ArrowUpRight,
  FileChartColumnIncreasing,
  LifeBuoy,
  ReceiptText,
  Settings2,
  UserRound,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { auth } from '@/lib/better-auth/auth';

const PROFILE_OPTIONS = [
  {
    title: 'Virtual Paper Wallet',
    detail: 'Practice trading NSE/BSE equities with ₹50,000 virtual capital.',
    href: '/paper-trading',
    action: 'Open Paper Trading',
    icon: Wallet,
  },
  {
    title: 'Paper Trading Orders',
    detail: 'Inspect pending Limit/Stop-Loss orders, fills, and immutable ledger history.',
    href: '/paper-trading/orders',
    action: 'View Order Book',
    icon: ReceiptText,
  },
  {
    title: 'Reports',
    detail: 'Review your existing holdings and portfolio analytics.',
    href: '/portfolio',
    action: 'View portfolio analytics',
    icon: FileChartColumnIncreasing,
  },
  {
    title: 'Account Details',
    detail: 'View and update your personal profile information.',
    href: '/profile/details',
    action: 'Manage account details',
    icon: UserRound,
  },
  {
    title: 'Refer & Invite',
    href: '/refer',
    detail: 'Share your unique referral code and personal invitation link with friends.',
    status: 'Available',
    icon: UsersRound,
  },
  {
    title: 'Contact Us',
    href: '/contact',
    detail: 'Send us a message or view our contact details for help and inquiries.',
    status: 'Available',
    icon: LifeBuoy,
  },
];

export default async function ProfilePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect('/sign-in');

  const initials = session.user.name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="watchlist-title">My Account</h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/settings"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3.5 text-sm font-semibold text-[var(--foreground)] transition hover:border-indigo-500/50 hover:bg-[var(--accent)] sm:px-4"
          >
            <Settings2 className="h-4 w-4 text-indigo-500" />
            Settings
          </Link>
          <SignOutButton />
        </div>
      </header>

      <Link
        href="/profile/details"
        className="group flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm transition hover:border-indigo-500/50 sm:gap-5 sm:p-7"
      >
        <Avatar className="h-16 w-16 shrink-0 border-2 border-indigo-500/25 sm:h-20 sm:w-20">
          {session.user.image && (
            <AvatarImage src={session.user.image} alt={`${session.user.name} profile picture`} />
          )}
          <AvatarFallback className="bg-indigo-500/15 text-lg font-bold text-indigo-600 dark:text-sky-200">
            {initials || 'U'}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold text-[var(--foreground)] sm:text-xl">
            {session.user.name}
          </h2>
          <p className="mt-1 truncate text-sm text-[var(--muted-text)]">{session.user.email}</p>
          <p className="mt-2 text-xs font-semibold text-indigo-500 transition group-hover:text-sky-500">
            View personal profile details
          </p>
        </div>
        <ArrowUpRight className="h-5 w-5 shrink-0 text-[var(--muted-text)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-indigo-500" />
      </Link>

      <section aria-label="Profile options" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {PROFILE_OPTIONS.map(({ title, detail, href, icon: Icon }) => {
          const content = (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-500 dark:text-indigo-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2 className="font-semibold text-[var(--foreground)] leading-snug">{title}</h2>
                </div>
                {href && (
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--muted-text)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-indigo-500" />
                )}
              </div>
              <p className="text-sm leading-relaxed text-[var(--muted-text)]">{detail}</p>
            </>
          );

          return href ? (
            <Link
              key={title}
              href={href}
              className="group fintech-card-hover flex flex-col gap-3.5 p-5"
            >
              {content}
            </Link>
          ) : (
            <div key={title} className="fintech-card flex flex-col gap-3.5 p-5">
              {content}
            </div>
          );
        })}
      </section>
    </div>
  );
}
