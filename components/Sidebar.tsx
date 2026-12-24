'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Compass,
  Star,
  Newspaper,
  Bell,
  Sparkles,
  Briefcase,
  CandlestickChart,
  Loader2,
  UserRound,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';

const MIN_WIDTH = 56;
const MAX_WIDTH = 240;

const SIDEBAR_LINKS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/explore', label: 'Explore Stocks', icon: Compass },
  { href: '/watchlist', label: 'Watchlist', icon: Star },
  { href: '/news', label: 'Market News', icon: Newspaper },
  { href: '/alerts', label: 'Alerts', icon: Bell },
  { href: '/insights', label: 'AI Insights', icon: Sparkles },
  { href: '/portfolio', label: 'Portfolio', icon: Briefcase },
  { href: '/paper-trading', label: 'Paper Trading', icon: CandlestickChart },
  { href: '/profile', label: 'Profile', icon: UserRound },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
  activeAlertsCount?: number;
  width?: number;
  onWidthChange?: (width: number) => void;
  isResizing?: boolean;
  onResizingChange?: (resizing: boolean) => void;
  isToggling?: boolean;
  onTogglingChange?: (toggling: boolean) => void;
  navigatingTo?: string | null;
  onNavigateStart?: (href: string) => void;
}

export default function Sidebar({
  mobileOpen,
  onClose,
  activeAlertsCount = 0,
  width = MAX_WIDTH,
  onWidthChange,
  isResizing = false,
  onResizingChange,
  isToggling = false,
  onTogglingChange,
  navigatingTo = null,
  onNavigateStart,
}: SidebarProps) {
  const pathname = usePathname();
  const sidebarRef = useRef<HTMLElement | null>(null);
  const resizingRef = useRef(false);

  const collapsed = width <= MIN_WIDTH;

  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      if (!resizingRef.current || !sidebarRef.current) return;
      const { left } = sidebarRef.current.getBoundingClientRect();
      let newWidth = event.clientX - left;
      newWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, newWidth));
      onWidthChange?.(newWidth);
    };

    const onUp = () => {
      if (!resizingRef.current) return;
      resizingRef.current = false;
      onResizingChange?.(false);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [onWidthChange, onResizingChange]);

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    resizingRef.current = true;
    onResizingChange?.(true);
  };

  const handleDoubleClick = () => {
    const el = sidebarRef.current;
    if (!el) return;
    const willCollapse = el.getBoundingClientRect().width > MIN_WIDTH;

    onTogglingChange?.(true);
    onWidthChange?.(willCollapse ? MIN_WIDTH : MAX_WIDTH);

    const onEnd = (event: TransitionEvent) => {
      if (event.target !== el || event.propertyName !== 'width') return;
      onTogglingChange?.(false);
      el.removeEventListener('transitionend', onEnd);
    };
    el.addEventListener('transitionend', onEnd);
  };

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard' || pathname.startsWith('/markets/');
    if (href === '/profile') return pathname.startsWith('/profile') || pathname === '/settings';
    return pathname.startsWith(href);
  };

  const renderNavContent = (isCollapsed: boolean) => (
    <div
      className={`flex h-full flex-col justify-between pb-5 ${
        isCollapsed ? 'px-1.5' : 'px-3.5'
      } ${isResizing || !isCollapsed ? 'overflow-hidden' : 'overflow-visible'}`}
    >
      <div>
        <div
          className={`flex h-16 items-center ${
            isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
          } border-b border-[var(--border)]`}
        >
          <Link href="/" onClick={onClose} className="flex items-center gap-2.5 min-w-0">
            <BrandLogo compact={isCollapsed} />
          </Link>
          {!isCollapsed && (
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-md text-[var(--muted-text)] hover:text-[var(--foreground)] hover:bg-[var(--accent)]"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="mt-5">
          <nav className="space-y-1">
            {SIDEBAR_LINKS.map(({ href, label, icon: Icon }) => {
              const active = navigatingTo ? navigatingTo === href : isActive(href);
              const isLoadingItem = navigatingTo === href;
              return (
                <div key={href}>
                  <Link
                    href={href}
                    onClick={() => {
                      onNavigateStart?.(href);
                      onClose();
                    }}
                    className={`group relative flex items-center ${
                      isCollapsed ? 'justify-center px-0 h-11' : 'justify-between px-3 py-2.5'
                    } rounded-lg text-sm font-medium transition-all duration-150 ${
                      isResizing ? 'pointer-events-none' : ''
                    } ${
                      active
                        ? 'bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 border border-indigo-500/30 shadow-xs'
                        : 'text-[var(--muted-text)] hover:text-[var(--foreground)] hover:bg-[var(--accent)] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {isLoadingItem ? (
                        <Loader2 className="h-[18px] w-[18px] shrink-0 animate-spin text-indigo-500 dark:text-indigo-400" />
                      ) : (
                        <Icon
                          className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                            active
                              ? 'text-indigo-500 dark:text-indigo-400'
                              : 'text-[var(--muted-text)] group-hover:text-[var(--foreground)]'
                          }`}
                        />
                      )}
                      {isCollapsed ? (
                        <span className="pointer-events-none absolute left-[64px] z-50 flex h-7 items-center whitespace-nowrap rounded-lg bg-black/80 px-2.5 text-xs font-medium text-white opacity-0 shadow-lg backdrop-blur-[30px] transition-opacity duration-300 group-hover:opacity-100">
                          {label}
                        </span>
                      ) : (
                        <span className="truncate">{label}</span>
                      )}
                    </span>

                    {!isCollapsed && href === '/alerts' && activeAlertsCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-indigo-500 text-white">
                        {activeAlertsCount}
                      </span>
                    )}
                  </Link>
                </div>
              );
            })}
          </nav>
        </div>
      </div>

      {!isCollapsed && (
        <div className="px-2 pt-4 mt-4 border-t border-[var(--border)]">
          <div className="rounded-xl p-3 bg-indigo-500/10 border border-indigo-500/20">
            <p className="text-xs font-semibold text-indigo-500 dark:text-indigo-300">
              AI Market Assistant
            </p>
            <p className="text-[11px] text-[var(--muted-text)] mt-1 leading-relaxed">
              Gemini insights across NSE/BSE equities.
            </p>
            <Link
              href="/insights"
              onClick={() => {
                onNavigateStart?.('/insights');
                onClose();
              }}
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-500 dark:text-indigo-400 hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Open AI Insights
            </Link>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        ref={sidebarRef}
        style={{ width: `${width}px` }}
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 z-40 bg-[var(--sidebar)]/90 backdrop-blur-[30px] border-r border-[var(--sidebar-border)] ${
          isToggling ? 'transition-[width] duration-300 ease-in-out' : ''
        }`}
      >
        <div
          onMouseDown={handleMouseDown}
          onDoubleClick={handleDoubleClick}
          title="Drag to resize or double-click to collapse"
          className="absolute top-8 -right-[5px] bottom-8 w-[5px] rounded-[5px] cursor-ew-resize transition-colors duration-300 hover:bg-white/20 z-50"
        />
        {renderNavContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[80vw] h-full bg-[var(--sidebar)] border-r border-[var(--sidebar-border)] shadow-2xl z-10">
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
