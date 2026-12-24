import type { OhlcvBar } from '@/lib/market-data/chart-service';

export interface IndicatorPoint {
  time: number;
  value: number;
}

export interface IndicatorDefinition {
  type: string;
  name: string;
  category: 'Trend' | 'Momentum' | 'Volatility' | 'Volume';
  overlay: boolean;
  defaultParams: Record<string, number>;
  defaultColor: string;
}

export const INDICATOR_CATALOG: IndicatorDefinition[] = [
  // Trend
  { type: 'SMA', name: 'Simple Moving Average (SMA)', category: 'Trend', overlay: true, defaultParams: { period: 20 }, defaultColor: '#38BDF8' },
  { type: 'EMA', name: 'Exponential Moving Average (EMA)', category: 'Trend', overlay: true, defaultParams: { period: 20 }, defaultColor: '#A855F7' },
  { type: 'WMA', name: 'Weighted Moving Average (WMA)', category: 'Trend', overlay: true, defaultParams: { period: 20 }, defaultColor: '#F472B6' },
  { type: 'VWAP', name: 'Volume Weighted Avg Price (VWAP)', category: 'Trend', overlay: true, defaultParams: {}, defaultColor: '#FBBF24' },
  { type: 'ICHIMOKU', name: 'Ichimoku Cloud', category: 'Trend', overlay: true, defaultParams: { tenkan: 9, kijun: 26, senkouB: 52 }, defaultColor: '#22D3EE' },
  { type: 'PSAR', name: 'Parabolic SAR', category: 'Trend', overlay: true, defaultParams: { step: 0.02, max: 0.2 }, defaultColor: '#FB7185' },
  // Momentum
  { type: 'RSI', name: 'Relative Strength Index (RSI)', category: 'Momentum', overlay: false, defaultParams: { period: 14 }, defaultColor: '#818CF8' },
  { type: 'MACD', name: 'MACD (12, 26, 9)', category: 'Momentum', overlay: false, defaultParams: { fast: 12, slow: 26, signal: 9 }, defaultColor: '#38BDF8' },
  { type: 'STOCHRSI', name: 'Stochastic RSI', category: 'Momentum', overlay: false, defaultParams: { period: 14 }, defaultColor: '#C084FC' },
  { type: 'CCI', name: 'Commodity Channel Index (CCI)', category: 'Momentum', overlay: false, defaultParams: { period: 20 }, defaultColor: '#2DD4BF' },
  { type: 'MOM', name: 'Momentum (MOM)', category: 'Momentum', overlay: false, defaultParams: { period: 10 }, defaultColor: '#F59E0B' },
  // Volatility
  { type: 'BB', name: 'Bollinger Bands (20, 2)', category: 'Volatility', overlay: true, defaultParams: { period: 20, stdDev: 2 }, defaultColor: '#60A5FA' },
  { type: 'ATR', name: 'Average True Range (ATR)', category: 'Volatility', overlay: false, defaultParams: { period: 14 }, defaultColor: '#FB923C' },
  { type: 'KC', name: 'Keltner Channels (20, 2)', category: 'Volatility', overlay: true, defaultParams: { period: 20, mult: 2 }, defaultColor: '#34D399' },
  // Volume
  { type: 'OBV', name: 'On-Balance Volume (OBV)', category: 'Volume', overlay: false, defaultParams: {}, defaultColor: '#22D3EE' },
  { type: 'VOLMA', name: 'Volume Moving Average', category: 'Volume', overlay: false, defaultParams: { period: 20 }, defaultColor: '#A78BFA' },
  { type: 'MFI', name: 'Money Flow Index (MFI)', category: 'Volume', overlay: false, defaultParams: { period: 14 }, defaultColor: '#F472B6' },
];

export function calcSMA(bars: OhlcvBar[], period = 20): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  let sum = 0;
  for (let i = 0; i < bars.length; i++) {
    sum += bars[i].close;
    if (i >= period) sum -= bars[i - period].close;
    if (i >= period - 1) {
      out.push({ time: bars[i].time, value: sum / period });
    }
  }
  return out;
}

export function calcEMA(bars: OhlcvBar[], period = 20): IndicatorPoint[] {
  if (bars.length < period) return [];
  const k = 2 / (period + 1);
  let ema = bars.slice(0, period).reduce((acc, b) => acc + b.close, 0) / period;
  const out: IndicatorPoint[] = [{ time: bars[period - 1].time, value: ema }];
  for (let i = period; i < bars.length; i++) {
    ema = bars[i].close * k + ema * (1 - k);
    out.push({ time: bars[i].time, value: ema });
  }
  return out;
}

