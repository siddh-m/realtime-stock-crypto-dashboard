'use client';

import { Card, CardContent } from '@/components/ui/card';
import type { AssetDetail } from '@/types/api';

function formatCurrency(n: number): string {
  if (n === 0) return '-';
  if (Math.abs(n) >= 1_000_000_000) {
    return `$${(n / 1_000_000_000).toFixed(2)}B`;
  }
  if (Math.abs(n) >= 1_000_000) {
    return `$${(n / 1_000_000).toFixed(2)}M`;
  }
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

function formatVolume(n: number): string {
  if (n === 0) return '-';
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(2)}K`;
  return n.toLocaleString();
}

interface StatCardProps {
  label: string;
  value: string;
}

function StatCard({ label, value }: StatCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-lg font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

interface AssetStatsProps {
  detail: AssetDetail;
}

export function AssetStats({ detail }: AssetStatsProps) {
  const isCrypto = detail.type === 'crypto';

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <StatCard label="Market Cap" value={formatCurrency(detail.marketCap)} />
      <StatCard label="24h Volume" value={formatVolume(detail.volume)} />
      <StatCard
        label="24h High / Low"
        value={
          detail.high24h || detail.low24h
            ? `${formatCurrency(detail.high24h)} / ${formatCurrency(detail.low24h)}`
            : '-'
        }
      />
      <StatCard
        label={isCrypto ? 'All-Time High' : '52-Week High'}
        value={formatCurrency(detail.yearHighOrAth)}
      />
      <StatCard
        label={isCrypto ? 'All-Time Low' : '52-Week Low'}
        value={formatCurrency(detail.yearLowOrAtl)}
      />
      {detail.exchange && <StatCard label="Exchange" value={detail.exchange} />}
      {detail.industry && <StatCard label="Industry" value={detail.industry} />}
      {!detail.exchange && !detail.industry && (
        <StatCard label="Type" value={isCrypto ? 'Cryptocurrency' : 'Stock'} />
      )}
    </div>
  );
}
