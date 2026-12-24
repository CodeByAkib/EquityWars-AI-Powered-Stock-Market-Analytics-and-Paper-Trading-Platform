'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import {
  AreaSeries,
  BarSeries,
  BaselineSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  PriceScaleMode,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Camera,
  Circle as CircleIcon,
  Crosshair,
  GitCompare,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer,
  MoveHorizontal,
  Redo2,
  RotateCcw,
  Ruler,
  Search,
  Settings,
  Slash,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import type { ChartDataResponse, ChartTimeframe, OhlcvBar } from '@/lib/market-data/chart-service';
import type { ChartDrawingItem, ChartIndicatorConfigItem } from '@/database/models/chart.model';
import {
  INDICATOR_CATALOG,
  calcATR,
  calcBollingerBands,
  calcCCI,
  calcEMA,
  calcIchimoku,
  calcKeltnerChannels,
  calcMACD,
  calcMFI,
  calcMomentum,
  calcOBV,
  calcParabolicSAR,
  calcRSI,
  calcSMA,
  calcStochRSI,
  calcVWAP,
  calcVolumeMA,
  calcWMA,
} from '@/lib/market-data/indicators';
import DrawingOverlay, { type DrawingToolType } from '@/components/chart/DrawingOverlay';
import { DraggableModalCard } from '@/components/ui/use-draggable-popup';

export type ChartTypeOption = 'candlestick' | 'hollow' | 'line' | 'area' | 'baseline' | 'bar';

const INTRADAY_TF: ChartTimeframe[] = ['1m', '3m', '5m', '10m', '15m', '30m', '45m', '1h', '2h', '4h'];
const HISTORICAL_TF: ChartTimeframe[] = ['1D', '1W', '1M', '3M', '6M', '1Y', '2Y', '5Y', 'ALL'];

const DEFAULT_SETTINGS = {
  background: 'auto',
  gridVisible: true,
  gridOpacity: 0.12,
  priceScaleMode: 'normal' as 'normal' | 'logarithmic' | 'percentage',
  timeScaleVisible: true,
  crosshairStyle: 'dashed' as 'solid' | 'dashed' | 'dotted',
  upColor: '#10B981',
  downColor: '#EF4444',
  wickUpColor: '#10B981',
  wickDownColor: '#EF4444',
  borderVisible: false,
  showVolume: true,
  showPreviousClose: true,
  showCurrentPriceLine: true,
  showOhlcHeader: true,
};

interface AlertRow {
  _id: string;
  symbol: string;
  condition: 'crosses_above' | 'crosses_below' | 'reaches' | 'percent_move' | 'indicator';
  targetValue: number;
  isActive: boolean;
  isTriggered: boolean;
}

