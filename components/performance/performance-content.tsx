'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import {
  createChart,
  LineSeries,
  ColorType,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { formatPercent } from '@/lib/utils/format';
import { usePerformance } from '@/hooks/use-performance';
import type { PerformanceRange } from '@/lib/services/performance';

const TIME_RANGES: PerformanceRange[] = ['1M', '3M', '6M', '1Y', 'ALL'];

const lightTheme = {
  layout: {
    background: { type: ColorType.Solid as const, color: '#ffffff' },
    textColor: '#333333',
  },
  grid: {
    vertLines: { color: '#f0f0f0' },
    horzLines: { color: '#f0f0f0' },
  },
  rightPriceScale: { borderColor: '#e0e0e0' },
  timeScale: { borderColor: '#e0e0e0' },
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
  rightPriceScale: { borderColor: '#333333' },
  timeScale: { borderColor: '#333333' },
  crosshair: {
    vertLine: { color: '#666666', labelBackgroundColor: '#1a1a1a' },
    horzLine: { color: '#666666', labelBackgroundColor: '#1a1a1a' },
  },
};

function formatDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function PerformanceContent() {
  const [range, setRange] = useState<PerformanceRange>('1M');
  const { data, isLoading, error } = usePerformance(range);

  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const portfolioSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const benchmarkSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';

  const height = 400;

  // Create chart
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
        timeVisible: false,
        secondsVisible: false,
      },
    });

    const portfolioSeries = chart.addSeries(LineSeries, {
      color: '#22c55e',
      lineWidth: 2,
      title: 'Portfolio',
    });

    const benchmarkSeries = chart.addSeries(LineSeries, {
      color: '#6366f1',
      lineWidth: 2,
      lineStyle: 2, // dashed
      title: 'S&P 500',
    });

    chartRef.current = chart;
    portfolioSeriesRef.current = portfolioSeries;
    benchmarkSeriesRef.current = benchmarkSeries;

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
      portfolioSeriesRef.current = null;
      benchmarkSeriesRef.current = null;
    };
  }, [dark]);

  // Update data
  useEffect(() => {
    if (!portfolioSeriesRef.current || !benchmarkSeriesRef.current || !chartRef.current) return;
    if (!data) return;

    const portfolioData = data.portfolio.map((p) => ({
      time: p.time as UTCTimestamp,
      value: p.value,
    }));

    const benchmarkData = data.benchmark.map((p) => ({
      time: p.time as UTCTimestamp,
      value: p.value,
    }));

    portfolioSeriesRef.current.setData(portfolioData);
    benchmarkSeriesRef.current.setData(benchmarkData);
    chartRef.current.timeScale().fitContent();
  }, [data, dark]);

  const handleRangeChange = useCallback((r: PerformanceRange) => {
    setRange(r);
  }, []);

  const metrics = data?.metrics;
  const hasData = data && data.portfolio.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Performance</h1>
        <p className="text-muted-foreground">
          Portfolio performance over time vs S&P 500 benchmark
        </p>
      </div>

      {/* Chart Card */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Portfolio Value</CardTitle>
            <div className="flex gap-1">
              {TIME_RANGES.map((r) => (
                <Button
                  key={r}
                  variant={range === r ? 'default' : 'outline'}
                  size="xs"
                  onClick={() => handleRangeChange(r)}
                >
                  {r}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="w-full" style={{ height }} />
          ) : error ? (
            <div
              className="flex items-center justify-center text-muted-foreground"
              style={{ height }}
            >
              Failed to load performance data
            </div>
          ) : !hasData ? (
            <div
              className="flex items-center justify-center text-muted-foreground"
              style={{ height }}
            >
              No portfolio data available. Add assets and transactions to see performance.
            </div>
          ) : (
            <>
              <div className="flex gap-4 mb-3 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-4 h-0.5 bg-green-500 rounded" />
                  Portfolio
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-4 h-0.5 bg-indigo-500 rounded border-dashed" />
                  S&P 500
                </span>
              </div>
              <div
                ref={containerRef}
                className="w-full rounded-lg overflow-hidden"
                style={{ height }}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Metrics Cards */}
      {isLoading ? (
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-8 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : metrics && hasData ? (
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Total Return"
            value={formatPercent(metrics.totalReturnPercent)}
            positive={metrics.totalReturnPercent >= 0}
          />
          <MetricCard
            label="Annualized Return"
            value={formatPercent(metrics.annualizedReturnPercent)}
            positive={metrics.annualizedReturnPercent >= 0}
          />
          <MetricCard
            label="Best Day"
            value={formatPercent(metrics.bestDay.changePercent)}
            subtitle={metrics.bestDay.date > 0 ? formatDate(metrics.bestDay.date) : undefined}
            positive
          />
          <MetricCard
            label="Worst Day"
            value={formatPercent(metrics.worstDay.changePercent)}
            subtitle={metrics.worstDay.date > 0 ? formatDate(metrics.worstDay.date) : undefined}
            positive={false}
          />
        </div>
      ) : null}
    </div>
  );
}

function MetricCard({
  label,
  value,
  subtitle,
  positive,
}: {
  label: string;
  value: string;
  subtitle?: string;
  positive: boolean;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p
          className={cn(
            'text-2xl font-bold',
            positive ? 'text-green-500' : 'text-red-500',
          )}
        >
          {value}
        </p>
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}
