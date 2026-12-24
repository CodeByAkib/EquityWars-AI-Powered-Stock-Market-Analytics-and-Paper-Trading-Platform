import type {
  UnifiedIndexQuote,
  UnifiedSearchStock,
  UnifiedStockDetails,
  UnifiedStockItem,
} from '@/lib/market-data/types';
import { detectMarketMeta } from '@/lib/market-data/utils';
import {
  fetchYahooChartRaw,
  fetchYahooSearchRaw,
  getYahooSparklinesMap,
} from '@/lib/market-data/yahoo-shared';

const INDIA_INDEX_DEFS: Array<{ symbol: string; label: string }> = [
  { symbol: '^NSEI', label: 'NIFTY 50' },
  { symbol: '^BSESN', label: 'SENSEX' },
  { symbol: '^NSEBANK', label: 'BANK NIFTY' },
  { symbol: '^CNXIT', label: 'NIFTY IT' },
  { symbol: '^CNXAUTO', label: 'NIFTY AUTO' },
  { symbol: '^CNXPHARMA', label: 'NIFTY PHARMA' },
  { symbol: 'NIFTY_FIN_SERVICE.NS', label: 'NIFTY FIN SERVICE' },
  { symbol: '^CNXFMCG', label: 'NIFTY FMCG' },
  { symbol: '^CNXMETAL', label: 'NIFTY METAL' },
];

export interface IndiaTrackedDef {
  canonical: string;
  tvTicker: string;
  name: string;
  sector: string;
  exchange: 'NSE' | 'BSE';
}