export function calcWMA(bars: OhlcvBar[], period = 20): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < bars.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += bars[i - period + 1 + j].close * (j + 1);
    }
    out.push({ time: bars[i].time, value: sum / denom });
  }
  return out;
}

export function calcVWAP(bars: OhlcvBar[]): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  let cumPV = 0;
  let cumVol = 0;
  for (const b of bars) {
    const typical = (b.high + b.low + b.close) / 3;
    const vol = b.volume > 0 ? b.volume : 1;
    cumPV += typical * vol;
    cumVol += vol;
    out.push({ time: b.time, value: cumPV / cumVol });
  }
  return out;
}

export function calcBollingerBands(bars: OhlcvBar[], period = 20, mult = 2) {
  const upper: IndicatorPoint[] = [];
  const middle: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];
  for (let i = period - 1; i < bars.length; i++) {
    const slice = bars.slice(i - period + 1, i + 1);
    const mean = slice.reduce((s, b) => s + b.close, 0) / period;
    const variance = slice.reduce((s, b) => s + (b.close - mean) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    const t = bars[i].time;
    middle.push({ time: t, value: mean });
    upper.push({ time: t, value: mean + mult * sd });
    lower.push({ time: t, value: mean - mult * sd });
  }
  return { upper, middle, lower };
}

export function calcRSI(bars: OhlcvBar[], period = 14): IndicatorPoint[] {
  if (bars.length <= period) return [];
  const out: IndicatorPoint[] = [];
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = bars[i].close - bars[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  out.push({
    time: bars[period].time,
    value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
  });
  for (let i = period + 1; i < bars.length; i++) {
    const diff = bars[i].close - bars[i - 1].close;
    avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
    out.push({
      time: bars[i].time,
      value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
    });
  }
  return out;
}

export function calcMACD(bars: OhlcvBar[], fast = 12, slow = 26, signal = 9) {
  const emaFast = calcEMA(bars, fast);
  const emaSlow = calcEMA(bars, slow);
  const slowMap = new Map(emaSlow.map((p) => [p.time, p.value]));
  const macdLine: IndicatorPoint[] = [];
  for (const f of emaFast) {
    const s = slowMap.get(f.time);
    if (s !== undefined) macdLine.push({ time: f.time, value: f.value - s });
  }
  if (macdLine.length < signal) return { macdLine, signalLine: [] as IndicatorPoint[], histogram: [] as IndicatorPoint[] };
  const k = 2 / (signal + 1);
  let sig = macdLine.slice(0, signal).reduce((a, b) => a + b.value, 0) / signal;
  const signalLine: IndicatorPoint[] = [{ time: macdLine[signal - 1].time, value: sig }];
  const histogram: IndicatorPoint[] = [{ time: macdLine[signal - 1].time, value: macdLine[signal - 1].value - sig }];
  for (let i = signal; i < macdLine.length; i++) {
    sig = macdLine[i].value * k + sig * (1 - k);
    signalLine.push({ time: macdLine[i].time, value: sig });
    histogram.push({ time: macdLine[i].time, value: macdLine[i].value - sig });
  }
  return { macdLine, signalLine, histogram };
}

export function calcATR(bars: OhlcvBar[], period = 14): IndicatorPoint[] {
  if (bars.length <= period) return [];
  const trs: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const tr = Math.max(
      bars[i].high - bars[i].low,
      Math.abs(bars[i].high - bars[i - 1].close),
      Math.abs(bars[i].low - bars[i - 1].close)
    );
    trs.push(tr);
  }
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const out: IndicatorPoint[] = [{ time: bars[period].time, value: atr }];
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out.push({ time: bars[i + 1].time, value: atr });
  }
  return out;
}

export function calcOBV(bars: OhlcvBar[]): IndicatorPoint[] {
  if (bars.length === 0) return [];
  let obv = 0;
  const out: IndicatorPoint[] = [{ time: bars[0].time, value: 0 }];
  for (let i = 1; i < bars.length; i++) {
    if (bars[i].close > bars[i - 1].close) obv += bars[i].volume;
    else if (bars[i].close < bars[i - 1].close) obv -= bars[i].volume;
    out.push({ time: bars[i].time, value: obv });
  }
  return out;
}

export function calcMomentum(bars: OhlcvBar[], period = 10): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  for (let i = period; i < bars.length; i++) {
    out.push({ time: bars[i].time, value: bars[i].close - bars[i - period].close });
  }
  return out;
}

