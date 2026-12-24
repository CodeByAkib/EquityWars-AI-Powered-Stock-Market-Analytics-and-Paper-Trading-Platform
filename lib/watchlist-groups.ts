export interface WatchlistGroup {
  name: string;
  symbols: string[];
}

const STORAGE_KEY = 'equitywars:watchlist-groups:v2';

export function getWatchlistGroups(): WatchlistGroup[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WatchlistGroup[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWatchlistGroups(groups: WatchlistGroup[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
    window.dispatchEvent(new Event('watchlist-groups-updated'));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleSymbolInGroup(groupName: string, symbol: string): {
  groups: WatchlistGroup[];
  addedToGroup: boolean;
  inAnyGroup: boolean;
} {
  const sym = symbol.trim().toUpperCase();
  const groups = getWatchlistGroups();
  let addedToGroup = false;

  const next = groups.map((g) => {
    if (g.name !== groupName) return g;
    const exists = g.symbols.includes(sym);
    addedToGroup = !exists;
    return {
      ...g,
      symbols: exists ? g.symbols.filter((s) => s !== sym) : [...g.symbols, sym],
    };
  });

  saveWatchlistGroups(next);
  const inAnyGroup = next.some((g) => g.symbols.includes(sym));
  return { groups: next, addedToGroup, inAnyGroup };
}

export function createWatchlistGroup(name: string, initialSymbol?: string): WatchlistGroup[] {
  const trimmed = name.trim();
  if (!trimmed) return getWatchlistGroups();
  const groups = getWatchlistGroups();
  const existing = groups.find((g) => g.name.toLowerCase() === trimmed.toLowerCase());
  if (existing) {
    return initialSymbol ? toggleSymbolInGroup(existing.name, initialSymbol).groups : groups;
  }
  const next: WatchlistGroup[] = [
    ...groups,
    { name: trimmed, symbols: initialSymbol ? [initialSymbol.trim().toUpperCase()] : [] },
  ];
  saveWatchlistGroups(next);
  return next;
}
