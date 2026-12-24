'use client';

import Link from 'next/link';
import { Bell, Bookmark, CheckCircle2, Mail, Menu, Search, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import ThemeToggle from '@/components/ThemeToggle';
import UserDropdown from '@/components/UserDropdown';
import SearchCommand from '@/components/SearchCommand';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getMarketStatuses } from '@/lib/market-hours';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import {
  markAlertNotificationsReadAction,
  type AlertItemDTO,
} from '@/lib/actions/alert.actions';
import type { NotificationPreferences, ThemePreference } from '@/lib/account-preferences';

interface CustomAppNotification {
  id: string;
  title: string;
  description: string;
  badge?: string;
  href?: string;
  kind?: 'alert' | 'mail' | 'trade' | 'watchlist' | 'info';
  createdAt: string;
}

interface TopbarProps {
  user: User;
  initialStocks: StockWithWatchlistStatus[];
  alerts: AlertItemDTO[];
  themePreference: ThemePreference;
  notificationPreferences: NotificationPreferences;
  onOpenMobileMenu: () => void;
  onNavigateStart?: (href: string) => void;
}

function isAlertUnreadNotification(alert: AlertItemDTO): boolean {
  if (alert.isTriggered) {
    if (!alert.notificationReadAt) return true;
    if (!alert.triggeredAt) return false;
    return new Date(alert.notificationReadAt).getTime() < new Date(alert.triggeredAt).getTime();
  }

  // Newly created (untriggered) price alert notification until viewed
  if (!alert.notificationReadAt && alert.createdAt) {
    const ageMs = Date.now() - new Date(alert.createdAt).getTime();
    return ageMs >= 0 && ageMs < 24 * 60 * 60 * 1000;
  }

  return false;
}

