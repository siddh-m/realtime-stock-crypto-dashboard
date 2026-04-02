"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercent } from "@/lib/utils/format";

const COLORS = [
  "hsl(221, 83%, 53%)", // blue
  "hsl(142, 71%, 45%)", // green
  "hsl(38, 92%, 50%)",  // amber
  "hsl(0, 84%, 60%)",   // red
  "hsl(262, 83%, 58%)", // violet
  "hsl(173, 80%, 40%)", // teal
  "hsl(328, 85%, 57%)", // pink
  "hsl(24, 95%, 53%)",  // orange
  "hsl(199, 89%, 48%)", // sky
  "hsl(47, 96%, 53%)",  // yellow
  "hsl(271, 91%, 65%)", // purple
  "hsl(160, 84%, 39%)", // emerald
];

interface AllocationItem {
  label: string;
  value: number;
  percentage: number;
  color: string;
}

export interface AllocationHolding {
  symbol: string;
  name: string;
  type: "stock" | "crypto";
  quantity: number;
  currentPrice: number;
}

type ViewMode = "asset" | "type";

interface AllocationChartProps {
  holdings: AllocationHolding[];
}

function buildSlices(
  holdings: AllocationHolding[],
  mode: ViewMode
): AllocationItem[] {
  const totalValue = holdings.reduce(
    (sum, h) => sum + h.quantity * h.currentPrice,
    0
  );
  if (totalValue === 0) return [];

  if (mode === "type") {
    const groups: Record<string, number> = {};
    for (const h of holdings) {
      const key = h.type === "stock" ? "Stocks" : "Crypto";
      groups[key] = (groups[key] ?? 0) + h.quantity * h.currentPrice;
    }
    return Object.entries(groups)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], i) => ({
        label,
        value,
        percentage: (value / totalValue) * 100,
        color: COLORS[i % COLORS.length],
      }));
  }

  return holdings
    .map((h) => ({
      label: h.symbol,
      value: h.quantity * h.currentPrice,
      percentage: ((h.quantity * h.currentPrice) / totalValue) * 100,
    }))
    .sort((a, b) => b.value - a.value)
    .map((item, i) => ({
      ...item,
      color: COLORS[i % COLORS.length],
    }));
}

const RADIUS = 70;
const STROKE_WIDTH = 28;
const CENTER = 100;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function AllocationChart({ holdings }: AllocationChartProps) {
  const [mode, setMode] = useState<ViewMode>("asset");
  const [hovered, setHovered] = useState<number | null>(null);

  const slices = useMemo(() => buildSlices(holdings, mode), [holdings, mode]);

  const segments = useMemo(() => {
    const result: Array<
      AllocationItem & {
        index: number;
        dashArray: string;
        dashOffset: number;
      }
    > = [];
    let runningOffset = 0;
    for (let i = 0; i < slices.length; i++) {
      const slice = slices[i];
      const dash = (slice.percentage / 100) * CIRCUMFERENCE;
      const gap = CIRCUMFERENCE - dash;
      result.push({
        ...slice,
        index: i,
        dashArray: `${dash} ${gap}`,
        dashOffset: -runningOffset,
      });
      runningOffset += dash;
    }
    return result;
  }, [slices]);

  if (holdings.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold">
            Portfolio Allocation
          </CardTitle>
          <div className="flex gap-1 rounded-md border p-0.5">
            <Button
              variant={mode === "asset" ? "default" : "ghost"}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => setMode("asset")}
            >
              By Asset
            </Button>
            <Button
              variant={mode === "type" ? "default" : "ghost"}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => setMode("type")}
            >
              By Type
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          {/* Donut chart */}
          <div className="relative shrink-0">
            <svg
              width={CENTER * 2}
              height={CENTER * 2}
              viewBox={`0 0 ${CENTER * 2} ${CENTER * 2}`}
              className="block"
            >
              {segments.map((seg) => (
                <circle
                  key={seg.index}
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={
                    hovered === seg.index
                      ? STROKE_WIDTH + 6
                      : STROKE_WIDTH
                  }
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  transform={`rotate(-90 ${CENTER} ${CENTER})`}
                  className="transition-all duration-200"
                  onMouseEnter={() => setHovered(seg.index)}
                  onMouseLeave={() => setHovered(null)}
                  style={{ cursor: "pointer" }}
                />
              ))}
            </svg>
            {/* Center label */}
            {hovered !== null && segments[hovered] ? (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-sm font-semibold">
                  {segments[hovered].label}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatCurrency(segments[hovered].value)}
                </span>
                <span className="text-xs font-medium">
                  {formatPercent(segments[hovered].percentage).replace("+", "")}
                </span>
              </div>
            ) : (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-sm text-muted-foreground">Total</span>
                <span className="text-lg font-bold">
                  {formatCurrency(
                    slices.reduce((s, sl) => s + sl.value, 0)
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Legend */}
          <div className="grid w-full grid-cols-1 gap-2 min-[480px]:grid-cols-2">
            {slices.map((slice, i) => (
              <div
                key={slice.label}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors",
                  hovered === i && "bg-muted"
                )}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
              >
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {slice.label}
                </span>
                <span className="shrink-0 text-xs font-medium text-muted-foreground">
                  {slice.percentage.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
