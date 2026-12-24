"use client"

import { useEffect, useState } from "react"
import StockLogo from "@/components/StockLogo";
import { CommandDialog, CommandEmpty, CommandInput, CommandList } from "@/components/ui/command"
import { Button } from "@/components/ui/button";
import { Loader2, TrendingUp } from "lucide-react";
import Link from "next/link";
import { searchStocks } from "@/lib/actions/finnhub.actions";
import { formatCurrencyValue } from "@/lib/market-data/utils";
import { useDebounce } from "@/hooks/useDebounce";

interface ExtendedSearchProps extends SearchCommandProps {
  customTrigger?: React.ReactNode;
}

export default function SearchCommand({
  renderAs = 'button',
  label = 'Add stock',
  initialStocks,
  customTrigger,
}: ExtendedSearchProps) {
  const [open, setOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [loading, setLoading] = useState(false)
  const [stocks, setStocks] = useState<StockWithWatchlistStatus[]>(initialStocks);

  const isSearchMode = !!searchTerm.trim();
  const displayStocks = isSearchMode ? stocks : stocks?.slice(0, 12);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen(v => !v)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const handleSearch = async () => {
    if (!isSearchMode) return setStocks(initialStocks);

    setLoading(true)
    try {
      const results = await searchStocks(searchTerm.trim());
      setStocks(results);
    } catch {
      setStocks([])
    } finally {
      setLoading(false)
    }
  }

  const debouncedSearch = useDebounce(handleSearch, 300);

  useEffect(() => {
    debouncedSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  const handleSelectStock = () => {
    setOpen(false);
    setSearchTerm("");
    setStocks(initialStocks);
  }

  return (
    <>
      {customTrigger ? (
        <div onClick={() => setOpen(true)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(true)}>
          {customTrigger}
        </div>
      ) : renderAs === 'text' ? (
        <span onClick={() => setOpen(true)} className="search-text">
          {label}
        </span>
      ) : (
        <Button onClick={() => setOpen(true)} className="search-btn">
          {label}
        </Button>
      )}
      <CommandDialog open={open} onOpenChange={setOpen} className="search-dialog">
        <div className="search-field">
          <CommandInput
            value={searchTerm}
            onValueChange={setSearchTerm}
            placeholder="Search stocks (RELIANCE, TCS, INFY)..."
            className="search-input"
          />
          {loading && <Loader2 className="search-loader" />}
        </div>
        <CommandList className="search-list">
          {loading ? (
            <CommandEmpty className="search-list-empty">Searching NSE/BSE stocks...</CommandEmpty>
          ) : displayStocks?.length === 0 ? (
            <div className="search-list-indicator">
              {isSearchMode ? 'No matching stocks found' : 'No stocks available'}
            </div>
          ) : (
            <ul>
              <div className="search-count">
                {isSearchMode ? 'Stock search results' : 'Popular stocks'} ({displayStocks?.length || 0})
              </div>
              {displayStocks?.map((stock) => {
                const currency: 'INR' | 'USD' = 'INR';
                const ticker = stock.displayTicker || stock.symbol.replace(/\.(NS|BO)$/, '');
                const currencyGlyph = '₹';
                const countryLabel = 'India';
                const pos = (stock.changePercent ?? 0) >= 0;

                return (
                  <li key={`${stock.market || 'IN'}-${stock.symbol}`} className="search-item">
                    <Link
                      href={`/stocks/${stock.symbol}`}
                      onClick={handleSelectStock}
                      className="search-item-link"
                    >
                      <StockLogo ticker={ticker} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[var(--foreground)]">
                            {ticker}
                          </span>
                          <span className="search-item-name truncate text-xs md:text-sm font-normal text-[var(--muted-text)]">
                            {stock.name}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--muted-text)] font-mono mt-0.5">
                          {stock.exchange} · {countryLabel} · {currencyGlyph}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        {typeof stock.price === 'number' ? (
                          <>
                            <div className="text-sm font-bold text-[var(--foreground)]">
                              {formatCurrencyValue(stock.price, currency)}
                            </div>
                            {typeof stock.changePercent === 'number' && (
                              <div
                                className={`text-[11px] font-semibold ${
                                  pos ? 'text-emerald-500' : 'text-red-500'
                                }`}
                              >
                                {pos ? '+' : ''}
                                {stock.changePercent.toFixed(2)}%
                              </div>
                            )}
                          </>
                        ) : (
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              'bg-emerald-500/15 text-emerald-500'
                            }`}
                          >
                            {'🇮🇳 IN'}
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CommandList>
      </CommandDialog>
    </>
  )
}