export default function Topbar({
  user,
  initialStocks,
  alerts: initialAlerts,
  themePreference,
  notificationPreferences,
  onOpenMobileMenu,
  onNavigateStart,
}: TopbarProps) {
  const [statuses, setStatuses] = useState(() => getMarketStatuses());
  const [liveAlerts, setLiveAlerts] = useState<AlertItemDTO[]>(initialAlerts);
  const [locallyReadAtMap, setLocallyReadAtMap] = useState<Record<string, string>>({});
  const [customNotifications, setCustomNotifications] = useState<CustomAppNotification[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const pendingViewedIdsRef = useRef<string[]>([]);
  const pendingViewedCustomIdsRef = useRef<string[]>([]);
  const customStorageKey = `equitywar_custom_notifications_${user.id || user.email}`;
  const knownTriggeredRef = useRef<Set<string>>(
    new Set(initialAlerts.filter((a) => a.isTriggered).map((a) => a.id))
  );

  useEffect(() => {
    setLiveAlerts(initialAlerts);
  }, [initialAlerts]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(customStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCustomNotifications(parsed);
      }
    } catch {
      // Ignore storage errors
    }

    const onCustomNotification = (e: Event) => {
      const custom = (e as CustomEvent<CustomAppNotification>).detail;
      if (!custom?.id) return;
      setCustomNotifications((prev) => {
        const next = [custom, ...prev.filter((item) => item.id !== custom.id)].slice(0, 20);
        try {
          localStorage.setItem(customStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    };

    window.addEventListener('equitywar:notification', onCustomNotification);
    return () => window.removeEventListener('equitywar:notification', onCustomNotification);
  }, [customStorageKey]);

  useEffect(() => {
    const id = setInterval(() => {
      setStatuses(getMarketStatuses());
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  // Poll live alert triggers across the dashboard while in-app alerts are enabled
  useEffect(() => {
    if (!notificationPreferences.inAppPriceAlerts) return;

    let cancelled = false;
    const checkAlerts = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetch(`/api/alerts/live?_t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { alerts?: AlertItemDTO[] };
        if (cancelled || !Array.isArray(json.alerts)) return;

        for (const a of json.alerts) {
          if (a.isTriggered && !knownTriggeredRef.current.has(a.id)) {
            knownTriggeredRef.current.add(a.id);
            const targetTxt = formatCurrencyValue(a.threshold, a.currency);
            const hitTxt =
              typeof a.lastTriggeredPrice === 'number'
                ? formatCurrencyValue(a.lastTriggeredPrice, a.currency)
                : typeof a.currentPrice === 'number'
                  ? formatCurrencyValue(a.currentPrice, a.currency)
                  : targetTxt;
            toast.success(`${a.symbol} Price Alert Triggered!`, {
              description: `Target ${targetTxt} triggered at ${hitTxt}.`,
            });
          } else if (!a.isTriggered) {
            knownTriggeredRef.current.delete(a.id);
          }
        }
        setLiveAlerts(json.alerts);
      } catch {
        // Ignore transient polling failures
      }
    };

    const handleAlertsUpdated = () => {
      void checkAlerts();
    };
    window.addEventListener('equitywar:alerts-updated', handleAlertsUpdated);

    const pollMs = statuses.india.isOpen ? 10000 : 30000;
    const timer = setInterval(checkAlerts, pollMs);
    return () => {
      cancelled = true;
      window.removeEventListener('equitywar:alerts-updated', handleAlertsUpdated);
      clearInterval(timer);
    };
  }, [notificationPreferences.inAppPriceAlerts, statuses.india.isOpen]);

  const unreadNotifications = useMemo(() => {
    return liveAlerts.filter((a) => {
      const localReadAt = locallyReadAtMap[a.id];
      const merged: AlertItemDTO = localReadAt
        ? {
            ...a,
            notificationReadAt:
              !a.notificationReadAt || localReadAt > a.notificationReadAt
                ? localReadAt
                : a.notificationReadAt,
          }
        : a;
      return isAlertUnreadNotification(merged);
    });
  }, [liveAlerts, locallyReadAtMap]);

  const markNotificationsViewed = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const readIso = new Date().toISOString();
    setLocallyReadAtMap((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = readIso;
      return next;
    });
    markAlertNotificationsReadAction(ids).catch(() => {});
  }, []);

  const markCustomNotificationsViewed = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      setCustomNotifications((prev) => {
        const next = prev.filter((item) => !idSet.has(item.id));
        try {
          localStorage.setItem(customStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    [customStorageKey]
  );

  const totalUnreadCount = unreadNotifications.length + customNotifications.length;

  const handleNotificationDropdownChange = (open: boolean) => {
    setDropdownOpen(open);
    if (open) {
      pendingViewedIdsRef.current = unreadNotifications.map((a) => a.id);
      pendingViewedCustomIdsRef.current = customNotifications.map((n) => n.id);
    } else {
      if (pendingViewedIdsRef.current.length > 0) {
        const toClear = [...pendingViewedIdsRef.current];
        pendingViewedIdsRef.current = [];
        markNotificationsViewed(toClear);
      }
      if (pendingViewedCustomIdsRef.current.length > 0) {
        const customToClear = [...pendingViewedCustomIdsRef.current];
        pendingViewedCustomIdsRef.current = [];
        markCustomNotificationsViewed(customToClear);
      }
    }
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[var(--border)] bg-[var(--sidebar)]/90 backdrop-blur-md">
      <div className="h-full px-4 md:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 lg:hidden">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onOpenMobileMenu}
            className="h-9 w-9 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-[var(--foreground)]"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
        </div>

        {/* Global Dual-Market Search Trigger (Centered & Highlighted) */}
        <div className="flex-1 flex justify-center min-w-0 px-2">
          <div className="w-full max-w-xl">
            <SearchCommand
              renderAs="button"
              label="Search stocks..."
              initialStocks={initialStocks}
              customTrigger={
                <div className="w-full h-9 px-3.5 rounded-lg border border-indigo-500/40 bg-[var(--secondary-bg)]/95 shadow-[0_0_15px_rgba(99,102,241,0.12)] hover:border-indigo-400/70 hover:shadow-[0_0_20px_rgba(99,102,241,0.2)] transition-all flex items-center justify-between gap-2 text-sm text-[var(--foreground)]/80 cursor-pointer">
                  <span className="flex items-center gap-2 truncate">
                    <Search className="h-4 w-4 shrink-0 text-indigo-400" />
                    <span className="truncate">Search RELIANCE, TCS, HDFCBANK...</span>
                  </span>
                </div>
              }
            />
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-2.5">
          {/* Live Market Status Pills */}
          <div className="hidden xl:flex items-center gap-2">
            {[statuses.india].map((m) => (
              <div
                key={m.region}
                title={`${m.market} (${m.hoursLabel}) · ${m.detail}`}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-[var(--border)] bg-[var(--secondary-bg)]"
              >
                <span className="relative flex h-2 w-2">
                  {m.isOpen && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      m.isOpen ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                </span>
                <span className="text-[var(--muted-text)]">Market:</span>
                <span className={m.isOpen ? 'text-emerald-500 font-semibold' : 'text-[var(--muted-text)]'}>
                  {m.isOpen ? 'Open' : 'Close'}
                </span>
              </div>
            ))}
          </div>

          {notificationPreferences.inAppPriceAlerts ? (
            <DropdownMenu open={dropdownOpen} onOpenChange={handleNotificationDropdownChange}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="relative h-9 w-9 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-[var(--foreground)] hover:border-indigo-500/50 cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {totalUnreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {totalUnreadCount}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={8}
                collisionPadding={16}
                className="w-[calc(100vw-2rem)] max-w-sm sm:w-96 rounded-2xl bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] shadow-2xl p-1"
              >
                <DropdownMenuLabel className="flex items-center justify-between px-3 py-2">
                  <span>Notifications</span>
                  <div className="flex items-center gap-2">
                    {totalUnreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationsViewed(unreadNotifications.map((a) => a.id));
                          markCustomNotificationsViewed(customNotifications.map((n) => n.id));
                          pendingViewedIdsRef.current = [];
                          pendingViewedCustomIdsRef.current = [];
                        }}
                        className="text-[11px] font-medium text-indigo-500 hover:underline cursor-pointer"
                      >
                        Clear all
                      </button>
                    )}
                    <span className="text-xs font-normal text-[var(--muted-text)]">
                      {totalUnreadCount} new
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {totalUnreadCount === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[var(--muted-text)] space-y-2">
                    <div className="mx-auto h-9 w-9 rounded-full bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
                      <Bell className="h-4 w-4" />
                    </div>
                    <p className="font-semibold text-[var(--foreground)]">
                      No new notifications
                    </p>
                    <p className="leading-relaxed">
                      You&apos;ll be notified here for price alerts, paper trades, watchlist updates, emails, and account activity.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto">
                    {customNotifications.map((item) => {
                      const timeTxt = item.createdAt
                        ? new Intl.DateTimeFormat('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                            timeZone: 'Asia/Kolkata',
                          }).format(new Date(item.createdAt)) + ' IST'
                        : '';
                      const targetHref = item.href || '/dashboard';
                      const badgeCls =
                        item.kind === 'mail'
                          ? 'bg-[#FF6B00]/15 text-[#FF6B00]'
                          : item.kind === 'trade'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : item.kind === 'watchlist'
                              ? 'bg-sky-500/15 text-sky-500'
                              : 'bg-indigo-500/15 text-indigo-500 dark:text-indigo-400';

                      return (
                        <DropdownMenuItem key={item.id} asChild>
                          <Link
                            href={targetHref}
                            onClick={() => {
                              markCustomNotificationsViewed([item.id]);
                              pendingViewedCustomIdsRef.current =
                                pendingViewedCustomIdsRef.current.filter((id) => id !== item.id);
                              onNavigateStart?.(targetHref);
                            }}
                            className="flex items-start justify-between gap-3 py-2.5 px-3 cursor-pointer"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                {item.kind === 'mail' ? (
                                  <Mail className="h-3.5 w-3.5 text-[#FF6B00] shrink-0" />
                                ) : item.kind === 'trade' ? (
                                  <TrendingUp className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                ) : item.kind === 'watchlist' ? (
                                  <Bookmark className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                                ) : (
                                  <Bell className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                                )}
                                <p className="text-sm font-semibold truncate">{item.title}</p>
                              </div>
                              <p className="text-xs text-[var(--muted-text)] leading-snug">
                                {item.description}
                                {timeTxt ? ` · ${timeTxt}` : ''}
                              </p>
                            </div>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 mt-0.5 ${badgeCls}`}
                            >
                              {item.badge || 'Update'}
                            </span>
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                    {unreadNotifications.map((alert) => {
                      const targetTxt = formatCurrencyValue(alert.threshold, alert.currency);
                      const triggeredTxt =
                        typeof alert.lastTriggeredPrice === 'number'
                          ? formatCurrencyValue(alert.lastTriggeredPrice, alert.currency)
                          : typeof alert.currentPrice === 'number'
                            ? formatCurrencyValue(alert.currentPrice, alert.currency)
                            : targetTxt;
                      const eventTimestamp = alert.isTriggered
                        ? alert.triggeredAt
                        : alert.createdAt;
                      const eventTimeTxt = eventTimestamp
                        ? new Intl.DateTimeFormat('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                            timeZone: 'Asia/Kolkata',
                          }).format(new Date(eventTimestamp)) + ' IST'
                        : '';

                      return (
                        <DropdownMenuItem key={alert.id} asChild>
                          <Link
                            href={`/stocks/${alert.symbol}`}
                            onClick={() => {
                              markNotificationsViewed([alert.id]);
                              pendingViewedIdsRef.current = pendingViewedIdsRef.current.filter(
                                (id) => id !== alert.id
                              );
                              onNavigateStart?.(`/stocks/${alert.symbol}`);
                            }}
                            className="flex items-start justify-between gap-3 py-2.5 px-3 cursor-pointer"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                {alert.isTriggered ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                ) : (
                                  <Bell className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                                )}
                                <p className="text-sm font-semibold truncate">
                                  {alert.isTriggered
                                    ? `${alert.symbol} Price Triggered`
                                    : `${alert.symbol} Price Alert Created`}
                                </p>
                              </div>
                              <p className="text-xs text-[var(--muted-text)] leading-snug">
                                {alert.isTriggered ? (
                                  <>
                                    Your price alert for {alert.company} has been triggered at{' '}
                                    <span className="font-mono font-semibold text-[var(--foreground)]">
                                      {triggeredTxt}
                                    </span>{' '}
                                    (Target {alert.alertType === 'lower' ? '≤' : '≥'} {targetTxt})
                                    {eventTimeTxt ? ` · ${eventTimeTxt}` : ''}.
                                  </>
                                ) : (
                                  <>
                                    Your price alert for {alert.company} has been created (Target{' '}
                                    <span className="font-mono font-semibold text-[var(--foreground)]">
                                      {alert.alertType === 'lower' ? '≤' : '≥'} {targetTxt}
                                    </span>
                                    ){eventTimeTxt ? ` · ${eventTimeTxt}` : ''}.
                                  </>
                                )}
                              </p>
                            </div>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 mt-0.5 ${
                                alert.isTriggered
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : 'bg-indigo-500/15 text-indigo-500 dark:text-indigo-400'
                              }`}
                            >
                              {alert.isTriggered ? 'Triggered' : 'Created'}
                            </span>
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                  </div>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link
                    href="/settings"
                    onClick={() => onNavigateStart?.('/settings')}
                    className="w-full justify-center text-xs font-semibold text-indigo-500 cursor-pointer"
                  >
                    Notification Settings
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          <ThemeToggle preferredTheme={themePreference} />

          <UserDropdown user={user} onNavigateStart={onNavigateStart} />
        </div>
      </div>
    </header>
  );
}