export const INDIA_TRACKED_UNIVERSE: IndiaTrackedDef[] = [
  // Banking
  { canonical: 'HDFCBANK.NS', tvTicker: 'NSE:HDFCBANK', name: 'HDFC Bank Ltd.', sector: 'Banking', exchange: 'NSE' },
  { canonical: 'ICICIBANK.NS', tvTicker: 'NSE:ICICIBANK', name: 'ICICI Bank Ltd.', sector: 'Banking', exchange: 'NSE' },
  { canonical: 'SBIN.NS', tvTicker: 'NSE:SBIN', name: 'State Bank of India', sector: 'Banking', exchange: 'NSE' },
  { canonical: 'KOTAKBANK.NS', tvTicker: 'NSE:KOTAKBANK', name: 'Kotak Mahindra Bank', sector: 'Banking', exchange: 'NSE' },
  { canonical: 'AXISBANK.NS', tvTicker: 'NSE:AXISBANK', name: 'Axis Bank Ltd.', sector: 'Banking', exchange: 'NSE' },
  // Information Technology
  { canonical: 'TCS.NS', tvTicker: 'NSE:TCS', name: 'Tata Consultancy Services', sector: 'Information Technology', exchange: 'NSE' },
  { canonical: 'INFY.NS', tvTicker: 'NSE:INFY', name: 'Infosys Ltd.', sector: 'Information Technology', exchange: 'NSE' },
  { canonical: 'HCLTECH.NS', tvTicker: 'NSE:HCLTECH', name: 'HCL Technologies Ltd.', sector: 'Information Technology', exchange: 'NSE' },
  { canonical: 'WIPRO.NS', tvTicker: 'NSE:WIPRO', name: 'Wipro Ltd.', sector: 'Information Technology', exchange: 'NSE' },
  { canonical: 'TECHM.NS', tvTicker: 'NSE:TECHM', name: 'Tech Mahindra Ltd.', sector: 'Information Technology', exchange: 'NSE' },
  // Automobile
  { canonical: 'MARUTI.NS', tvTicker: 'NSE:MARUTI', name: 'Maruti Suzuki India', sector: 'Automobile', exchange: 'NSE' },
  { canonical: 'M&M.NS', tvTicker: 'NSE:M&M', name: 'Mahindra & Mahindra', sector: 'Automobile', exchange: 'NSE' },
  { canonical: 'TMPV.NS', tvTicker: 'NSE:TMPV', name: 'Tata Motors PV (TATAMOTORS)', sector: 'Automobile', exchange: 'NSE' },
  { canonical: 'BAJAJ-AUTO.NS', tvTicker: 'NSE:BAJAJ-AUTO', name: 'Bajaj Auto Ltd.', sector: 'Automobile', exchange: 'NSE' },
  // Pharmaceuticals
  { canonical: 'SUNPHARMA.NS', tvTicker: 'NSE:SUNPHARMA', name: 'Sun Pharmaceutical Ind.', sector: 'Pharmaceuticals', exchange: 'NSE' },
  { canonical: 'CIPLA.NS', tvTicker: 'NSE:CIPLA', name: 'Cipla Ltd.', sector: 'Pharmaceuticals', exchange: 'NSE' },
  { canonical: 'DRREDDY.NS', tvTicker: 'NSE:DRREDDY', name: "Dr. Reddy's Laboratories", sector: 'Pharmaceuticals', exchange: 'NSE' },
  // FMCG
  { canonical: 'ITC.NS', tvTicker: 'NSE:ITC', name: 'ITC Ltd.', sector: 'FMCG', exchange: 'NSE' },
  { canonical: 'HINDUNILVR.NS', tvTicker: 'NSE:HINDUNILVR', name: 'Hindustan Unilever Ltd.', sector: 'FMCG', exchange: 'NSE' },
  { canonical: 'NESTLEIND.NS', tvTicker: 'NSE:NESTLEIND', name: 'Nestle India Ltd.', sector: 'FMCG', exchange: 'NSE' },
  // Energy
  { canonical: 'RELIANCE.NS', tvTicker: 'NSE:RELIANCE', name: 'Reliance Industries Ltd.', sector: 'Energy', exchange: 'NSE' },
  { canonical: 'NTPC.NS', tvTicker: 'NSE:NTPC', name: 'NTPC Ltd.', sector: 'Energy', exchange: 'NSE' },
  { canonical: 'ONGC.NS', tvTicker: 'NSE:ONGC', name: 'Oil & Natural Gas Corp.', sector: 'Energy', exchange: 'NSE' },
  { canonical: 'POWERGRID.NS', tvTicker: 'NSE:POWERGRID', name: 'Power Grid Corp.', sector: 'Energy', exchange: 'NSE' },
  // Financial Services
  { canonical: 'BAJFINANCE.NS', tvTicker: 'NSE:BAJFINANCE', name: 'Bajaj Finance Ltd.', sector: 'Financial Services', exchange: 'NSE' },
  { canonical: 'BAJAJFINSV.NS', tvTicker: 'NSE:BAJAJFINSV', name: 'Bajaj Finserv Ltd.', sector: 'Financial Services', exchange: 'NSE' },
  { canonical: 'JIOFIN.NS', tvTicker: 'NSE:JIOFIN', name: 'Jio Financial Services', sector: 'Financial Services', exchange: 'NSE' },
  // Metals
  { canonical: 'TATASTEEL.NS', tvTicker: 'NSE:TATASTEEL', name: 'Tata Steel Ltd.', sector: 'Metals', exchange: 'NSE' },
  { canonical: 'HINDALCO.NS', tvTicker: 'NSE:HINDALCO', name: 'Hindalco Industries', sector: 'Metals', exchange: 'NSE' },
  { canonical: 'JSWSTEEL.NS', tvTicker: 'NSE:JSWSTEEL', name: 'JSW Steel Ltd.', sector: 'Metals', exchange: 'NSE' },
  // Telecom
  { canonical: 'BHARTIARTL.NS', tvTicker: 'NSE:BHARTIARTL', name: 'Bharti Airtel Ltd.', sector: 'Telecom', exchange: 'NSE' },
  { canonical: 'INDUSTOWER.NS', tvTicker: 'NSE:INDUSTOWER', name: 'Indus Towers Ltd.', sector: 'Telecom', exchange: 'NSE' },
  // Infrastructure
  { canonical: 'LT.NS', tvTicker: 'NSE:LT', name: 'Larsen & Toubro Ltd.', sector: 'Infrastructure', exchange: 'NSE' },
  { canonical: 'ADANIPORTS.NS', tvTicker: 'NSE:ADANIPORTS', name: 'Adani Ports & SEZ', sector: 'Infrastructure', exchange: 'NSE' },
  { canonical: 'ULTRACEMCO.NS', tvTicker: 'NSE:ULTRACEMCO', name: 'UltraTech Cement Ltd.', sector: 'Infrastructure', exchange: 'NSE' },
  // BSE Listings of Major Blue-Chips
  { canonical: 'RELIANCE.BO', tvTicker: 'BSE:RELIANCE', name: 'Reliance Industries Ltd.', sector: 'Energy', exchange: 'BSE' },
  { canonical: 'TCS.BO', tvTicker: 'BSE:TCS', name: 'Tata Consultancy Services', sector: 'Information Technology', exchange: 'BSE' },
  { canonical: 'HDFCBANK.BO', tvTicker: 'BSE:HDFCBANK', name: 'HDFC Bank Ltd.', sector: 'Banking', exchange: 'BSE' },
  { canonical: 'INFY.BO', tvTicker: 'BSE:INFY', name: 'Infosys Ltd.', sector: 'Information Technology', exchange: 'BSE' },
  { canonical: 'ICICIBANK.BO', tvTicker: 'BSE:ICICIBANK', name: 'ICICI Bank Ltd.', sector: 'Banking', exchange: 'BSE' },
  { canonical: 'SBIN.BO', tvTicker: 'BSE:SBIN', name: 'State Bank of India', sector: 'Banking', exchange: 'BSE' },
  { canonical: 'ITC.BO', tvTicker: 'BSE:ITC', name: 'ITC Ltd.', sector: 'FMCG', exchange: 'BSE' },
  { canonical: 'BHARTIARTL.BO', tvTicker: 'BSE:BHARTIARTL', name: 'Bharti Airtel Ltd.', sector: 'Telecom', exchange: 'BSE' },
  { canonical: 'LT.BO', tvTicker: 'BSE:LT', name: 'Larsen & Toubro Ltd.', sector: 'Infrastructure', exchange: 'BSE' },
];

