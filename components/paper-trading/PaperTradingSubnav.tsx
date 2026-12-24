'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  BarChart3,
  Briefcase,
  ClipboardList,
  Clock,
  History,
  Layers,
  LayoutDashboard,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  triggerPendingOrderSweepAction,
  updatePaperPreferencesAction,
} from '@/lib/actions/paper-trading.actions';

const SUBNAV_ITEMS = [
  { href: '/paper-trading', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/paper-trading/portfolio', label: 'Portfolio', icon: Briefcase },
  { href: '/paper-trading/positions', label: 'Positions', icon: Layers },
  { href: '/paper-trading/orders', label: 'Orders', icon: ClipboardList },
  { href: '/paper-trading/history', label: 'History', icon: History },
  { href: '/paper-trading/analytics', label: 'Analytics', icon: BarChart3 },
];

interface Props {
  hasAccount?: boolean;
  strictMarketHours?: boolean;
  marketStatuses?: {
    india: { isOpen: boolean; label: string; detail: string; hoursLabel: string };
  };
  onNewTradeClick?: () => void;
}

export default function PaperTradingSubnav({
  hasAccount = false,
  strictMarketHours = true,
  marketStatuses,
  onNewTradeClick,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [strict, setStrict] = useState(strictMarketHours);

  const toggleMarketHours = () => {
    const nextVal = !strict;
    startTransition(async () => {
      const res = await updatePaperPreferencesAction({ strictMarketHours: nextVal });
      if (!res.success) {
        toast.error(res.error || 'Could not update execution mode.');
        return;
      }
      setStrict(nextVal);
      toast.success(
        nextVal
          ? 'Strict Market Hours enabled: orders execute only during exchange sessions.'
          : '24×7 Practice Simulation enabled: market orders simulate immediate fills anytime.'
      );
      router.refresh();
    });
  };

  const handleSweep = () => {
    startTransition(async () => {
      const res = await triggerPendingOrderSweepAction();
      if (res.executed > 0) {
        toast.success(`Executed ${res.executed} matching pending order(s).`);
      } else {
        toast.info(`Checked ${res.checked} pending order(s); none triggered yet.`);
      }
      router.refresh();
    });
  };

  const navRef = useRef<HTMLElement | null>(null);
  const activeTabRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const nav = navRef.current;
    const activeEl = activeTabRef.current;
    if (!nav || !activeEl) return;
    const targetLeft = activeEl.offsetLeft - (nav.clientWidth - activeEl.clientWidth) / 2;
    nav.scrollLeft = Math.max(0, targetLeft);
  }, [pathname]);

  const isOverview = pathname === '/paper-trading';

  return (
    <div className="space-y-5">
      <nav
        ref={navRef}
        className="relative flex flex-nowrap items-center gap-2 overflow-x-auto pb-2.5 border-b border-[var(--border)] lg:grid lg:grid-cols-6 lg:overflow-visible lg:pb-2"
      >
        {SUBNAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              ref={active ? activeTabRef : undefined}
              href={item.href}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-3 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 lg:shrink ${
                active
                  ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/35 shadow-xs'
                  : 'text-[var(--muted-text)] hover:text-[var(--foreground)] hover:bg-[var(--secondary-bg)] border border-transparent'
              }`}
            >
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