export function calcCCI(bars: OhlcvBar[], period = 20): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  for (let i = period - 1; i < bars.length; i++) {
    const slice = bars.slice(i - period + 1, i + 1);
    const tps = slice.map((b) => (b.high + b.low + b.close) / 3);
    const mean = tps.reduce((a, b) => a + b, 0) / period;
    const meanDev = tps.reduce((a, b) => a + Math.abs(b - mean), 0) / period;
    const cci = meanDev === 0 ? 0 : (tps[tps.length - 1] - mean) / (0.015 * meanDev);
    out.push({ time: bars[i].time, value: cci });
  }
  return out;
}

export function calcMFI(bars: OhlcvBar[], period = 14): IndicatorPoint[] {
  if (bars.length <= period) return [];
  const out: IndicatorPoint[] = [];
  for (let i = period; i < bars.length; i++) {
    let posFlow = 0;
    let negFlow = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const tp = (bars[j].high + bars[j].low + bars[j].close) / 3;
      const prevTp = (bars[j - 1].high + bars[j - 1].low + bars[j - 1].close) / 3;
      const mf = tp * (bars[j].volume || 1);
      if (tp >= prevTp) posFlow += mf;
      else negFlow += mf;
    }
    const mfi = negFlow === 0 ? 100 : 100 - 100 / (1 + posFlow / negFlow);
    out.push({ time: bars[i].time, value: mfi });
  }
  return out;
}

export function calcVolumeMA(bars: OhlcvBar[], period = 20): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  let sum = 0;
  for (let i = 0; i < bars.length; i++) {
    sum += bars[i].volume;
    if (i >= period) sum -= bars[i - period].volume;
    if (i >= period - 1) out.push({ time: bars[i].time, value: sum / period });
  }
  return out;
}

export function calcIchimoku(bars: OhlcvBar[], tenkan = 9, kijun = 26) {
  const tenkanSen: IndicatorPoint[] = [];
  const kijunSen: IndicatorPoint[] = [];
  for (let i = 0; i < bars.length; i++) {
    if (i >= tenkan - 1) {
      const s = bars.slice(i - tenkan + 1, i + 1);
      tenkanSen.push({
        time: bars[i].time,
        value: (Math.max(...s.map((b) => b.high)) + Math.min(...s.map((b) => b.low))) / 2,
      });
    }
    if (i >= kijun - 1) {
      const s = bars.slice(i - kijun + 1, i + 1);
      kijunSen.push({
        time: bars[i].time,
        value: (Math.max(...s.map((b) => b.high)) + Math.min(...s.map((b) => b.low))) / 2,
      });
    }
  }
  return { tenkanSen, kijunSen };
}

export function calcParabolicSAR(bars: OhlcvBar[], step = 0.02, maxStep = 0.2): IndicatorPoint[] {
  if (bars.length < 2) return [];
  const out: IndicatorPoint[] = [];
  let isUp = bars[1].close >= bars[0].close;
  let sar = isUp ? bars[0].low : bars[0].high;
  let ep = isUp ? bars[1].high : bars[1].low;
  let af = step;

  for (let i = 1; i < bars.length; i++) {
    out.push({ time: bars[i].time, value: sar });
    sar = sar + af * (ep - sar);
    if (isUp) {
      if (bars[i].low < sar) {
        isUp = false;
        sar = ep;
        ep = bars[i].low;
        af = step;
      } else if (bars[i].high > ep) {
        ep = bars[i].high;
        af = Math.min(maxStep, af + step);
      }
    } else {
      if (bars[i].high > sar) {
        isUp = true;
        sar = ep;
        ep = bars[i].high;
        af = step;
      } else if (bars[i].low < ep) {
        ep = bars[i].low;
        af = Math.min(maxStep, af + step);
      }
    }
  }
  return out;
}

export function calcKeltnerChannels(bars: OhlcvBar[], period = 20, mult = 2) {
  const ema = calcEMA(bars, period);
  const atr = calcATR(bars, period);
  const atrMap = new Map(atr.map((p) => [p.time, p.value]));
  const upper: IndicatorPoint[] = [];
  const middle: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];
  for (const e of ema) {
    const a = atrMap.get(e.time);
    if (a !== undefined) {
      middle.push(e);
      upper.push({ time: e.time, value: e.value + mult * a });
      lower.push({ time: e.time, value: e.value - mult * a });
    }
  }
  return { upper, middle, lower };
}

export function calcStochRSI(bars: OhlcvBar[], period = 14): IndicatorPoint[] {
  const rsi = calcRSI(bars, period);
  const out: IndicatorPoint[] = [];
  for (let i = period - 1; i < rsi.length; i++) {
    const slice = rsi.slice(i - period + 1, i + 1).map((r) => r.value);
    const min = Math.min(...slice);
    const max = Math.max(...slice);
    out.push({
      time: rsi[i].time,
      value: max === min ? 50 : ((rsi[i].value - min) / (max - min)) * 100,
    });
  }
  return out;
}