type TvScanRow = {
  s: string;
  d: [
    string,
    string,
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
    string | null,
    string | null,
    number | null,
    number | null,
    number | null,
    number | null,
  ];
};

const TV_SCAN_COLUMNS = [
  'name',
  'description',
  'close',
  'change',
  'volume',
  'market_cap_basic',
  'price_earnings_ttm',
  'sector',
  'exchange',
  'open',
  'high',
  'low',
  'change_abs',
];

async function queryIndiaTvScanner(
  payload: Record<string, unknown>,
  revalidateSeconds = 60
): Promise<TvScanRow[]> {
  try {
    const fetchInit: RequestInit & { next?: { revalidate: number } } = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        options: { lang: 'en' },
        columns: TV_SCAN_COLUMNS,
      }),
      signal: AbortSignal.timeout(3500),
      ...(revalidateSeconds <= 0
        ? { cache: 'no-store' as const }
        : { next: { revalidate: revalidateSeconds } }),
    };
    const res = await fetch('https://scanner.tradingview.com/india/scan', fetchInit);
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: TvScanRow[] };
    return Array.isArray(json.data) ? json.data : [];
  } catch (err) {
    console.error('queryIndiaTvScanner error:', err);
    return [];
  }
}

function mapTvRowsToUnified(
  rows: TvScanRow[],
  defByTv: Map<string, IndiaTrackedDef>
): UnifiedStockItem[] {
  const items: UnifiedStockItem[] = [];
  for (const row of rows) {
    const def = defByTv.get(row.s);
    const [
      tickerName,
      description,
      close,
      changePct,
      volume,
      marketCap,
      peRatio,
      tvSector,
      tvExchange,
      open,
      high,
      low,
      changeAbs,
    ] = row.d;

    if (typeof close !== 'number' || close <= 0) continue;

    const exchange = (tvExchange === 'BSE' || def?.exchange === 'BSE' ? 'BSE' : 'NSE') as 'NSE' | 'BSE';
    const canonical = def?.canonical || `${tickerName}.${exchange === 'BSE' ? 'BO' : 'NS'}`;
    const pct = typeof changePct === 'number' ? changePct : 0;
    const abs =
      typeof changeAbs === 'number' ? changeAbs : (close * pct) / (100 + pct || 100);

    items.push({
      symbol: canonical,
      ticker: tickerName,
      name: def?.name || description || tickerName,
      market: 'IN',
      exchange,
      currency: 'INR',
      sector: def?.sector || tvSector || 'Equities',
      price: close,
      change: abs,
      changePercent: pct,
      volume: typeof volume === 'number' ? volume : undefined,
      marketCap: typeof marketCap === 'number' ? marketCap : undefined,
      peRatio: typeof peRatio === 'number' ? peRatio : undefined,
      open: typeof open === 'number' ? open : undefined,
      high: typeof high === 'number' ? high : undefined,
      low: typeof low === 'number' ? low : undefined,
      prevClose: close - abs,
    });
  }
  return items;
}

