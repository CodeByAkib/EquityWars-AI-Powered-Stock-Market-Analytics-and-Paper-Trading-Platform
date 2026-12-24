'use server';

import { generateGeminiText } from '@/lib/ai/gemini';
import { getNews } from '@/lib/actions/finnhub.actions';
import { getUnifiedStockDetails } from '@/lib/market-data';
import {
  detectMarketMeta,
  formatCurrencyValue,
  formatMarketCapByCurrency,
} from '@/lib/market-data/utils';

export interface StructuredAIInsight {
  subject: string;
  sentiment: 'Bullish' | 'Bearish' | 'Neutral';
  summary: string;
  bullishSignals: string[];
  bearishSignals: string[];
  riskAnalysis: string;
  marketMovements: string[];
  keyInsights: string[];
  generatedAt: string;
  sourceArticlesCount: number;
}

function buildAnalysisPrompt(contextJson: string, subject: string): string {
  return `You are a senior Indian equity research analyst. Analyze ONLY real NSE/BSE market data and Indian news articles provided below for "${subject}".
Do NOT invent stock prices, percentages, earnings numbers, or future price targets that are not present in the provided data.

DATA:
${contextJson}

Return ONLY valid JSON (no markdown fences, no commentary) with this exact schema:
{
  "sentiment": "Bullish" | "Bearish" | "Neutral",
  "summary": "2-3 concise sentences summarizing current performance and recent headlines.",
  "bullishSignals": ["1-3 factual bullish points grounded in the provided data/news"],
  "bearishSignals": ["1-3 factual bearish or headwind points grounded in the provided data/news"],
  "riskAnalysis": "2 concise sentences explaining key volatility, valuation, or news-driven risks based on the data.",
  "marketMovements": ["2-3 notable movements or catalysts mentioned in the data/news"],
  "keyInsights": ["2-3 clear takeaways for an investor reviewing this data"]
}`;
}

function safeParseInsightJson(
  raw: string,
  subject: string,
  articleCount: number,
  fallbackSentiment: 'Bullish' | 'Bearish' | 'Neutral',
  fallbackSummary: string
): StructuredAIInsight {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Partial<StructuredAIInsight>;
    const sentiment =
      parsed.sentiment === 'Bullish' || parsed.sentiment === 'Bearish' || parsed.sentiment === 'Neutral'
        ? parsed.sentiment
        : fallbackSentiment;

    return {
      subject,
      sentiment,
      summary: parsed.summary || fallbackSummary,
      bullishSignals: Array.isArray(parsed.bullishSignals) ? parsed.bullishSignals.slice(0, 4) : [],
      bearishSignals: Array.isArray(parsed.bearishSignals) ? parsed.bearishSignals.slice(0, 4) : [],
      riskAnalysis:
        parsed.riskAnalysis ||
        'Monitor upcoming earnings, macro rate expectations, and intraday volatility before sizing positions.',
      marketMovements: Array.isArray(parsed.marketMovements) ? parsed.marketMovements.slice(0, 4) : [],
      keyInsights: Array.isArray(parsed.keyInsights) ? parsed.keyInsights.slice(0, 4) : [],
      generatedAt: new Date().toISOString(),
      sourceArticlesCount: articleCount,
    };
  } catch {
    return {
      subject,
      sentiment: fallbackSentiment,
      summary: fallbackSummary,
      bullishSignals: [],
      bearishSignals: [],
      riskAnalysis:
        'Live news and market metrics were retrieved; check the underlying financial ratios and recent articles for complete context.',
      marketMovements: [],
      keyInsights: [],
      generatedAt: new Date().toISOString(),
      sourceArticlesCount: articleCount,
    };
  }
}

export async function generateMarketInsightsAction(symbol?: string): Promise<{
  success: boolean;
  data?: StructuredAIInsight;
  error?: string;
}> {
  try {
    const cleanInput = symbol?.trim().toUpperCase() || '';
    const meta = cleanInput ? detectMarketMeta(cleanInput) : null;

    const [details, articles] = await Promise.all([
      meta ? getUnifiedStockDetails(meta.symbol) : Promise.resolve(null),
      getNews(undefined, 'india', 6),
    ]);

    const subject = details
      ? `${details.companyName} (${details.symbol} · ${details.exchange})`
      : 'Indian Equity Markets (NIFTY 50 / SENSEX)';

    const compactArticles = articles.map((a) => ({
      headline: a.headline,
      source: a.source,
      summary: a.summary,
      related: a.related,
    }));

    const quoteContext = details
      ? {
          symbol: details.symbol,
          exchange: details.exchange,
          currency: details.currency,
          company: details.companyName,
          price:
            typeof details.currentPrice === 'number'
              ? formatCurrencyValue(details.currentPrice, details.currency)
              : 'N/A',
          changePercent:
            typeof details.changePercent === 'number'
              ? `${details.changePercent.toFixed(2)}%`
              : 'N/A',
          marketCap:
            typeof details.marketCap === 'number'
              ? formatMarketCapByCurrency(details.marketCap, details.currency)
              : 'N/A',
          peRatio: typeof details.peRatio === 'number' ? details.peRatio.toFixed(2) : 'N/A',
          week52High:
            typeof details.week52High === 'number'
              ? formatCurrencyValue(details.week52High, details.currency)
              : 'N/A',
          week52Low:
            typeof details.week52Low === 'number'
              ? formatCurrencyValue(details.week52Low, details.currency)
              : 'N/A',
        }
      : { scope: 'Indian stock market overview (NSE & BSE) from latest news' };

    const contextJson = JSON.stringify({ quote: quoteContext, news: compactArticles }, null, 2);
    const fallbackSentiment: 'Bullish' | 'Bearish' | 'Neutral' =
      typeof details?.changePercent === 'number'
        ? details.changePercent > 0.3
          ? 'Bullish'
          : details.changePercent < -0.3
            ? 'Bearish'
            : 'Neutral'
        : 'Neutral';

    const fallbackSummary =
      compactArticles[0]?.summary ||
      `Live market metrics collected for ${subject}. Review key ratios and recent news coverage below.`;

    const raw = await generateGeminiText(buildAnalysisPrompt(contextJson, subject), '');
    const data = safeParseInsightJson(
      raw,
      subject,
      compactArticles.length,
      fallbackSentiment,
      fallbackSummary
    );

    return { success: true, data };
  } catch (err) {
    console.error('generateMarketInsightsAction error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to generate AI insights.',
    };
  }
}
