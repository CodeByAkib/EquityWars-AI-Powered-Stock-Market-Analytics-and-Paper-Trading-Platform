'use client';

import { useRef, useState } from 'react';
import type { IChartApi, ISeriesApi, Time } from 'lightweight-charts';
import type { ChartDrawingItem } from '@/database/models/chart.model';

export type DrawingToolType =
  | 'cursor'
  | 'trendline'
  | 'hline'
  | 'vline'
  | 'ray'
  | 'extended'
  | 'channel'
  | 'rectangle'
  | 'circle'
  | 'arrow'
  | 'text'
  | 'fib_retracement'
  | 'fib_extension'
  | 'price_range'
  | 'date_range';

interface DrawingOverlayProps {
  chart: IChartApi | null;
  series: ISeriesApi<'Candlestick' | 'Line' | 'Area' | 'Baseline' | 'Bar'> | null;
  activeTool: DrawingToolType;
  drawings: ChartDrawingItem[];
  onChangeDrawings: (next: ChartDrawingItem[]) => void;
  onToolComplete: () => void;
  activeColor?: string;
}

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

export default function DrawingOverlay({
  chart,
  series,
  activeTool,
  drawings,
  onChangeDrawings,
  onToolComplete,
  activeColor = '#38BDF8',
}: DrawingOverlayProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draft, setDraft] = useState<ChartDrawingItem | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const toChartCoords = (clientX: number, clientY: number) => {
    if (!svgRef.current || !chart || !series) return null;
    const rect = svgRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const time = chart.timeScale().coordinateToTime(x) as number | null;
    const price = series.coordinateToPrice(y);
    if (time === null || price === null) return null;
    return { time: Number(time), price: Number(price) };
  };

  const toPixel = (pt: { time: number; price: number }) => {
    if (!chart || !series) return null;
    const x = chart.timeScale().timeToCoordinate(pt.time as Time);
    const y = series.priceToCoordinate(pt.price);
    if (x === null || y === null) return null;
    return { x: Number(x), y: Number(y) };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activeTool === 'cursor') {
      setSelectedId(null);
      return;
    }
    const pt = toChartCoords(e.clientX, e.clientY);
    if (!pt) return;

    if (activeTool === 'hline' || activeTool === 'vline' || activeTool === 'text') {
      let text: string | undefined;
      if (activeTool === 'text') {
        text = window.prompt('Enter annotation text:') || undefined;
        if (!text) return;
      }
      const item: ChartDrawingItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tool: activeTool,
        points: [pt],
        color: activeColor,
        lineWidth: 2,
        text,
      };
      onChangeDrawings([...drawings, item]);
      onToolComplete();
      return;
    }

    if (!draft) {
      setDraft({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tool: activeTool,
        points: [pt, pt],
        color: activeColor,
        lineWidth: 2,
      });
    } else {
      const finalized = { ...draft, points: [draft.points[0], pt] };
      onChangeDrawings([...drawings, finalized]);
      setDraft(null);
      onToolComplete();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draft) return;
    const pt = toChartCoords(e.clientX, e.clientY);
    if (!pt) return;
    setDraft({ ...draft, points: [draft.points[0], pt] });
  };

  const allItems = draft ? [...drawings, draft] : drawings;

  const renderShape = (d: ChartDrawingItem) => {
    const p1 = d.points[0] ? toPixel(d.points[0]) : null;
    const p2 = d.points[1] ? toPixel(d.points[1]) : null;
    if (!p1) return null;
    const isSelected = d.id === selectedId;
    const stroke = isSelected ? '#FBBF24' : d.color;

    if (d.tool === 'hline') {
      return (
        <g key={d.id} onClick={(e) => { e.stopPropagation(); setSelectedId(d.id); }}>
          <line x1={0} x2="100%" y1={p1.y} y2={p1.y} stroke={stroke} strokeWidth={d.lineWidth} strokeDasharray="5 4" />
        </g>
      );
    }
    if (d.tool === 'vline') {
      return (
        <g key={d.id} onClick={(e) => { e.stopPropagation(); setSelectedId(d.id); }}>
          <line x1={p1.x} x2={p1.x} y1={0} y2="100%" stroke={stroke} strokeWidth={d.lineWidth} strokeDasharray="5 4" />
        </g>
      );
    }
    if (d.tool === 'text') {
      return (
        <g key={d.id} onClick={(e) => { e.stopPropagation(); setSelectedId(d.id); }}>
          <text x={p1.x} y={p1.y} fill={stroke} fontSize="13" fontWeight="600">
            {d.text}
          </text>
        </g>
      );
    }
    if (!p2) return null;

    if (d.tool === 'rectangle' || d.tool === 'price_range' || d.tool === 'date_range') {
      const x = Math.min(p1.x, p2.x);
      const y = Math.min(p1.y, p2.y);
      const w = Math.abs(p2.x - p1.x);
      const h = Math.abs(p2.y - p1.y);
      const priceDiff = d.points[1].price - d.points[0].price;
      const pctDiff = d.points[0].price ? (priceDiff / d.points[0].price) * 100 : 0;
      return (
        <g key={d.id} onClick={(e) => { e.stopPropagation(); setSelectedId(d.id); }}>
          <rect x={x} y={y} width={w} height={h} fill={stroke} fillOpacity={0.12} stroke={stroke} strokeWidth={d.lineWidth} />
          {(d.tool === 'price_range' || d.tool === 'date_range') && (
            <text x={x + 6} y={y + 16} fill={stroke} fontSize="11" fontWeight="600">
              {priceDiff >= 0 ? '+' : ''}
              {priceDiff.toFixed(2)} ({pctDiff >= 0 ? '+' : ''}{pctDiff.toFixed(2)}%)
            </text>
          )}
        </g>
      );
    }

    if (d.tool === 'circle') {
      const r = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      return (
        <g key={d.id} onClick={(e) => { e.stopPropagation(); setSelectedId(d.id); }}>
          <circle cx={p1.x} cy={p1.y} r={r} fill={stroke} fillOpacity={0.1} stroke={stroke} strokeWidth={d.lineWidth} />
        </g>
      );
    }

    if (d.tool === 'fib_retracement' || d.tool === 'fib_extension') {
      const xMin = Math.min(p1.x, p2.x);
      const xMax = Math.max(p1.x, p2.x);
      return (
        <g key={d.id} onClick={(e) => { e.stopPropagation(); setSelectedId(d.id); }}>
          {FIB_LEVELS.map((lvl) => {
            const y = p1.y + (p2.y - p1.y) * lvl;
            return (
              <g key={lvl}>
                <line x1={xMin} x2={xMax} y1={y} y2={y} stroke={stroke} strokeWidth={1.2} strokeDasharray="3 3" />
                <text x={xMax + 4} y={y + 3} fill={stroke} fontSize="10">
                  {(lvl * 100).toFixed(1)}%
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    if (d.tool === 'channel') {
      const offset = 32;
      return (
        <g key={d.id} onClick={(e) => { e.stopPropagation(); setSelectedId(d.id); }}>
          <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={stroke} strokeWidth={d.lineWidth} />
          <line x1={p1.x} y1={p1.y + offset} x2={p2.x} y2={p2.y + offset} stroke={stroke} strokeWidth={d.lineWidth} strokeDasharray="4 3" />
        </g>
      );
    }

    return (
      <g key={d.id} onClick={(e) => { e.stopPropagation(); setSelectedId(d.id); }}>
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={stroke} strokeWidth={d.lineWidth} />
        <circle cx={p1.x} cy={p1.y} r={3.5} fill={stroke} />
        <circle cx={p2.x} cy={p2.y} r={3.5} fill={stroke} />
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      className={`absolute inset-0 w-full h-full z-20 ${
        activeTool === 'cursor' ? 'pointer-events-none' : 'pointer-events-auto cursor-crosshair'
      }`}
    >
      {allItems.map(renderShape)}
    </svg>
  );
}
