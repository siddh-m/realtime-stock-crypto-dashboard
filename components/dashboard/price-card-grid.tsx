"use client";

import { PriceCard } from "@/components/dashboard/price-card";
import { PriceCardSkeleton } from "@/components/dashboard/price-card-skeleton";
import { useAssetQuote } from "@/hooks/use-asset-quote";
import type { NormalizedQuote } from "@/types/api";

interface AssetRef {
  symbol: string;
  type: "stock" | "crypto";
}

function LivePriceCard({ symbol, type }: AssetRef) {
  const { data, isLoading } = useAssetQuote(symbol, type);

  if (isLoading || !data) {
    return <PriceCardSkeleton />;
  }

  return <PriceCard quote={data} />;
}

interface PriceCardGridProps {
  assets: AssetRef[];
  initialData?: Record<string, NormalizedQuote>;
}

export function PriceCardGrid({ assets, initialData }: PriceCardGridProps) {
  if (assets.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {assets.map((asset) => {
        const initial = initialData?.[asset.symbol];
        if (initial) {
          return <HydratedPriceCard key={asset.symbol} asset={asset} initial={initial} />;
        }
        return <LivePriceCard key={asset.symbol} {...asset} />;
      })}
    </div>
  );
}

function HydratedPriceCard({
  asset,
  initial,
}: {
  asset: AssetRef;
  initial: NormalizedQuote;
}) {
  const { data } = useAssetQuote(asset.symbol, asset.type);
  return <PriceCard quote={data ?? initial} />;
}
