"use client";

import { useEffect, useRef } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { NormalizedQuote } from "@/types/api";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);
}

function formatPercent(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

interface PriceCardProps {
  quote: NormalizedQuote;
}

export function PriceCard({ quote }: PriceCardProps) {
  const prevPriceRef = useRef(quote.price);
  const cardRef = useRef<HTMLDivElement>(null);

  const isPositive = quote.change >= 0;

  useEffect(() => {
    if (prevPriceRef.current !== quote.price && cardRef.current) {
      cardRef.current.classList.remove("animate-price-flash");
      // Force reflow to restart animation
      void cardRef.current.offsetWidth;
      cardRef.current.classList.add("animate-price-flash");
    }
    prevPriceRef.current = quote.price;
  }, [quote.price]);

  return (
    <Card ref={cardRef} size="sm" className="transition-shadow hover:ring-2 hover:ring-primary/20">
      <CardHeader className="pb-0">
        <CardTitle className="flex items-center justify-between">
          <span className="truncate font-semibold">{quote.symbol}</span>
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs font-medium",
              isPositive ? "text-green-500" : "text-red-500"
            )}
          >
            {isPositive ? (
              <TrendingUp className="size-3.5" />
            ) : (
              <TrendingDown className="size-3.5" />
            )}
            {formatPercent(quote.changePercent)}
          </span>
        </CardTitle>
        <p className="truncate text-xs text-muted-foreground">{quote.name}</p>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold tracking-tight">
          {formatCurrency(quote.price)}
        </p>
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>H: {formatCurrency(quote.high)}</span>
          <span>L: {formatCurrency(quote.low)}</span>
        </div>
      </CardContent>
    </Card>
  );
}
