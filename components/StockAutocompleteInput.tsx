'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, TrendingUp } from 'lucide-react';
import { getLiveStockQuoteAction, searchStocks } from '@/lib/actions/finnhub.actions';
import { formatCurrencyValue } from '@/lib/market-data/utils';
import { useDebounce } from '@/hooks/useDebounce';

interface StockAutocompleteInputProps {
  value: string;
  onChange: (symbol: string) => void;
  onSelectStock?: (stock: StockWithWatchlistStatus) => void;
  placeholder?: string;
  required?: boolean;
  showSelectedQuote?: boolean;
}

export default function StockAutocompleteInput({
  value,
  onChange,
  onSelectStock,
  placeholder = 'Search stock name or symbol (e.g. IRCTC, Swiggy, Reliance)...',
  required = false,
  showSelectedQuote = true,
}: StockAutocompleteInputProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<StockWithWatchlistStatus[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedQuote, setSelectedQuote] = useState<{
    symbol: string;
    companyName: string;
    currency: 'INR' | 'USD';
    exchange: string;
    price?: number;
    changePercent?: number;
  } | null>(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    const onOutsideClick = (e: PointerEvent | MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onOutsideClick);
    return () => document.removeEventListener('pointerdown', onOutsideClick);
  }, []);

  // Fetch live quote if user passes a pre-filled symbol or clicks a quick-select pill
  useEffect(() => {
    if (!showSelectedQuote) return;
    const trimmed = value.trim().toUpperCase();
    if (!trimmed) {
      setSelectedQuote(null);
      return;
    }

    const looksComplete =
      trimmed.endsWith('.NS') ||
      trimmed.endsWith('.BO') ||
      (selectedQuote?.symbol === trimmed && typeof selectedQuote.price === 'number');

    if (!looksComplete) return;
    if (selectedQuote?.symbol === trimmed && typeof selectedQuote.price === 'number') return;

    let cancelled = false;
    getLiveStockQuoteAction(trimmed)
      .then((q) => {
        if (!cancelled && typeof q.price === 'number') {
          setSelectedQuote(q);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [value, showSelectedQuote, selectedQuote]);

  const fetchSuggestions = async () => {
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const results = await searchStocks(trimmed);
      setSuggestions(results);
      setActiveIndex(-1);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  };

  const debouncedFetch = useDebounce(fetchSuggestions, 250);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setOpen(false);
      setLoading(false);
      return;
    }

    // Only open autocomplete dropdown while the user is actively typing in the input
    if (typeof document !== 'undefined' && document.activeElement !== inputRef.current) {
      setOpen(false);
      setLoading(false);
      return;
    }

    setOpen(true);
    setLoading(true);
    debouncedFetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const handleSelect = (stock: StockWithWatchlistStatus) => {
    skipNextFetchRef.current = true;
    const currency: 'INR' | 'USD' = 'INR';

    onChange(stock.symbol);
    onSelectStock?.(stock);
    setOpen(false);
    setActiveIndex(-1);

    if (typeof stock.price === 'number') {
      setSelectedQuote({
        symbol: stock.symbol,
        companyName: stock.name,
        currency,
        exchange: stock.exchange,
        price: stock.price,
        changePercent: stock.changePercent,
      });
    } else if (showSelectedQuote) {
      getLiveStockQuoteAction(stock.symbol)
        .then((q) => setSelectedQuote(q))
        .catch(() => {});
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
      e.preventDefault();
      handleSelect(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative space-y-2">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          required={required}
          value={value}
          onChange={(e) => {
            setSelectedQuote(null);
            onChange(e.target.value.toUpperCase());
          }}
          onFocus={() => {
            if (suggestions.length > 0 && value.trim().length >= 2) {
              setOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full h-10 px-3 pr-9 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-sm font-mono uppercase text-[var(--foreground)] placeholder:normal-case placeholder:font-sans placeholder:text-[var(--muted-text)] focus:outline-none focus:border-indigo-500"
        />
        {loading && (
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400 absolute right-3 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {/* Live Selected Quote Readout */}
      {showSelectedQuote && selectedQuote && typeof selectedQuote.price === 'number' && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--secondary-bg)] text-xs">
          <div className="min-w-0 truncate">
            <span className="font-semibold text-[var(--foreground)]">
              {selectedQuote.companyName}
            </span>
            <span className="text-[var(--muted-text)] ml-1.5 font-mono">
              ({selectedQuote.exchange})
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 font-mono">
            <span className="font-bold text-[var(--foreground)]">
              {formatCurrencyValue(selectedQuote.price, selectedQuote.currency)}
            </span>
            {typeof selectedQuote.changePercent === 'number' && (
              <span
                className={`font-semibold ${
                  selectedQuote.changePercent >= 0 ? 'text-emerald-500' : 'text-red-500'
                }`}
              >
                {selectedQuote.changePercent >= 0 ? '+' : ''}
                {selectedQuote.changePercent.toFixed(2)}%
              </span>
            )}
          </div>
        </div>
      )}

      {open && (
        <div className="absolute left-0 right-0 top-10 mt-1.5 z-50 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-2xl max-h-72 overflow-y-auto">
          {loading && suggestions.length === 0 ? (
            <div className="px-3 py-4 text-xs text-[var(--muted-text)] text-center">
              Searching NSE/BSE stocks...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-3 py-4 text-xs text-[var(--muted-text)] text-center">
              No matching stocks found for &ldquo;{value.trim()}&rdquo;
            </div>
          ) : (
            <ul className="py-1 divide-y divide-[var(--border)]/50">
              {suggestions.map((stock, idx) => {
                const isIndia = true;
                const currency: 'INR' | 'USD' = 'INR';
                const ticker = stock.displayTicker || stock.symbol.replace(/\.(NS|BO)$/, '');
                const active = idx === activeIndex;
                const pos = (stock.changePercent ?? 0) >= 0;

                return (
                  <li key={`${stock.market || 'IN'}-${stock.symbol}`}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(stock);
                      }}
                      className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active ? 'bg-indigo-500/15' : 'hover:bg-[var(--secondary-bg)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`h-7 w-7 rounded-md flex items-center justify-center shrink-0 ${
                            isIndia
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-indigo-500/15 text-indigo-400'
                          }`}
                        >
                          <TrendingUp className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-xs text-[var(--foreground)]">
                              {ticker}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                                isIndia
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : 'bg-indigo-500/15 text-indigo-400'
                              }`}
                            >
                              {stock.exchange}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted-text)] truncate">{stock.name}</p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right font-mono">
                        {typeof stock.price === 'number' ? (
                          <>
                            <p className="text-xs font-bold text-[var(--foreground)]">
                              {formatCurrencyValue(stock.price, currency)}
                            </p>
                            {typeof stock.changePercent === 'number' && (
                              <p
                                className={`text-[10px] font-semibold ${
                                  pos ? 'text-emerald-500' : 'text-red-500'
                                }`}
                              >
                                {pos ? '+' : ''}
                                {stock.changePercent.toFixed(2)}%
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-[10px] text-[var(--muted-text)]">
                            {'🇮🇳 ₹'}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
