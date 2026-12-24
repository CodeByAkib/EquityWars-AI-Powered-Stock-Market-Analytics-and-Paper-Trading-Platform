'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, ArrowUpRight } from 'lucide-react';
import { detectMarketMeta, formatCurrencyValue } from '@/lib/market-data/utils';

const STORAGE_KEY = 'equitywars_recently_viewed_v1';
const MAX_RECENT = 6;

export interface RecentStockEntry {
  symbol: string;
  company: string;
  price?: number;
  changePercent?: number;
  viewedAt: number;
}

export function TrackRecentlyViewed({
  symbol,
  company,
  price,
  changePercent,
}: {
  symbol: string;
  company: string;
  price?: number;
  changePercent?: number;
}) {
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed: RecentStockEntry[] = raw ? JSON.parse(raw) : [];
      const filtered = parsed.filter((item) => item.symbol !== symbol.toUpperCase());
      const next: RecentStockEntry[] = [
        {
          symbol: symbol.toUpperCase(),
          company,
          price,
          changePercent,
          viewedAt: Date.now(),
        },
        ...filtered,
      ].slice(0, MAX_RECENT);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, [symbol, company, price, changePercent]);

  return null;
}

export default function RecentlyViewed() {
  const [recent, setRecent] = useState<RecentStockEntry[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setRecent(JSON.parse(raw));
      }
    } catch {
      setRecent([]);
    }
  }, []);

  if (recent.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Clock className="h-4 w-4 text-indigo-400" />
          Recently Viewed Stocks
        </h2>
        <Link href="/explore" className="text-xs font-medium text-indigo-400 hover:underline">
          Explore more →
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {recent.map((item) => {
          const isPositive = (item.changePercent ?? 0) >= 0;
          return (
            <Link
              key={item.symbol}
              href={`/stocks/${item.symbol}`}
              className="fintech-card-hover p-3.5 flex flex-col justify-between gap-2 group"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-[var(--foreground)]">
                  {item.symbol}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted-text)] group-hover:text-indigo-400 transition-colors" />
              </div>
              <p className="text-xs text-[var(--muted-text)] truncate">{item.company}</p>
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="font-semibold font-mono">
                  {typeof item.price === 'number'
                    ? formatCurrencyValue(item.price, detectMarketMeta(item.symbol).currency)
                    : 'View'}
                </span>
                {typeof item.changePercent === 'number' && (
                  <span
                    className={`font-semibold ${
                      isPositive ? 'text-emerald-500' : 'text-red-500'
                    }`}
                  >
                    {isPositive ? '+' : ''}
                    {item.changePercent.toFixed(2)}%
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