export async function getIndiaIndices(): Promise<UnifiedIndexQuote[]> {
  const settled = await Promise.allSettled(
    INDIA_INDEX_DEFS.map(async (def): Promise<UnifiedIndexQuote | null> => {
      const result = await fetchYahooChartRaw(def.symbol, '1d', '15m', 90);
      const meta = result?.meta;
      const price = meta?.regularMarketPrice;
      const prevClose = meta?.chartPreviousClose ?? meta?.previousClose;
      if (typeof price !== 'number' || typeof prevClose !== 'number' || prevClose === 0) {
        return null;
      }
      const change = price - prevClose;
      const changePercent = (change / prevClose) * 100;
      const rawCloses = result?.indicators?.quote?.[0]?.close ?? [];
      const sparkline = rawCloses.filter(
        (v): v is number => typeof v === 'number' && Number.isFinite(v)
      );

      return {
        symbol: def.symbol,
        label: def.label,
        market: 'IN',
        currency: 'INR',
        price,
        change,
        changePercent,
        sparkline: sparkline.length >= 2 ? sparkline : [prevClose, price],
      };
    })
  );

  return settled
    .filter((r): r is PromiseFulfilledResult<UnifiedIndexQuote | null> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((v): v is UnifiedIndexQuote => v !== null);
}

export async function getIndiaStocksUniverse(options?: {
  includeSparklines?: boolean;
  includeTopMarketCap?: boolean;
}): Promise<UnifiedStockItem[]> {
  const defByTv = new Map(INDIA_TRACKED_UNIVERSE.map((d) => [d.tvTicker, d]));

  const [curatedRows, topRows] = await Promise.all([
    queryIndiaTvScanner({
      symbols: { tickers: INDIA_TRACKED_UNIVERSE.map((d) => d.tvTicker) },
    }),
    options?.includeTopMarketCap
      ? queryIndiaTvScanner({
          filter: [
            { left: 'type', operation: 'equal', right: 'stock' },
            { left: 'exchange', operation: 'in_range', right: ['NSE', 'BSE'] },
          ],
          sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
          range: [0, 80],
        })
      : Promise.resolve([]),
  ]);

  const seen = new Set<string>();
  const items: UnifiedStockItem[] = [];
  for (const item of mapTvRowsToUnified([...curatedRows, ...topRows], defByTv)) {
    if (seen.has(item.symbol)) continue;
    seen.add(item.symbol);
    items.push(item);
  }

  if (options?.includeSparklines && items.length > 0) {
    // Load 5D sparklines for top 24 items and real prevClose->open->close curves for the rest
    const sparkMap = await getYahooSparklinesMap(items.slice(0, 24).map((i) => i.symbol));
    for (const item of items) {
      const spark = sparkMap[item.symbol];
      item.sparkline =
        spark && spark.length >= 2
          ? spark
          : [item.prevClose ?? item.price, item.open ?? item.price, item.price];
    }
  }

  return items;
}

export async function searchIndiaExploreStocks(query: string): Promise<UnifiedStockItem[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return getIndiaStocksUniverse({ includeSparklines: true, includeTopMarketCap: true });
  }

  const defByTv = new Map(INDIA_TRACKED_UNIVERSE.map((d) => [d.tvTicker, d]));
  const rows = await queryIndiaTvScanner({
    filter: [
      { left: 'name,description', operation: 'match', right: trimmed },
      { left: 'exchange', operation: 'in_range', right: ['NSE', 'BSE'] },
    ],
    sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
    range: [0, 48],
  });

  const items = mapTvRowsToUnified(rows, defByTv);
  if (items.length > 0) {
    const sparkMap = await getYahooSparklinesMap(items.slice(0, 24).map((i) => i.symbol));
    for (const item of items) {
      const spark = sparkMap[item.symbol];
      item.sparkline =
        spark && spark.length >= 2
          ? spark
          : [item.prevClose ?? item.price, item.open ?? item.price, item.price];
    }
  }
  return items;
}

