'use client';

import EquityChartTerminal from '@/components/chart/EquityChartTerminal';
import type { ChartDataResponse } from '@/lib/market-data/chart-service';
import type { ChartCandlePoint } from '@/lib/market-data/types';

export default function IndiaInteractiveChart({
  symbol,
  initialData,
}: {
  symbol: string;
  initialPoints?: ChartCandlePoint[];
  initialData?: ChartDataResponse | null;
}) {
  return <EquityChartTerminal symbol={symbol} initialData={initialData} />;
}