export default function EquityChartTerminal({
  symbol,
  initialData,
}: {
  symbol: string;
  initialData?: ChartDataResponse | null;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<'Candlestick' | 'Line' | 'Area' | 'Baseline' | 'Bar'> | null>(null);
  const volSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const barsRef = useRef<OhlcvBar[]>([]);
  const chartCacheRef = useRef<Map<string, ChartDataResponse>>(new Map());
  const fetchingOlderRef = useRef(false);
  const noMoreHistoryRef = useRef(false);

  const [timeframe, setTimeframe] = useState<ChartTimeframe>(initialData?.timeframe ?? '15m');
  const [chartType, setChartType] = useState<ChartTypeOption>('candlestick');
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';
  const isLightRef = useRef(isLight);
  isLightRef.current = isLight;
  const [data, setData] = useState<ChartDataResponse | null>(initialData ?? null);
  const [liveBar, setLiveBar] = useState<OhlcvBar | null>(null);
  const [liveStatus, setLiveStatus] = useState<ChartDataResponse['dataStatus'] | null>(null);
  const [loading, setLoading] = useState(!initialData);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hoverBar, setHoverBar] = useState<OhlcvBar | null>(null);

  // Settings, Indicators, Drawings, Comparisons, Alerts
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [indicators, setIndicators] = useState<ChartIndicatorConfigItem[]>([]);
  const [drawings, setDrawings] = useState<ChartDrawingItem[]>([]);
  const [undoStack, setUndoStack] = useState<ChartDrawingItem[][]>([]);
  const [redoStack, setRedoStack] = useState<ChartDrawingItem[][]>([]);
  const [activeTool, setActiveTool] = useState<DrawingToolType>('cursor');
  const [comparisons, setComparisons] = useState<Array<{ symbol: string; color: string }>>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);

  // Modals
  const [showIndicators, setShowIndicators] = useState(false);
  const [indicatorSearch, setIndicatorSearch] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [compareInput, setCompareInput] = useState('');
  const [showAlerts, setShowAlerts] = useState(false);
  const [alertTarget, setAlertTarget] = useState('');
  const [alertCond, setAlertCond] = useState<AlertRow['condition']>('crosses_above');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Seed client cache when initialData arrives from SSR
  useEffect(() => {
    if (initialData) {
      chartCacheRef.current.set(`${initialData.symbol}:${initialData.timeframe}`, initialData);
    }
  }, [initialData]);

  // Fetch OHLCV when symbol or timeframe changes
  const fetchOhlcv = useCallback(async (sym: string, tf: ChartTimeframe) => {
    noMoreHistoryRef.current = false;
    setLiveBar(null);
    setLiveStatus(null);
    const cacheKey = `${sym.toUpperCase()}:${tf}`;
    const cached = chartCacheRef.current.get(cacheKey);
    if (cached) {
      setErrorMsg(null);
      setData(cached);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/chart/ohlcv?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to load chart data');
      }
      const json = (await res.json()) as ChartDataResponse;
      chartCacheRef.current.set(cacheKey, json);
      setData(json);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to load chart data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialData || initialData.symbol !== symbol || initialData.timeframe !== timeframe) {
      fetchOhlcv(symbol, timeframe);
    }
  }, [symbol, timeframe, fetchOhlcv, initialData]);

  // Live delta candle streaming during open market hours without resetting chart zoom/scroll
  useEffect(() => {
    const isLiveCapable = [...INTRADAY_TF, '1D'].includes(timeframe);
    if (!data || !isLiveCapable || !data.marketOpen) return;

    const tickChart = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetch(
          `/api/chart/ohlcv?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&live=1&delta=1&_t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const freshJson = (await res.json()) as ChartDataResponse;
        if (!freshJson.bars || freshJson.bars.length === 0) return;

        const currentBars = barsRef.current;
        const lastExistingTime = currentBars[currentBars.length - 1]?.time ?? 0;
        const deltaBars = freshJson.bars.filter((b) => b.time >= lastExistingTime);

        if (mainSeriesRef.current && deltaBars.length > 0) {
          const merged = [...currentBars];
          for (const b of deltaBars) {
            const idx = merged.findIndex((x) => x.time === b.time);
            if (idx >= 0) merged[idx] = b;
            else merged.push(b);

            if (chartType === 'line' || chartType === 'area' || chartType === 'baseline') {
              mainSeriesRef.current.update({ time: b.time as Time, value: b.close });
            } else {
              mainSeriesRef.current.update({
                time: b.time as Time,
                open: b.open,
                high: b.high,
                low: b.low,
                close: b.close,
              });
            }
            if (volSeriesRef.current) {
              volSeriesRef.current.update({
                time: b.time as Time,
                value: b.volume,
                color: b.close >= b.open ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.45)',
              });
            }
          }
          barsRef.current = merged;
        }

        const latestBar = freshJson.bars[freshJson.bars.length - 1];
        if (latestBar) setLiveBar(latestBar);
        setLiveStatus(freshJson.dataStatus);
      } catch {
        // Ignore transient polling failures
      }
    };

    const timer = setInterval(tickChart, 5000);
    return () => clearInterval(timer);
  }, [symbol, timeframe, chartType, data]);

  // Load persisted user chart state & alerts
  useEffect(() => {
    fetch(`/api/chart/state?symbol=${encodeURIComponent(symbol)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json) return;
        if (json.settings) {
          const loaded = { ...json.settings };
          if (loaded.upColor === '#06B6D4') loaded.upColor = '#10B981';
          if (loaded.downColor === '#F59E0B') loaded.downColor = '#EF4444';
          if (loaded.wickUpColor === '#06B6D4') loaded.wickUpColor = '#10B981';
          if (loaded.wickDownColor === '#F59E0B') loaded.wickDownColor = '#EF4444';
          setSettings((s) => ({ ...s, ...loaded }));
        }
        if (Array.isArray(json.drawings)) setDrawings(json.drawings);
        if (Array.isArray(json.indicators)) setIndicators(json.indicators);
        if (Array.isArray(json.comparisons)) setComparisons(json.comparisons);
      })
      .catch(() => {});

    fetch(`/api/chart/alerts?symbol=${encodeURIComponent(symbol)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.alerts) setAlerts(json.alerts);
      })
      .catch(() => {});
  }, [symbol]);

  const persistState = useCallback(
    (kind: 'settings' | 'drawings' | 'indicators' | 'comparisons', payload: Record<string, unknown>) => {
      fetch('/api/chart/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, symbol, payload }),
      }).catch(() => {});
    },
    [symbol]
  );

  const handleDrawingsChange = (next: ChartDrawingItem[]) => {
    setUndoStack((u) => [...u.slice(-19), drawings]);
    setRedoStack([]);
    setDrawings(next);
    persistState('drawings', { drawings: next });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, drawings]);
    setUndoStack((u) => u.slice(0, -1));
    setDrawings(prev);
    persistState('drawings', { drawings: prev });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, drawings]);
    setRedoStack((r) => r.slice(0, -1));
    setDrawings(next);
    persistState('drawings', { drawings: next });
  };

  // Render Lightweight Charts
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !data || data.bars.length === 0) return;

    const light = isLightRef.current;
    const chart = createChart(el, {
      width: el.clientWidth,
      height: isFullscreen ? window.innerHeight - 130 : 480,
      layout: {
        background: {
          type: ColorType.Solid,
          color: settings.background === 'auto' ? (light ? '#FFFFFF' : '#0B1220') : settings.background,
        },
        textColor: light ? '#475569' : '#94A3B8',
      },
      grid: {
        vertLines: {
          visible: settings.gridVisible,
          color: light ? `rgba(15, 23, 42, ${settings.gridOpacity})` : `rgba(148, 163, 184, ${settings.gridOpacity})`,
        },
        horzLines: {
          visible: settings.gridVisible,
          color: light ? `rgba(15, 23, 42, ${settings.gridOpacity})` : `rgba(148, 163, 184, ${settings.gridOpacity})`,
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor: light ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.18)',
        mode:
          settings.priceScaleMode === 'logarithmic'
            ? PriceScaleMode.Logarithmic
            : settings.priceScaleMode === 'percentage'
              ? PriceScaleMode.Percentage
              : PriceScaleMode.Normal,
      },
      timeScale: {
        visible: settings.timeScaleVisible,
        borderColor: light ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.18)',
        timeVisible: true,
        secondsVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
    });

    chartRef.current = chart;

    const bars = data.bars;
    let mainSeries: ISeriesApi<'Candlestick' | 'Line' | 'Area' | 'Baseline' | 'Bar'>;

    if (chartType === 'candlestick' || chartType === 'hollow') {
      const s = chart.addSeries(CandlestickSeries, {
        upColor: chartType === 'hollow' ? 'transparent' : settings.upColor,
        downColor: settings.downColor,
        borderVisible: chartType === 'hollow' ? true : settings.borderVisible,
        borderUpColor: settings.upColor,
        borderDownColor: settings.downColor,
        wickUpColor: settings.wickUpColor,
        wickDownColor: settings.wickDownColor,
      });
      s.setData(bars.map((b) => ({ time: b.time as Time, open: b.open, high: b.high, low: b.low, close: b.close })));
      mainSeries = s;
    } else if (chartType === 'bar') {
      const s = chart.addSeries(BarSeries, {
        upColor: settings.upColor,
        downColor: settings.downColor,
      });
      s.setData(bars.map((b) => ({ time: b.time as Time, open: b.open, high: b.high, low: b.low, close: b.close })));
      mainSeries = s;
    } else if (chartType === 'line') {
      const s = chart.addSeries(LineSeries, { color: settings.upColor, lineWidth: 2 });
      s.setData(bars.map((b) => ({ time: b.time as Time, value: b.close })));
      mainSeries = s;
    } else if (chartType === 'area') {
      const s = chart.addSeries(AreaSeries, {
        lineColor: settings.upColor,
        topColor: 'rgba(16, 185, 129, 0.32)',
        bottomColor: 'rgba(16, 185, 129, 0.02)',
        lineWidth: 2,
      });
      s.setData(bars.map((b) => ({ time: b.time as Time, value: b.close })));
      mainSeries = s;
    } else {
      const s = chart.addSeries(BaselineSeries, {
        baseValue: { type: 'price', price: data.previousClose },
        topLineColor: settings.upColor,
        topFillColor1: 'rgba(16, 185, 129, 0.28)',
        topFillColor2: 'rgba(16, 185, 129, 0.02)',
        bottomLineColor: settings.downColor,
        bottomFillColor1: 'rgba(239, 68, 68, 0.02)',
        bottomFillColor2: 'rgba(239, 68, 68, 0.28)',
      });
      s.setData(bars.map((b) => ({ time: b.time as Time, value: b.close })));
      mainSeries = s;
    }

    mainSeriesRef.current = mainSeries;

    if (settings.showPreviousClose && data.previousClose > 0) {
      mainSeries.createPriceLine({
        price: data.previousClose,
        color: '#64748B',
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: 'Prev Close',
      });
    }

    // Volume Histogram
    if (settings.showVolume) {
      const volSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: '',
      });
      volSeries.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      volSeries.setData(
        bars.map((b) => ({
          time: b.time as Time,
          value: b.volume,
          color: b.close >= b.open ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.45)',
        }))
      );
      volSeriesRef.current = volSeries;
    } else {
      volSeriesRef.current = null;
    }

    // Overlay & Oscillator Indicators
    indicators
      .filter((ind) => ind.visible)
      .forEach((ind) => {
        const period = ind.params?.period ?? 20;
        if (ind.type === 'SMA') {
          const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, title: `SMA(${period})` });
          s.setData(calcSMA(bars, period).map((p) => ({ time: p.time as Time, value: p.value })));
        } else if (ind.type === 'EMA') {
          const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, title: `EMA(${period})` });
          s.setData(calcEMA(bars, period).map((p) => ({ time: p.time as Time, value: p.value })));
        } else if (ind.type === 'WMA') {
          const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, title: `WMA(${period})` });
          s.setData(calcWMA(bars, period).map((p) => ({ time: p.time as Time, value: p.value })));
        } else if (ind.type === 'VWAP') {
          const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, title: 'VWAP' });
          s.setData(calcVWAP(bars).map((p) => ({ time: p.time as Time, value: p.value })));
        } else if (ind.type === 'BB') {
          const bb = calcBollingerBands(bars, period, ind.params?.stdDev ?? 2);
          chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, title: 'BB Upper' }).setData(bb.upper.map((p) => ({ time: p.time as Time, value: p.value })));
          chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, title: 'BB Mid' }).setData(bb.middle.map((p) => ({ time: p.time as Time, value: p.value })));
          chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, title: 'BB Lower' }).setData(bb.lower.map((p) => ({ time: p.time as Time, value: p.value })));
        } else if (ind.type === 'KC') {
          const kc = calcKeltnerChannels(bars, period, ind.params?.mult ?? 2);
          chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, title: 'KC Upper' }).setData(kc.upper.map((p) => ({ time: p.time as Time, value: p.value })));
          chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, title: 'KC Lower' }).setData(kc.lower.map((p) => ({ time: p.time as Time, value: p.value })));
        } else if (ind.type === 'ICHIMOKU') {
          const ichi = calcIchimoku(bars, ind.params?.tenkan ?? 9, ind.params?.kijun ?? 26);
          chart.addSeries(LineSeries, { color: '#22D3EE', lineWidth: 1, title: 'Tenkan' }).setData(ichi.tenkanSen.map((p) => ({ time: p.time as Time, value: p.value })));
          chart.addSeries(LineSeries, { color: '#F472B6', lineWidth: 1, title: 'Kijun' }).setData(ichi.kijunSen.map((p) => ({ time: p.time as Time, value: p.value })));
        } else if (ind.type === 'PSAR') {
          const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, lineStyle: 3, title: 'PSAR' });
          s.setData(calcParabolicSAR(bars).map((p) => ({ time: p.time as Time, value: p.value })));
        } else {
          // Separate price scale for oscillators
          const scaleId = `osc-${ind.type}`;
          const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, priceScaleId: scaleId, title: ind.type });
          s.priceScale().applyOptions({ scaleMargins: { top: 0.72, bottom: 0.04 } });
          const pts =
            ind.type === 'RSI'
              ? calcRSI(bars, period)
              : ind.type === 'ATR'
                ? calcATR(bars, period)
                : ind.type === 'OBV'
                  ? calcOBV(bars)
                  : ind.type === 'CCI'
                    ? calcCCI(bars, period)
                    : ind.type === 'MFI'
                      ? calcMFI(bars, period)
                      : ind.type === 'MOM'
                        ? calcMomentum(bars, period)
                        : ind.type === 'STOCHRSI'
                          ? calcStochRSI(bars, period)
                          : ind.type === 'VOLMA'
                            ? calcVolumeMA(bars, period)
                            : calcMACD(bars).macdLine;
          s.setData(pts.map((p) => ({ time: p.time as Time, value: p.value })));
        }
      });

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoverBar(null);
        return;
      }
      const found = barsRef.current.find((b) => b.time === Number(param.time));
      setHoverBar(found ?? null);
    });

    barsRef.current = bars;
    if (bars.length > 90) {
      chart.timeScale().setVisibleLogicalRange({
        from: bars.length - 90,
        to: bars.length - 1,
      });
    } else {
      chart.timeScale().fitContent();
    }

    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (!range || range.from >= 10 || fetchingOlderRef.current || noMoreHistoryRef.current) return;
      const currentBars = barsRef.current;
      if (currentBars.length === 0) return;

      fetchingOlderRef.current = true;
      const earliest = currentBars[0].time;
      fetch(
        `/api/chart/ohlcv?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&before=${earliest}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((older: ChartDataResponse | null) => {
          if (!older?.bars?.length || !chartRef.current || !mainSeriesRef.current) {
            noMoreHistoryRef.current = true;
            return;
          }
          const existingTimes = new Set(barsRef.current.map((b) => b.time));
          const newBars = older.bars.filter((b) => !existingTimes.has(b.time));
          if (newBars.length === 0) {
            noMoreHistoryRef.current = true;
            return;
          }

          const merged = [...newBars, ...barsRef.current].sort((a, b) => a.time - b.time);
          const addedCount = merged.length - barsRef.current.length;
          const prevRange = chartRef.current.timeScale().getVisibleLogicalRange();

          barsRef.current = merged;

          if (chartType === 'candlestick' || chartType === 'hollow' || chartType === 'bar') {
            mainSeriesRef.current.setData(
              merged.map((b) => ({ time: b.time as Time, open: b.open, high: b.high, low: b.low, close: b.close }))
            );
          } else {
            mainSeriesRef.current.setData(merged.map((b) => ({ time: b.time as Time, value: b.close })));
          }

          if (volSeriesRef.current) {
            volSeriesRef.current.setData(
              merged.map((b) => ({
                time: b.time as Time,
                value: b.volume,
                color: b.close >= b.open ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.45)',
              }))
            );
          }

          if (prevRange) {
            chartRef.current.timeScale().setVisibleLogicalRange({
              from: prevRange.from + addedCount,
              to: prevRange.to + addedCount,
            });
          }
        })
        .catch(() => {})
        .finally(() => {
          fetchingOlderRef.current = false;
        });
    });

    const handleResize = () => {
      if (!containerRef.current) return;
      chart.applyOptions({
        width: containerRef.current.clientWidth,
        height: isFullscreen ? window.innerHeight - 130 : 480,
      });
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
    };
  }, [data, chartType, settings, indicators, isFullscreen]);

  // Update chart surface colors smoothly when switching Light / Dark theme
  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.applyOptions({
      layout: {
        background: {
          type: ColorType.Solid,
          color: settings.background === 'auto' ? (isLight ? '#FFFFFF' : '#0B1220') : settings.background,
        },
        textColor: isLight ? '#475569' : '#94A3B8',
      },
      grid: {
        vertLines: {
          visible: settings.gridVisible,
          color: isLight ? `rgba(15, 23, 42, ${settings.gridOpacity})` : `rgba(148, 163, 184, ${settings.gridOpacity})`,
        },
        horzLines: {
          visible: settings.gridVisible,
          color: isLight ? `rgba(15, 23, 42, ${settings.gridOpacity})` : `rgba(148, 163, 184, ${settings.gridOpacity})`,
        },
      },
      rightPriceScale: {
        borderColor: isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.18)',
      },
      timeScale: {
        borderColor: isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.18)',
      },
    });
  }, [isLight, settings]);

  // Comparison series loader
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || comparisons.length === 0) return;

    comparisons.forEach(async (comp) => {
      try {
        const res = await fetch(`/api/chart/ohlcv?symbol=${encodeURIComponent(comp.symbol)}&timeframe=${encodeURIComponent(timeframe)}`);
        if (!res.ok) return;
        const json = (await res.json()) as ChartDataResponse;
        if (!json.bars?.length || !chartRef.current) return;
        const base = json.bars[0].close || 1;
        const s = chartRef.current.addSeries(LineSeries, {
          color: comp.color,
          lineWidth: 2,
          priceScaleId: 'compare',
          title: comp.symbol,
        });
        s.setData(
          json.bars.map((b) => ({
            time: b.time as Time,
            value: ((b.close - base) / base) * 100,
          }))
        );
      } catch {
        // ignore failed comparison fetch
      }
    });
  }, [comparisons, timeframe, data]);

  const activeBar = hoverBar ?? liveBar ?? data?.bars[data.bars.length - 1] ?? null;
  const effectiveStatus = liveStatus ?? data?.dataStatus;
  const filteredIndicators = useMemo(
    () =>
      INDICATOR_CATALOG.filter(
        (i) =>
          i.name.toLowerCase().includes(indicatorSearch.toLowerCase()) ||
          i.category.toLowerCase().includes(indicatorSearch.toLowerCase())
      ),
    [indicatorSearch]
  );

  const toggleIndicator = (def: (typeof INDICATOR_CATALOG)[number]) => {
    const exists = indicators.find((i) => i.type === def.type);
    const next = exists
      ? indicators.filter((i) => i.type !== def.type)
      : [
          ...indicators,
          {
            id: `${def.type}-${Date.now()}`,
            type: def.type,
            params: def.defaultParams,
            color: def.defaultColor,
            lineWidth: 2,
            visible: true,
          },
        ];
    setIndicators(next);
    persistState('indicators', { indicators: next });
  };

  const handleScreenshot = () => {
    if (!chartRef.current) return;
    const canvas = chartRef.current.takeScreenshot();
    const link = document.createElement('a');
    link.download = `${symbol}-${timeframe}-chart.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleFullscreen = () => {
    if (!wrapperRef.current) return;
    if (!document.fullscreenElement) {
      wrapperRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleCreateAlert = async () => {
    const val = Number(alertTarget);
    if (!Number.isFinite(val) || val <= 0) return;
    const res = await fetch('/api/chart/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol, condition: alertCond, targetValue: val }),
    });
    if (res.ok) {
      const json = await res.json();
      setAlerts((a) => [json.alert, ...a]);
      setAlertTarget('');
    }
  };

  const handleDeleteAlert = async (id: string) => {
    await fetch(`/api/chart/alerts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setAlerts((a) => a.filter((x) => x._id !== id));
  };

  const DRAWING_TOOLS: Array<{ id: DrawingToolType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'cursor', label: 'Crosshair / Cursor', icon: MousePointer },
    { id: 'trendline', label: 'Trendline', icon: Slash },
    { id: 'hline', label: 'Horizontal Line', icon: Minus },
    { id: 'vline', label: 'Vertical Line', icon: MoveHorizontal },
    { id: 'ray', label: 'Ray', icon: ArrowUpRight },
    { id: 'channel', label: 'Parallel Channel', icon: Layers },
    { id: 'rectangle', label: 'Rectangle', icon: Square },
    { id: 'circle', label: 'Circle', icon: CircleIcon },
    { id: 'text', label: 'Text Annotation', icon: Type },
    { id: 'fib_retracement', label: 'Fibonacci Retracement', icon: Activity },
    { id: 'price_range', label: 'Price / Date Range', icon: Ruler },
  ];

  return (
    <div
      ref={wrapperRef}
      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 overflow-hidden shadow-xl"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0F172A]">
        <div className="flex items-center gap-2.5">
          <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">{symbol}</span>
          {data && effectiveStatus && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                effectiveStatus === 'live'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : effectiveStatus === 'delayed'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300'
              }`}
            >
              {effectiveStatus === 'live' && (
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              )}
              {effectiveStatus}
            </span>
          )}
        </div>

        {/* Timeframe Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
          {[...INTRADAY_TF, ...HISTORICAL_TF].map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                timeframe === tf
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/5'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <select
            value={chartType}
            onChange={(e) => setChartType(e.target.value as ChartTypeOption)}
            className="h-9 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-white/10 px-3 text-sm text-slate-800 dark:text-slate-200"
            aria-label="Chart Type"
          >
            <option value="candlestick">Candlestick</option>
            <option value="hollow">Hollow Candle</option>
            <option value="line">Line</option>
            <option value="area">Area</option>
            <option value="baseline">Baseline</option>
            <option value="bar">Bar</option>
          </select>

          <button type="button" onClick={() => setShowIndicators(true)} className="h-9 px-3.5 rounded-lg text-sm font-medium bg-slate-200/70 hover:bg-slate-200 text-slate-800 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-100 flex items-center gap-1.5">
            <Activity className="h-4 w-4 text-cyan-600 dark:text-cyan-400" /> Indicators ({indicators.length})
          </button>
          <button type="button" onClick={() => setShowCompare(true)} className="h-9 px-3.5 rounded-lg text-sm font-medium bg-slate-200/70 hover:bg-slate-200 text-slate-800 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-100 flex items-center gap-1.5">
            <GitCompare className="h-4 w-4 text-indigo-600 dark:text-indigo-400" /> Compare
          </button>
          <button type="button" onClick={() => setShowAlerts(true)} className="h-9 px-3.5 rounded-lg text-sm font-medium bg-slate-200/70 hover:bg-slate-200 text-slate-800 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-100 flex items-center gap-1.5">
            <Bell className="h-4 w-4 text-amber-600 dark:text-amber-400" /> Alerts ({alerts.length})
          </button>
          <button type="button" onClick={handleUndo} title="Undo" className="p-2 rounded-lg text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-white/10">
            <Undo2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={handleRedo} title="Redo" className="p-2 rounded-lg text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-white/10">
            <Redo2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => chartRef.current?.timeScale().fitContent()} title="Reset Zoom" className="p-2 rounded-lg text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-white/10">
            <RotateCcw className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setShowSettings(true)} title="Chart Settings" className="p-2 rounded-lg text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-white/10">
            <Settings className="h-4 w-4" />
          </button>
          <button type="button" onClick={handleScreenshot} title="Screenshot" className="p-2 rounded-lg text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-white/10">
            <Camera className="h-4 w-4" />
          </button>
          <button type="button" onClick={handleFullscreen} title="Fullscreen" className="p-2 rounded-lg text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-white/10">
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* OHLCV Header */}
      {settings.showOhlcHeader && activeBar && (
        <div className="flex flex-wrap items-center gap-5 px-4 py-2 text-xs sm:text-sm font-mono border-b border-slate-200 dark:border-white/5 bg-white dark:bg-[#0B1220] text-slate-600 dark:text-slate-300">
          <span>O: <strong className="text-slate-900 dark:text-white">{activeBar.open.toFixed(2)}</strong></span>
          <span>H: <strong className="text-emerald-600 dark:text-emerald-400">{activeBar.high.toFixed(2)}</strong></span>
          <span>L: <strong className="text-red-600 dark:text-red-400">{activeBar.low.toFixed(2)}</strong></span>
          <span>C: <strong className="text-slate-900 dark:text-white">{activeBar.close.toFixed(2)}</strong></span>
          <span>Vol: <strong className="text-slate-800 dark:text-slate-200">{activeBar.volume.toLocaleString()}</strong></span>
        </div>
      )}

      {/* Main Body: Left Drawing Toolbar + Chart Canvas */}
      <div className="flex relative">
        <div className="w-10 shrink-0 border-r border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0F172A] flex flex-col items-center py-2 gap-1">
          {DRAWING_TOOLS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              title={label}
              onClick={() => setActiveTool(id)}
              className={`p-2 rounded-lg transition-colors ${
                activeTool === id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/5'
              }`}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
          <button
            type="button"
            title="Clear All Drawings"
            onClick={() => handleDrawingsChange([])}
            className="mt-auto p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <div className="relative flex-1 min-w-0">
          {loading && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-white/75 dark:bg-[#0B1220]/70 text-xs text-slate-700 dark:text-slate-300">
              Loading {symbol} ({timeframe})...
            </div>
          )}
          {errorMsg && (
            <div className="h-[480px] flex items-center justify-center text-sm text-amber-600 dark:text-amber-400">
              {errorMsg}
            </div>
          )}
          <div ref={containerRef} className="w-full" />
          <DrawingOverlay
            chart={chartRef.current}
            series={mainSeriesRef.current}
            activeTool={activeTool}
            drawings={drawings}
            onChangeDrawings={handleDrawingsChange}
            onToolComplete={() => setActiveTool('cursor')}
          />
        </div>
      </div>

      {/* Indicators Modal */}
      {showIndicators && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <DraggableModalCard className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Technical Indicators</h3>
              <button type="button" onClick={() => setShowIndicators(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-white/10">
              <Search className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <input
                value={indicatorSearch}
                onChange={(e) => setIndicatorSearch(e.target.value)}
                placeholder="Search SMA, EMA, RSI, MACD, Bollinger..."
                className="bg-transparent text-sm w-full outline-none"
              />
            </div>
            <div className="max-h-72 overflow-y-auto space-y-1.5">
              {filteredIndicators.map((ind) => {
                const active = indicators.some((i) => i.type === ind.type);
                return (
                  <button
                    key={ind.type}
                    type="button"
                    onClick={() => toggleIndicator(ind)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-sm ${
                      active ? 'bg-indigo-600/15 border border-indigo-500/40' : 'hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div>
                      <p className="font-medium">{ind.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{ind.category}</p>
                    </div>
                    <span className="text-xs font-semibold">{active ? 'Added' : '+ Add'}</span>
                  </button>
                );
              })}
            </div>
          </DraggableModalCard>
        </div>
      )}

      {/* Compare Modal */}
      {showCompare && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <DraggableModalCard className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Compare Stocks / Indices (%)</h3>
              <button type="button" onClick={() => setShowCompare(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="flex gap-2">
              <input
                value={compareInput}
                onChange={(e) => setCompareInput(e.target.value)}
                placeholder="e.g. TCS.NS, ^NSEI, ^BSESN"
                className="flex-1 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-white/10 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const sym = compareInput.trim().toUpperCase();
                  if (!sym) return;
                  const colors = ['#A855F7', '#EC4899', '#22D3EE', '#FBBF24'];
                  const next = [...comparisons, { symbol: sym, color: colors[comparisons.length % colors.length] }];
                  setComparisons(next);
                  persistState('comparisons', { comparedSymbols: next });
                  setCompareInput('');
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold"
              >
                Add
              </button>
            </div>
            <div className="space-y-1.5">
              {comparisons.map((c) => (
                <div key={c.symbol} className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 dark:bg-white/5 text-sm">
                  <span style={{ color: c.color }} className="font-semibold">{c.symbol}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = comparisons.filter((x) => x.symbol !== c.symbol);
                      setComparisons(next);
                      persistState('comparisons', { comparedSymbols: next });
                    }}
                    className="text-xs text-rose-600 dark:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </DraggableModalCard>
        </div>
      )}

      {/* Alerts Modal */}
      {showAlerts && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <DraggableModalCard className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Price Alerts — {symbol}</h3>
              <button type="button" onClick={() => setShowAlerts(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="flex gap-2">
              <select
                value={alertCond}
                onChange={(e) => setAlertCond(e.target.value as AlertRow['condition'])}
                className="px-2 py-2 rounded-lg bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="crosses_above">Crosses Above</option>
                <option value="crosses_below">Crosses Below</option>
                <option value="reaches">Reaches</option>
                <option value="percent_move">% Move</option>
              </select>
              <input
                type="number"
                value={alertTarget}
                onChange={(e) => setAlertTarget(e.target.value)}
                placeholder="Target price"
                className="flex-1 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-white/10 text-sm"
              />
              <button type="button" onClick={handleCreateAlert} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">
                Create
              </button>
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {alerts.map((a) => (
                <div key={a._id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 dark:bg-white/5 text-xs">
                  <span>{a.condition.replace('_', ' ')} <strong>{a.targetValue}</strong></span>
                  <button type="button" onClick={() => handleDeleteAlert(a._id)} className="text-rose-600 dark:text-rose-400">Delete</button>
                </div>
              ))}
            </div>
          </DraggableModalCard>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <DraggableModalCard className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Chart Settings</h3>
              <button type="button" onClick={() => setShowSettings(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between">
                <span>Show Volume</span>
                <input
                  type="checkbox"
                  checked={settings.showVolume}
                  onChange={(e) => {
                    const next = { ...settings, showVolume: e.target.checked };
                    setSettings(next);
                    persistState('settings', next);
                  }}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Previous Close Line</span>
                <input
                  type="checkbox"
                  checked={settings.showPreviousClose}
                  onChange={(e) => {
                    const next = { ...settings, showPreviousClose: e.target.checked };
                    setSettings(next);
                    persistState('settings', next);
                  }}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Grid</span>
                <input
                  type="checkbox"
                  checked={settings.gridVisible}
                  onChange={(e) => {
                    const next = { ...settings, gridVisible: e.target.checked };
                    setSettings(next);
                    persistState('settings', next);
                  }}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Price Scale</span>
                <select
                  value={settings.priceScaleMode}
                  onChange={(e) => {
                    const next = { ...settings, priceScaleMode: e.target.value as 'normal' | 'logarithmic' | 'percentage' };
                    setSettings(next);
                    persistState('settings', next);
                  }}
                  className="px-2 py-1 rounded bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-white/10 text-xs"
                >
                  <option value="normal">Normal</option>
                  <option value="logarithmic">Logarithmic</option>
                  <option value="percentage">Percentage</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  setSettings(DEFAULT_SETTINGS);
                  persistState('settings', DEFAULT_SETTINGS);
                }}
                className="w-full py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-xs font-semibold"
              >
                Reset Chart Settings
              </button>
            </div>
          </DraggableModalCard>
        </div>
      )}
    </div>
  );
}