export async function getIndiaStockDetails(
  rawSymbol: string,
  options?: { fresh?: boolean }
): Promise<UnifiedStockDetails> {
  const metaInfo = detectMarketMeta(rawSymbol);
  const tvPrefix = metaInfo.exchange === 'BSE' ? 'BSE' : 'NSE';
  const tvTicker = `${tvPrefix}:${metaInfo.ticker}`;
  const isFresh = Boolean(options?.fresh);

  const [chartRes, scanRows] = await Promise.all([
    fetchYahooChartRaw(
      metaInfo.symbol,
      '1d',
      isFresh ? '1d' : '60m',
      isFresh ? 0 : 60
    ),
    queryIndiaTvScanner({ symbols: { tickers: [tvTicker] } }, isFresh ? 0 : 60),
  ]);

  const yMeta = chartRes?.meta;
  const tvRow = scanRows?.[0]?.d;

  const tvPrice = typeof tvRow?.[2] === 'number' ? tvRow[2] : undefined;
  const tvChangePct = typeof tvRow?.[3] === 'number' ? tvRow[3] : undefined;
  const tvVolume = typeof tvRow?.[4] === 'number' ? tvRow[4] : undefined;
  const tvMarketCap = typeof tvRow?.[5] === 'number' ? tvRow[5] : undefined;
  const tvPe = typeof tvRow?.[6] === 'number' ? tvRow[6] : undefined;
  const tvSector = typeof tvRow?.[7] === 'string' ? tvRow[7] : undefined;
  const tvOpen = typeof tvRow?.[9] === 'number' ? tvRow[9] : undefined;
  const tvHigh = typeof tvRow?.[10] === 'number' ? tvRow[10] : undefined;
  const tvLow = typeof tvRow?.[11] === 'number' ? tvRow[11] : undefined;
  const tvChangeAbs = typeof tvRow?.[12] === 'number' ? tvRow[12] : undefined;

  const firstYahooOpen = chartRes?.indicators?.quote?.[0]?.open?.find(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );

  const currentPrice = yMeta?.regularMarketPrice ?? tvPrice;
  const prevClose =
    yMeta?.previousClose ??
    yMeta?.chartPreviousClose ??
    (typeof tvPrice === 'number' && typeof tvChangeAbs === 'number'
      ? tvPrice - tvChangeAbs
      : undefined);
  const change =
    typeof currentPrice === 'number' && typeof prevClose === 'number'
      ? currentPrice - prevClose
      : yMeta?.fulldayChange ?? tvChangeAbs;
  const changePercent =
    typeof change === 'number' && typeof prevClose === 'number' && prevClose !== 0
      ? (change / prevClose) * 100
      : yMeta?.fulldayChangePercent ?? tvChangePct;

  const trackedMatch = INDIA_TRACKED_UNIVERSE.find((d) => d.canonical === metaInfo.symbol);
  const companyName =
    yMeta?.longName || yMeta?.shortName || trackedMatch?.name || tvRow?.[1] || metaInfo.ticker;

  return {
    symbol: metaInfo.symbol,
    ticker: metaInfo.ticker,
    companyName,
    market: 'IN',
    exchange: metaInfo.exchange,
    currency: 'INR',
    industry: trackedMatch?.sector || tvSector || 'Indian Equities',
    currentPrice,
    change,
    changePercent,
    open: tvOpen ?? firstYahooOpen,
    high: yMeta?.regularMarketDayHigh ?? tvHigh,
    low: yMeta?.regularMarketDayLow ?? tvLow,
    prevClose,
    volume: yMeta?.regularMarketVolume ?? tvVolume,
    marketCap: tvMarketCap,
    peRatio: tvPe,
    week52High: yMeta?.fiftyTwoWeekHigh,
    week52Low: yMeta?.fiftyTwoWeekLow,
    dataNotice:
      !currentPrice
        ? `Live quote unavailable for ${metaInfo.symbol}. Verify the NSE (.NS) or BSE (.BO) symbol.`
        : undefined,
  };
}

