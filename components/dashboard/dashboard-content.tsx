"use client";

import Link from "next/link";
import { Briefcase, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { PnlSummary } from "@/components/dashboard/pnl-summary";
import { PriceCardGrid } from "@/components/dashboard/price-card-grid";
import { AllocationChart } from "@/components/charts/allocation-chart";

export interface Holding {
  symbol: string;
  name: string;
  type: "stock" | "crypto";
  quantity: number;
  avgBuyPrice: number;
  currentPrice: number;
}

interface DashboardContentProps {
  holdings: Holding[];
}

export function DashboardContent({ holdings }: DashboardContentProps) {
  if (holdings.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-20">
        <div className="rounded-full bg-muted p-4">
          <Briefcase className="size-10 text-muted-foreground" />
        </div>
        <div className="text-center">
          <h2 className="text-xl font-semibold">No assets yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Add stocks or crypto to your portfolio to start tracking.
          </p>
        </div>
        <Button render={<Link href="/portfolio" />}>
          <Plus className="mr-2 size-4" />
          Add Assets
        </Button>
      </div>
    );
  }

  const assets = holdings.map((h) => ({ symbol: h.symbol, type: h.type }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-sm text-muted-foreground">
          Your portfolio overview and market data.
        </p>
      </div>

      <SummaryCards holdings={holdings} />

      <div>
        <h3 className="mb-4 text-lg font-semibold">P&L Summary</h3>
        <PnlSummary holdings={holdings} />
      </div>

      <AllocationChart holdings={holdings} />

      <div>
        <h3 className="mb-4 text-lg font-semibold">Live Prices</h3>
        <PriceCardGrid assets={assets} />
      </div>
    </div>
  );
}
