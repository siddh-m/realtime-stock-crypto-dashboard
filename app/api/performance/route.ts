import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import {
  calcPerformanceData,
  rangeToFromTimestamp,
  type PerformanceRange,
  type PriceMap,
} from '@/lib/services/performance';

const VALID_RANGES = new Set(['1M', '3M', '6M', '1Y', 'ALL']);

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const range = request.nextUrl.searchParams.get('range') ?? '1M';
  if (!VALID_RANGES.has(range)) {
    return NextResponse.json({ error: 'Invalid range' }, { status: 400 });
  }

  try {
    const perfRange = range as PerformanceRange;
    const fromTs = rangeToFromTimestamp(perfRange);
    const toTs = Math.floor(Date.now() / 1000);

    // Get user's default portfolio
    const portfolio = await prisma.portfolio.findFirst({
      where: { userId: session.user.id, isDefault: true },
      select: { id: true },
    });

    if (!portfolio) {
      return NextResponse.json({ data: calcPerformanceData([], {}, new Map(), fromTs, toTs) });
    }

    // Fetch all transactions for this portfolio
    const transactions = await prisma.transaction.findMany({
      where: { portfolioId: portfolio.id },
      select: {
        assetId: true,
        type: true,
        quantity: true,
        timestamp: true,
      },
      orderBy: { timestamp: 'asc' },
    });

    // Unique asset IDs from transactions
    const assetIds = [...new Set(transactions.map((t) => t.assetId))];

    if (assetIds.length === 0) {
      return NextResponse.json({ data: calcPerformanceData([], {}, new Map(), fromTs, toTs) });
    }

    // Fetch price history for all portfolio assets
    const priceHistories = await prisma.priceHistory.findMany({
      where: {
        assetId: { in: assetIds },
        timestamp: {
          gte: new Date(fromTs * 1000),
          lte: new Date(toTs * 1000),
        },
      },
      select: {
        assetId: true,
        close: true,
        timestamp: true,
      },
      orderBy: { timestamp: 'asc' },
    });

    // Build price map: assetId → Map<dayTs, closePrice>
    const DAY_S = 86400;
    const priceMap: PriceMap = {};
    for (const ph of priceHistories) {
      const dayTs = Math.floor(ph.timestamp.getTime() / 1000 / DAY_S) * DAY_S;
      if (!priceMap[ph.assetId]) priceMap[ph.assetId] = new Map();
      priceMap[ph.assetId].set(dayTs, Number(ph.close));
    }

    // Fetch SPY benchmark price history
    const spyAsset = await prisma.asset.findUnique({
      where: { symbol: 'SPY' },
      select: { id: true },
    });

    const benchmarkPrices = new Map<number, number>();
    if (spyAsset) {
      const spyHistory = await prisma.priceHistory.findMany({
        where: {
          assetId: spyAsset.id,
          timestamp: {
            gte: new Date(fromTs * 1000),
            lte: new Date(toTs * 1000),
          },
        },
        select: { close: true, timestamp: true },
        orderBy: { timestamp: 'asc' },
      });

      for (const ph of spyHistory) {
        const dayTs = Math.floor(ph.timestamp.getTime() / 1000 / DAY_S) * DAY_S;
        benchmarkPrices.set(dayTs, Number(ph.close));
      }
    }

    // Convert transactions to the format expected by the service
    const txRecords = transactions.map((t) => ({
      assetId: t.assetId,
      type: t.type as 'BUY' | 'SELL',
      quantity: Number(t.quantity),
      timestamp: Math.floor(t.timestamp.getTime() / 1000),
    }));

    const data = calcPerformanceData(txRecords, priceMap, benchmarkPrices, fromTs, toTs);
    return NextResponse.json({ data });
  } catch {
    return NextResponse.json({ error: 'Failed to calculate performance' }, { status: 500 });
  }
}