export async function searchIndiaStocks(query: string): Promise<UnifiedSearchStock[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    const defaultTickers = INDIA_TRACKED_UNIVERSE.slice(0, 10).map((d) => d.tvTicker);
    const rows = await queryIndiaTvScanner({ symbols: { tickers: defaultTickers } });
    const rowByTv = new Map(rows.map((r) => [r.s, r]));

    return INDIA_TRACKED_UNIVERSE.slice(0, 10).map((item) => {
      const row = rowByTv.get(item.tvTicker);
      return {
        symbol: item.canonical,
        displayTicker: item.canonical.replace(/\.(NS|BO)$/, ''),
        name: item.name,
        market: 'IN',
        exchange: item.exchange,
        currency: 'INR',
        type: 'Common Stock',
        price: typeof row?.d?.[2] === 'number' ? row.d[2] : undefined,
        changePercent: typeof row?.d?.[3] === 'number' ? row.d[3] : undefined,
        isInWatchlist: false,
      };
    });
  }

  const qLower = trimmed.toLowerCase();
  const localDefs = INDIA_TRACKED_UNIVERSE.filter(
    (item) =>
      item.canonical.toLowerCase().includes(qLower) ||
      item.name.toLowerCase().includes(qLower)
  );

  const [tvRows, localTvRows, yahooRes] = await Promise.all([
    queryIndiaTvScanner({
      filter: [
        { left: 'name,description', operation: 'match', right: trimmed },
        { left: 'exchange', operation: 'in_range', right: ['NSE', 'BSE'] },
      ],
      sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
      range: [0, 14],
    }),
    localDefs.length > 0
      ? queryIndiaTvScanner({
          symbols: { tickers: localDefs.slice(0, 8).map((d) => d.tvTicker) },
        })
      : Promise.resolve([]),
    fetchYahooSearchRaw(trimmed, 8, 0),
  ]);

  const localRowByTv = new Map(localTvRows.map((r) => [r.s, r]));
  const localMatches: UnifiedSearchStock[] = localDefs.map((item) => {
    const row = localRowByTv.get(item.tvTicker);
    return {
      symbol: item.canonical,
      displayTicker: item.canonical.replace(/\.(NS|BO)$/, ''),
      name: item.name,
      market: 'IN',
      exchange: item.exchange,
      currency: 'INR',
      type: 'Common Stock',
      price: typeof row?.d?.[2] === 'number' ? row.d[2] : undefined,
      changePercent: typeof row?.d?.[3] === 'number' ? row.d[3] : undefined,
      isInWatchlist: false,
    };
  });

  const tvMatches: UnifiedSearchStock[] = tvRows.map((row) => {
    const ticker = String(row.d[0]);
    const name = String(row.d[1] || ticker);
    const exchange = row.d[8] === 'BSE' ? 'BSE' : 'NSE';
    return {
      symbol: `${ticker}.${exchange === 'BSE' ? 'BO' : 'NS'}`,
      displayTicker: ticker,
      name,
      market: 'IN' as const,
      exchange,
      currency: 'INR' as const,
      type: 'Common Stock',
      price: typeof row.d[2] === 'number' ? row.d[2] : undefined,
      changePercent: typeof row.d[3] === 'number' ? row.d[3] : undefined,
      isInWatchlist: false,
    };
  });

  const remoteMatches: UnifiedSearchStock[] = yahooRes.quotes
    .filter(
      (q) =>
        (q.symbol.endsWith('.NS') || q.symbol.endsWith('.BO')) &&
        q.quoteType !== 'OPTION'
    )
    .map((q) => {
      const isBse = q.symbol.endsWith('.BO');
      return {
        symbol: q.symbol.toUpperCase(),
        displayTicker: q.symbol.toUpperCase().replace(/\.(NS|BO)$/, ''),
        name: q.longname || q.shortname || q.symbol,
        market: 'IN' as const,
        exchange: isBse ? 'BSE' : 'NSE',
        currency: 'INR' as const,
        type: q.quoteType || 'EQUITY',
        isInWatchlist: false,
      };
    });

  const seen = new Set<string>();
  const combined: UnifiedSearchStock[] = [];
  for (const item of [...localMatches, ...tvMatches, ...remoteMatches]) {
    if (seen.has(item.symbol)) continue;
    seen.add(item.symbol);
    combined.push(item);
    if (combined.length >= 14) break;
  }
  return combined;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function getIndiaMarketNews(limit = 9): Promise<MarketNewsArticle[]> {
  try {
    const res = await fetch(
      'https://news.google.com/rss/search?q=NIFTY+SENSEX+NSE+India+stock+market&hl=en-IN&gl=IN&ceid=IN:en',
      { next: { revalidate: 300 } }
    );
    if (!res.ok) return [];
    const xml = await res.text();

    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const articles: MarketNewsArticle[] = [];

    for (let idx = 0; idx < itemMatches.length && articles.length < limit; idx++) {
      const block = itemMatches[idx];
      const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
      const link = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '';
      const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';
      const source =
        block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || 'Indian Markets';

      const cleanTitle = decodeXmlEntities(titleRaw.replace(/<!\[CDATA\[|\]\]>/g, '').trim());
      if (!cleanTitle || !link) continue;

      const ts = pubDate ? Math.floor(new Date(pubDate).getTime() / 1000) : Math.floor(Date.now() / 1000);
      articles.push({
        id: 900000 + idx,
        headline: cleanTitle,
        summary: `${cleanTitle} — Coverage via ${decodeXmlEntities(source)}.`,
        source: decodeXmlEntities(source),
        url: link.trim(),
        datetime: Number.isFinite(ts) ? ts : Math.floor(Date.now() / 1000),
        category: 'india',
        related: 'NIFTY / SENSEX',
      });
    }

    return articles;
  } catch (err) {
    console.error('getIndiaMarketNews error:', err);
    return [];
  }
}
