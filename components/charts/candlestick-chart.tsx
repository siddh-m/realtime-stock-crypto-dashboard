'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  ColorType,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { OHLCVCandle } from '@/types/api';
import type { TimeRange } from '@/hooks/use-asset-history';

interface CandlestickChartProps {
  data: OHLCVCandle[];
  /** Currently selected time range */
  selectedRange: TimeRange;
  /** Callback when time range changes */
  onRangeChange: (range: TimeRange) => void;
  /** Chart height in pixels */
  height?: number;
  /** Additional CSS class on the wrapper */
  className?: string;
}

const TIME_RANGES: TimeRange[] = ['1D', '1W', '1M', '3M', '1Y', 'ALL'];

const lightTheme = {
  layout: {
    background: { type: ColorType.Solid as const, color: '#ffffff' },
    textColor: '#333333',
  },
  grid: {
    vertLines: { color: '#f0f0f0' },
    horzLines: { color: '#f0f0f0' },
  },
  rightPriceScale: {
    borderColor: '#e0e0e0',
  },
  timeScale: {
    borderColor: '#e0e0e0',
  },
  crosshair: {
    vertLine: { color: '#9B9B9B', labelBackgroundColor: '#333333' },
    horzLine: { color: '#9B9B9B', labelBackgroundColor: '#333333' },
  },
};

const darkTheme = {
  layout: {
    background: { type: ColorType.Solid as const, color: '#1a1a1a' },
    textColor: '#d1d1d1',
  },
  grid: {
    vertLines: { color: '#2a2a2a' },
    horzLines: { color: '#2a2a2a' },
  },
  rightPriceScale: {
    borderColor: '#333333',
  },
  timeScale: {
    borderColor: '#333333',
  },
  crosshair: {
    vertLine: { color: '#666666', labelBackgroundColor: '#1a1a1a' },
    horzLine: { color: '#666666', labelBackgroundColor: '#1a1a1a' },
  },
};

function prepareData(data: OHLCVCandle[]) {
  if (!data || data.length === 0) return { candles: [], volumes: [] };

  const sorted = [...data].sort((a, b) => a.time - b.time);
  const seen = new Set<number>();
  const deduped = sorted.filter((c) => {
    if (seen.has(c.time)) return false;
    seen.add(c.time);
    return true;
  });

  const candles = deduped.map((c) => ({
    time: c.time as UTCTimestamp,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  }));

  const volumes = deduped.map((c) => ({
    time: c.time as UTCTimestamp,
    value: c.volume ?? 0,
    color: c.close >= c.open ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)',
  }));

  return { candles, volumes };
}

export function CandlestickChart({
  data,
  selectedRange,
  onRangeChange,
  height = 400,
  className,
}: CandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';

  // Create chart on mount, recreate when dark/height changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const theme = dark ? darkTheme : lightTheme;

    const chart = createChart(container, {
      ...theme,
      width: container.clientWidth,
      height,
      crosshair: {
        mode: CrosshairMode.Normal,
        ...theme.crosshair,
      },
      timeScale: {
        ...theme.timeScale,
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#22c55e',
      downColor: '#ef4444',
      borderUpColor: '#22c55e',
      borderDownColor: '#ef4444',
      wickUpColor: '#22c55e',
      wickDownColor: '#ef4444',
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    // Responsive resize
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        chart.applyOptions({ width: entry.contentRect.width });
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, [dark, height]);

  // Update data when it changes or after chart (re)creation
  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current || !chartRef.current) return;

    const { candles, volumes } = prepareData(data);
    candleSeriesRef.current.setData(candles);
    volumeSeriesRef.current.setData(volumes);
    chartRef.current.timeScale().fitContent();
  }, [data, dark, height]);

  const handleRangeChange = useCallback(
    (range: TimeRange) => {
      onRangeChange(range);
    },
    [onRangeChange],
  );

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex gap-1">
        {TIME_RANGES.map((range) => (
          <Button
            key={range}
            variant={selectedRange === range ? 'default' : 'outline'}
            size="xs"
            onClick={() => handleRangeChange(range)}
          >
            {range}
          </Button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="w-full rounded-lg overflow-hidden"
        style={{ height }}
      />
    </div>
  );
}
