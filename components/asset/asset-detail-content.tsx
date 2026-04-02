'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useAssetDetail } from '@/hooks/use-asset-detail';
import { useAssetHistory, type TimeRange } from '@/hooks/use-asset-history';
import { useWatchlistStatus, useToggleWatchlist } from '@/hooks/use-watchlist-status';
import { CandlestickChart } from '@/components/charts/candlestick-chart';
import { AssetStats } from '@/components/asset/asset-stats';
import { QuickTransactionDialog } from '@/components/asset/quick-transaction-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Star, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AssetDetailContentProps {
  symbol: string;
  type: 'stock' | 'crypto';
}

function formatCurrency(n: number): string {
  if (n === 0) return '$0.00';
  if (Math.abs(n) < 1) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 6,
    }).format(n);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(n);
}

function formatPercent(n: number): string {
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;
}

export function AssetDetailContent({ symbol, type }: AssetDetailContentProps) {
  const [range, setRange] = useState<TimeRange>('1M');
  const [txDialogOpen, setTxDialogOpen] = useState(false);
  const [txType, setTxType] = useState<'BUY' | 'SELL'>('BUY');

  const { data: detail, isLoading: detailLoading } = useAssetDetail(symbol, type);
  const { data: history, isLoading: historyLoading } = useAssetHistory(symbol, type, range);
  const { data: watchlistStatus } = useWatchlistStatus(symbol);
  const toggleWatchlist = useToggleWatchlist();

  const isPositive = (detail?.changePercent ?? 0) >= 0;

  function handleToggleWatchlist() {
    if (!detail) return;
    toggleWatchlist.mutate({
      symbol: detail.symbol,
      name: detail.name,
      assetType: type === 'stock' ? 'STOCK' : 'CRYPTO',
    });
  }

  function openBuy() {
    setTxType('BUY');
    setTxDialogOpen(true);
  }

  function openSell() {
    setTxType('SELL');
    setTxDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Button variant="ghost" size="sm" render={<Link href="/dashboard" />}>
        <ArrowLeft data-icon="inline-start" className="size-4" />
        Back to Dashboard
      </Button>

      {/* Header section */}
      {detailLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-5 w-24" />
        </div>
      ) : detail ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            {detail.logoUrl && (
              <Image
                src={detail.logoUrl}
                alt={detail.name}
                width={48}
                height={48}
                className="rounded-lg"
                unoptimized
              />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">{detail.name}</h1>
                <span className="text-lg text-muted-foreground">{detail.symbol}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-3xl font-bold">{formatCurrency(detail.price)}</span>
                <span
                  className={cn(
                    'flex items-center gap-1 text-lg font-medium',
                    isPositive ? 'text-green-500' : 'text-red-500',
                  )}
                >
                  {isPositive ? (
                    <TrendingUp className="size-5" />
                  ) : (
                    <TrendingDown className="size-5" />
                  )}
                  {formatCurrency(Math.abs(detail.change))} ({formatPercent(detail.changePercent)})
                </span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleToggleWatchlist}
              disabled={toggleWatchlist.isPending}
            >
              <Star
                className={cn(
                  'size-4',
                  watchlistStatus?.inWatchlist && 'fill-yellow-400 text-yellow-400',
                )}
              />
              {watchlistStatus?.inWatchlist ? 'Watching' : 'Watch'}
            </Button>
            <Button size="sm" onClick={openBuy} className="bg-green-600 hover:bg-green-700">
              Buy
            </Button>
            <Button size="sm" variant="outline" onClick={openSell} className="border-red-500 text-red-500 hover:bg-red-50 dark:hover:bg-red-950">
              Sell
            </Button>
          </div>
        </div>
      ) : null}

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Price Chart</CardTitle>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <Skeleton className="h-[400px] w-full" />
          ) : (
            <CandlestickChart
              data={history ?? []}
              selectedRange={range}
              onRangeChange={setRange}
              height={400}
            />
          )}
        </CardContent>
      </Card>

      {/* Stats grid */}
      {detailLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <Skeleton className="mb-2 h-4 w-20" />
                <Skeleton className="h-6 w-28" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : detail ? (
        <AssetStats detail={detail} />
      ) : null}

      {/* Quick transaction dialog */}
      {detail && (
        <QuickTransactionDialog
          open={txDialogOpen}
          onOpenChange={setTxDialogOpen}
          symbol={detail.symbol}
          name={detail.name}
          assetType={type === 'stock' ? 'STOCK' : 'CRYPTO'}
          currentPrice={detail.price}
          defaultType={txType}
        />
      )}
    </div>
  );
}
