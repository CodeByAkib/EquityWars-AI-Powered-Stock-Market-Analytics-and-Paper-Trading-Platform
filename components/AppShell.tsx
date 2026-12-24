'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import BrandLoader from '@/components/BrandLoader';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';
import type { AlertItemDTO } from '@/lib/actions/alert.actions';
import type { NotificationPreferences, ThemePreference } from '@/lib/account-preferences';

interface AppShellProps {
  user: User;
  initialStocks: StockWithWatchlistStatus[];
  alerts: AlertItemDTO[];
  themePreference: ThemePreference;
  notificationPreferences: NotificationPreferences;
  children: React.ReactNode;
}

export default function AppShell({
  user,
  initialStocks,
  alerts,
  themePreference,
  notificationPreferences,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(240);
  const [isResizing, setIsResizing] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const activeAlertsCount = alerts.filter((a) => a.isActive).length;

  useEffect(() => {
    setNavigatingTo(null);
  }, [pathname]);

  useEffect(() => {
    if (!navigatingTo) return;
    const timeout = setTimeout(() => {
      setNavigatingTo(null);
    }, 15000);
    return () => clearTimeout(timeout);
  }, [navigatingTo]);

  const handleNavigateStart = useCallback(
    (href: string) => {
      if (!href || pathname === href) return;
      setNavigatingTo(href);
    },
    [pathname]
  );

  const handleGlobalLinkCapture = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const anchor = (e.target as HTMLElement | null)?.closest('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      const target = anchor.getAttribute('target');
      if (!href || target === '_blank' || anchor.hasAttribute('download')) return;
      if (!href.startsWith('/')) return;
      const nextPath = href.split('?')[0].split('#')[0];
      if (!nextPath || nextPath === pathname) return;
      setNavigatingTo(href);
    },
    [pathname]
  );

  return (
    <div
      onClickCapture={handleGlobalLinkCapture}
      className={`min-h-screen bg-[var(--background)] text-[var(--foreground)] flex overflow-x-clip ${
        isResizing ? 'select-none cursor-ew-resize' : ''
      }`}
      style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties}
    >
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        activeAlertsCount={activeAlertsCount}
        width={sidebarWidth}
        onWidthChange={setSidebarWidth}
        isResizing={isResizing}
        onResizingChange={setIsResizing}
        isToggling={isToggling}
        onTogglingChange={setIsToggling}
        navigatingTo={navigatingTo}
        onNavigateStart={handleNavigateStart}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 overflow-x-clip lg:pl-[var(--sidebar-width)] ${
          isToggling ? 'lg:transition-[padding-left] lg:duration-300 lg:ease-in-out' : ''
        }`}
      >
        <Topbar
          user={user}
          initialStocks={initialStocks}
          alerts={alerts}
          themePreference={themePreference}
          notificationPreferences={notificationPreferences}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNavigateStart={handleNavigateStart}
        />

        <main className="relative flex-1 p-4 md:p-6 lg:p-8 max-w-screen-2xl w-full mx-auto animate-page-enter">
          {navigatingTo ? (
            <div className="min-h-[65vh] w-full flex items-center justify-center">
              <BrandLoader size="lg" label="Loading..." />
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
