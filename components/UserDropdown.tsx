'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  ChevronDown,
  ChevronRight,
  FileChartColumnIncreasing,
  LifeBuoy,
  LogOut,
  Mail,
  ReceiptText,
  Settings2,
  SlidersHorizontal,
  UserRound,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { signOut } from '@/lib/actions/auth.actions';

interface SubMenuItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

interface MenuItem {
  name: string;
  icon: LucideIcon;
  href?: string;
  subItems?: SubMenuItem[];
}

const MENU_ITEMS: MenuItem[] = [
  {
    name: 'My Profile',
    icon: UserRound,
    href: '/profile',
  },
  {
    name: 'Trading & Wallet',
    icon: Wallet,
    subItems: [
      { name: 'Virtual Paper Wallet', href: '/paper-trading', icon: Wallet },
      { name: 'Paper Trading Orders', href: '/paper-trading/orders', icon: ReceiptText },
      { name: 'Open Positions', href: '/paper-trading/positions', icon: Briefcase },
      { name: 'Portfolio & Reports', href: '/portfolio', icon: FileChartColumnIncreasing },
    ],
  },
  {
    name: 'Settings',
    icon: Settings2,
    subItems: [
      { name: 'Account Details', href: '/profile/details', icon: UserRound },
      { name: 'Preferences & Security', href: '/settings', icon: SlidersHorizontal },
      { name: 'Price Alerts', href: '/alerts', icon: Bell },
    ],
  },
  {
    name: 'Refer & Invite',
    icon: UsersRound,
    href: '/refer',
  },
  {
    name: 'Contact Us',
    icon: Mail,
    href: '/contact',
  },
];

const UserDropdown = ({
  user,
  onNavigateStart,
}: {
  user: User;
  initialStocks?: StockWithWatchlistStatus[];
  onNavigateStart?: (href: string) => void;
}) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [menuHeight, setMenuHeight] = useState<number | undefined>(undefined);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLDivElement | null>(null);
  const subRef = useRef<HTMLDivElement | null>(null);

  const activeItem = active !== null ? MENU_ITEMS[active] : undefined;

  const initials = (user.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useLayoutEffect(() => {
    const target = active !== null ? subRef.current : mainRef.current;
    if (target) {
      setMenuHeight(target.offsetHeight);
    }
  }, [open, active]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
        setActive(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setActive(null);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const closeMenu = () => {
    setOpen(false);
    setActive(null);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      closeMenu();
      router.replace('/');
      router.refresh();
    }
  };

  const rowClass =
    'w-full h-11 px-4 flex items-center gap-3 text-sm font-medium text-[var(--foreground)]/90 hover:text-[var(--foreground)] hover:bg-[var(--accent)] transition-colors cursor-pointer text-left';

  return (
    <div ref={dropdownRef} className={`ew-dropdown ${open ? 'open' : ''}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            if (prev) setActive(null);
            return !prev;
          });
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open account menu"
        title={user.name || 'My Profile'}
        className="ew-trigger h-10 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--secondary-bg)] hover:border-indigo-500/60 pl-1 pr-2.5 transition-colors cursor-pointer"
      >
        <Avatar className="h-8 w-8">
          {user.image && <AvatarImage src={user.image} alt={`${user.name} profile picture`} />}
          <AvatarFallback className="bg-indigo-500 text-white text-xs font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="hidden sm:inline max-w-[110px] truncate text-xs font-semibold text-[var(--foreground)]">
          {user.name}
        </span>
        <ChevronDown className="ew-chevron h-3.5 w-3.5 text-[var(--muted-text)]" />
      </button>

      <div
        className="ew-menu"
        style={menuHeight ? { height: `${menuHeight}px` } : undefined}
        role="menu"
      >
        <div className={`ew-menu-inner ${active !== null ? 'open' : ''}`}>
          {/* Main Menu */}
          <div ref={mainRef} className="ew-main-menu py-1.5">
            <div className="px-4 py-2.5 border-b border-[var(--border)]">
              <p className="text-xs font-bold text-[var(--foreground)] truncate">{user.name}</p>
              <p className="text-[11px] text-[var(--muted-text)] truncate">{user.email}</p>
            </div>

            {MENU_ITEMS.map((item, i) => {
              const Icon = item.icon;
              if (item.href && !item.subItems) {
                const targetHref = item.href;
                return (
                  <Link
                    key={item.name}
                    href={targetHref}
                    onClick={() => {
                      onNavigateStart?.(targetHref);
                      closeMenu();
                    }}
                    className={rowClass}
                    role="menuitem"
                  >
                    <Icon className="h-4 w-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
                    <span className="flex-1 truncate">{item.name}</span>
                  </Link>
                );
              }

              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => item.subItems && setActive(i)}
                  className={rowClass}
                  role="menuitem"
                >
                  <Icon className="h-4 w-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
                  <span className="flex-1 truncate">{item.name}</span>
                  <ChevronRight className="h-4 w-4 text-[var(--muted-text)] shrink-0 ml-auto" />
                </button>
              );
            })}

            <div className="mt-1 pt-1 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="w-full h-11 px-4 flex items-center gap-3 text-sm font-semibold text-[#FF6B00] hover:bg-[#FF6B00]/10 transition-colors cursor-pointer disabled:opacity-50 text-left"
                role="menuitem"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>

          {/* Sliding Submenu */}
          <div
            ref={subRef}
            className={`ew-sub-menu py-1.5 ${activeItem?.subItems ? 'open' : ''}`}
          >
            {activeItem?.subItems && (
              <>
                <button
                  type="button"
                  onClick={() => setActive(null)}
                  className="w-full h-11 px-4 flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-300 border-b border-[var(--border)] hover:bg-[var(--accent)] transition-colors cursor-pointer text-left"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span className="truncate">{activeItem.name}</span>
                </button>

                {activeItem.subItems.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <Link
                      key={sub.name}
                      href={sub.href}
                      onClick={() => {
                        onNavigateStart?.(sub.href);
                        closeMenu();
                      }}
                      className={rowClass}
                      role="menuitem"
                    >
                      <SubIcon className="h-4 w-4 text-[var(--muted-text)] shrink-0" />
                      <span className="truncate">{sub.name}</span>
                    </Link>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserDropdown;
