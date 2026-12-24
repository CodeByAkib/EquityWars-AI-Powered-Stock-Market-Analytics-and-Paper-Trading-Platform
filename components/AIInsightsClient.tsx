'use client';

import { useState, useTransition } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import SendDigestButton from '@/components/SendDigestButton';
import StockAutocompleteInput from '@/components/StockAutocompleteInput';
import {
  generateMarketInsightsAction,
  type StructuredAIInsight,
} from '@/lib/actions/ai.actions';

interface AIInsightsClientProps {
  initialInsight: StructuredAIInsight | null;
  quickSymbols: string[];
  initialSymbol?: string;
}

export default function AIInsightsClient({
  initialInsight,
  quickSymbols,
  initialSymbol = '',
}: AIInsightsClientProps) {
  const [symbol, setSymbol] = useState(initialSymbol.toUpperCase());
  const [insight, setInsight] = useState<StructuredAIInsight | null>(initialInsight);
  const [isPending, startTransition] = useTransition();

  const runAnalysis = (targetSymbol?: string) => {
    const sym = (targetSymbol ?? symbol).trim().toUpperCase();
    setSymbol(sym);
    startTransition(async () => {
      const res = await generateMarketInsightsAction(sym || undefined);
      if (!res.success || !res.data) {
        toast.error('AI analysis failed', { description: res.error });
        return;
      }
      setInsight(res.data);
      toast.success(`AI insights updated for ${res.data.subject}`);
    });
  };

  const sentimentBadge =
    insight?.sentiment === 'Bullish'
      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
      : insight?.sentiment === 'Bearish'
        ? 'bg-[#FF6B00]/15 text-[#FF6B00] border-[#FF6B00]/35'
        : 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30';

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="fintech-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 lg:gap-4">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex-1 min-w-0 max-w-md">
              <StockAutocompleteInput
                value={symbol}
                onChange={(val) => {
                  setSymbol(val);
                  if (!val.trim()) {
                    setInsight(null);
                  }
                }}
                onSelectStock={(stock) => runAnalysis(stock.symbol)}
                showSelectedQuote={false}
                placeholder="Search stock (e.g. IRCTC, Reliance) or leave blank"
              />
            </div>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => runAnalysis()}
              aria-label={isPending ? 'Analyzing...' : 'Generate AI Insights'}
              title="Generate AI Insights"
              className="cursor-pointer h-10 w-10 p-0 sm:w-auto sm:px-5 sm:py-2.5 shrink-0 inline-flex items-center justify-center gap-2 text-sm font-semibold rounded-full !bg-[#FF2442] hover:!bg-[#E01E3A] text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] active:translate-y-0 disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {isPending ? 'Analyzing...' : 'Generate AI Insights'}
              </span>
            </Button>
          </div>

          <SendDigestButton responsiveIconOnMobile symbol={insight ? symbol : undefined} />
        </div>

        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto scrollbar-hide">
          <button
            type="button"
            disabled={isPending}
            onClick={() => runAnalysis('')}
            className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              symbol === '' && insight !== null
                ? 'bg-indigo-500 text-white'
                : 'bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            Broad Market
          </button>
          {quickSymbols.map((sym) => (
            <button
              key={sym}
              type="button"
              disabled={isPending}
              onClick={() => runAnalysis(sym)}
              className={`px-3 py-1 rounded-full text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                symbol === sym
                  ? 'bg-indigo-500 text-white'
                  : 'bg-[var(--secondary-bg)] border border-[var(--border)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
              }`}
            >
              {sym}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {isPending ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="fintech-card p-6 h-40 animate-pulse bg-[var(--card)]" />
          ))}
        </div>
      ) : insight ? (
        <div className="space-y-5">
          {/* Executive Summary & Sentiment */}
          <div className="fintech-card relative overflow-hidden p-5 sm:p-6 space-y-4 border-t-2 border-t-indigo-500/80 bg-gradient-to-br from-indigo-500/[0.06] via-[var(--card)] to-[var(--card)]">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-[11px] uppercase tracking-wider text-indigo-500 dark:text-indigo-400 font-semibold">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>
                    Gemini AI Summary · {insight.sourceArticlesCount} Live Articles
                  </span>
                </div>
                <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--foreground)]">
                  {insight.subject}
                </h2>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-full text-xs font-bold border shrink-0 ${sentimentBadge}`}
              >
                {insight.sentiment === 'Bullish' ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : insight.sentiment === 'Bearish' ? (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                ) : (
                  <Activity className="h-3.5 w-3.5" />
                )}
                Sentiment: {insight.sentiment}
              </span>
            </div>

            <div className="rounded-xl bg-[var(--secondary-bg)]/60 border border-[var(--border)]/70 p-4">
              <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--foreground)]/90">
                {insight.summary}
              </p>
            </div>
          </div>

          {/* Bullish vs Bearish Signals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="fintech-card p-5 space-y-3.5 border-t-2 border-t-emerald-500/80">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                    <ArrowUpRight className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    Bullish Signals
                  </h3>
                </div>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  {insight.bullishSignals.length}
                </span>
              </div>

              {insight.bullishSignals.length > 0 ? (
                <ul className="space-y-2.5 text-sm text-[var(--foreground)]/85">
                  {insight.bullishSignals.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl bg-emerald-500/[0.05] border border-emerald-500/15 p-3 leading-relaxed"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[var(--muted-text)] rounded-xl bg-[var(--secondary-bg)]/50 p-3">
                  No distinct bullish drivers reported in the current news batch.
                </p>
              )}
            </div>

            <div className="fintech-card p-5 space-y-3.5 border-t-2 border-t-red-500/80">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-red-500/15 text-red-500 flex items-center justify-center shrink-0">
                    <ArrowDownRight className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
                    Bearish Signals &amp; Headwinds
                  </h3>
                </div>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 dark:text-red-400">
                  {insight.bearishSignals.length}
                </span>
              </div>

              {insight.bearishSignals.length > 0 ? (
                <ul className="space-y-2.5 text-sm text-[var(--foreground)]/85">
                  {insight.bearishSignals.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl bg-red-500/[0.05] border border-red-500/15 p-3 leading-relaxed"
                    >
                      <AlertTriangle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[var(--muted-text)] rounded-xl bg-[var(--secondary-bg)]/50 p-3">
                  No major bearish headwinds highlighted in the current news batch.
                </p>
              )}
            </div>
          </div>

          {/* Risk Analysis + Movements + Key Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="fintech-card p-5 space-y-3.5 border-t-2 border-t-amber-500/80">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  Risk Analysis
                </h3>
              </div>
              <div className="rounded-xl bg-amber-500/[0.06] border border-amber-500/20 p-3.5">
                <p className="text-sm text-[var(--foreground)]/85 leading-relaxed">
                  {insight.riskAnalysis}
                </p>
              </div>
            </div>

            <div className="fintech-card p-5 space-y-3.5 border-t-2 border-t-sky-500/80">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-sky-500/15 text-sky-500 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Activity className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-sky-600 dark:text-sky-400">
                    Important Market Movements
                  </h3>
                </div>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  {insight.marketMovements.length}
                </span>
              </div>
              <ul className="space-y-2.5 text-sm text-[var(--foreground)]/85">
                {insight.marketMovements.map((m, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl bg-[var(--secondary-bg)]/60 border border-[var(--border)]/60 p-3 leading-relaxed"
                  >
                    <span className="h-2 w-2 rounded-full bg-sky-500 dark:bg-sky-400 shrink-0 mt-1.5" />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="fintech-card p-5 space-y-3.5 border-t-2 border-t-indigo-500/80">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                    Key Takeaways
                  </h3>
                </div>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  {insight.keyInsights.length}
                </span>
              </div>
              <ul className="space-y-2.5 text-sm text-[var(--foreground)]/85">
                {insight.keyInsights.map((k, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl bg-[var(--secondary-bg)]/60 border border-[var(--border)]/60 p-3 leading-relaxed"
                  >
                    <span className="h-5 w-5 rounded-full bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 text-[11px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{k}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/40 px-4 py-2.5 text-xs text-[var(--muted-text)] leading-relaxed">
            Disclaimer: Generated strictly from live Finnhub quotes and news headlines via Google Gemini for informational analysis only—not investment advice or price predictions.
          </div>
        </div>
      ) : (
        <div className="fintech-card relative overflow-hidden p-7 sm:p-10 text-center space-y-5 bg-gradient-to-b from-indigo-500/[0.04] via-[var(--card)] to-[var(--card)]">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shadow-sm">
            <Sparkles className="h-7 w-7" />
          </div>

          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-base sm:text-lg font-bold text-[var(--foreground)]">
              Search a stock to generate AI Insights
            </h3>
            <p className="text-xs sm:text-sm text-[var(--muted-text)] leading-relaxed">
              Enter any NSE/BSE company above or tap a quick stock chip to get live sentiment, bullish &amp; bearish signals, risk analysis, and key takeaways.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-w-3xl mx-auto pt-1 text-left">
            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/60 px-3.5 py-2.5">
              <div className="h-7 w-7 rounded-lg bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--foreground)]">Summary &amp; Sentiment</p>
                <p className="text-[11px] text-[var(--muted-text)] truncate">Bullish, Bearish or Neutral</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/60 px-3.5 py-2.5">
              <div className="h-7 w-7 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                <ArrowUpRight className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--foreground)]">Bullish Signals</p>
                <p className="text-[11px] text-[var(--muted-text)] truncate">Growth &amp; upside drivers</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/60 px-3.5 py-2.5">
              <div className="h-7 w-7 rounded-lg bg-red-500/15 text-red-500 flex items-center justify-center shrink-0">
                <ArrowDownRight className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--foreground)]">Bearish Headwinds</p>
                <p className="text-[11px] text-[var(--muted-text)] truncate">Pressures &amp; downside cues</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/60 px-3.5 py-2.5">
              <div className="h-7 w-7 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--foreground)]">Risk Analysis</p>
                <p className="text-[11px] text-[var(--muted-text)] truncate">Volatility &amp; key risks</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/60 px-3.5 py-2.5">
              <div className="h-7 w-7 rounded-lg bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
                <Activity className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--foreground)]">Market Movements</p>
                <p className="text-[11px] text-[var(--muted-text)] truncate">Live index &amp; news shifts</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--secondary-bg)]/60 px-3.5 py-2.5">
              <div className="h-7 w-7 rounded-lg bg-violet-500/15 text-violet-500 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--foreground)]">Key Takeaways</p>
                <p className="text-[11px] text-[var(--muted-text)] truncate">Actionable AI highlights</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
