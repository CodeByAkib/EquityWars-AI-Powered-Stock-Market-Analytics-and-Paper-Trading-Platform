'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import { Bookmark, Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { pushAppNotification } from '@/lib/notifications';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toggleWatchlistItem } from '@/lib/actions/watchlist.actions';
import {
  createWatchlistGroup,
  getWatchlistGroups,
  toggleSymbolInGroup,
  type WatchlistGroup,
} from '@/lib/watchlist-groups';

const WatchlistButton = ({
  symbol,
  company,
  isInWatchlist,
  showTrashIcon = false,
  type = 'button',
  iconVariant = 'star',
  onWatchlistChange,
}: WatchlistButtonProps & { iconVariant?: 'star' | 'bookmark' }) => {
  const [added, setAdded] = useState<boolean>(!!isInWatchlist);
  const [modalOpen, setModalOpen] = useState(false);
  const [groups, setGroups] = useState<WatchlistGroup[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setAdded(!!isInWatchlist);
  }, [isInWatchlist]);

  useEffect(() => {
    if (modalOpen) {
      setGroups(getWatchlistGroups());
      setCreating(false);
      setNewName('');
    }
  }, [modalOpen]);

  const label = useMemo(() => {
    if (type === 'icon') return '';
    if (isPending) return added ? 'Removing...' : 'Adding...';
    return added ? 'Remove from Watchlist' : 'Add to Watchlist';
  }, [added, isPending, type]);

  const syncServerWatchlist = (shouldBeAdded: boolean) => {
    if (shouldBeAdded === added) return;
    setAdded(shouldBeAdded);
    startTransition(async () => {
      const result = await toggleWatchlistItem(symbol, company);
      if (result.success) {
        onWatchlistChange?.(symbol, result.isInWatchlist);
      }
    });
  };

  const handleToggleGroup = (groupName: string) => {
    const { groups: nextGroups, addedToGroup, inAnyGroup } = toggleSymbolInGroup(groupName, symbol);
    setGroups(nextGroups);
    syncServerWatchlist(inAnyGroup);

    const msg = addedToGroup
      ? `${symbol.toUpperCase()} added to ${groupName}`
      : `${symbol.toUpperCase()} removed from ${groupName}`;
    toast.success(msg);
    pushAppNotification({
      title: addedToGroup ? 'Added to Watchlist' : 'Removed from Watchlist',
      description: msg,
      badge: addedToGroup ? 'Added' : 'Removed',
      href: '/watchlist',
      kind: 'watchlist',
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const next = createWatchlistGroup(trimmed, symbol);
    setGroups(next);
    setNewName('');
    setCreating(false);
    syncServerWatchlist(true);
    const msg = `${symbol.toUpperCase()} added to ${trimmed}`;
    toast.success(msg);
    pushAppNotification({
      title: 'Watchlist Created',
      description: msg,
      badge: 'Watchlist',
      href: '/watchlist',
      kind: 'watchlist',
    });
  };

  const modal = (
    <Dialog open={modalOpen} onOpenChange={setModalOpen}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] p-4 sm:p-5 shadow-2xl gap-3">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="text-base sm:text-lg font-bold">Add Stock to</DialogTitle>
          <DialogDescription className="text-xs text-[var(--muted-text)] truncate">
            {symbol.toUpperCase()} · {company}
          </DialogDescription>
        </DialogHeader>

        {groups.length > 0 && (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
            {groups.map((g) => {
              const inGroup = g.symbols.includes(symbol.toUpperCase());
              return (
                <button
                  key={g.name}
                  type="button"
                  onClick={() => handleToggleGroup(g.name)}
                  className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    inGroup
                      ? 'border-emerald-500/45 bg-emerald-500/10'
                      : 'border-[var(--border)] bg-[var(--secondary-bg)]/60 hover:bg-[var(--secondary-bg)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        inGroup
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500'
                          : 'border-[var(--border)] bg-[var(--card)] text-emerald-500'
                      }`}
                    >
                      {inGroup ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </div>
                    <span className="text-sm font-medium truncate">{g.name}</span>
                  </div>
                  <span className="text-[11px] text-[var(--muted-text)] shrink-0 font-mono">
                    {g.symbols.length} {g.symbols.length === 1 ? 'item' : 'items'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {creating ? (
          <form onSubmit={handleCreateSubmit} className="space-y-2.5 pt-1">
            <input
              type="text"
              autoFocus
              required
              maxLength={40}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter watchlist name (e.g. Tech Picks)"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)] text-sm text-[var(--foreground)] focus:outline-none focus:border-emerald-500"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setNewName('');
                }}
                className="flex-1 h-9 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)] text-xs font-semibold text-[var(--muted-text)] hover:text-[var(--foreground)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                Create &amp; Add
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-dashed border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10 transition-colors cursor-pointer"
          >
            <div className="h-8 w-8 rounded-lg border border-emerald-500/30 bg-emerald-500/15 flex items-center justify-center text-emerald-500 shrink-0">
              <Plus className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              Create New Watchlist
            </span>
          </button>
        )}
      </DialogContent>
    </Dialog>
  );

  if (type === 'icon') {
    return (
      <>
        <button
          type="button"
          disabled={isPending}
          title={added ? `Manage ${symbol} watchlists` : `Add ${symbol} to watchlist`}
          aria-label={added ? `Manage ${symbol} watchlists` : `Add ${symbol} to watchlist`}
          className={`watchlist-icon-btn ${added ? 'watchlist-icon-added' : ''}`}
          onClick={() => setModalOpen(true)}
        >
          {iconVariant === 'bookmark' ? (
            <Bookmark
              className={`h-4 w-4 sm:h-5 sm:w-5 transition-colors ${
                added ? 'fill-amber-400 text-amber-400' : 'text-[var(--foreground)]'
              }`}
            />
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill={added ? '#FACC15' : 'none'}
              stroke="#FACC15"
              strokeWidth="1.5"
              className="watchlist-star"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.385a.563.563 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345l2.125-5.111z"
              />
            </svg>
          )}
        </button>
        {modal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        disabled={isPending}
        className={`watchlist-btn ${added ? 'watchlist-remove' : ''}`}
        onClick={() => setModalOpen(true)}
      >
        {showTrashIcon && added ? (
          <Bookmark className="w-4 h-4 mr-2 fill-current" />
        ) : null}
        <span>{label}</span>
      </button>
      {modal}
    </>
  );
};

export default WatchlistButton;
