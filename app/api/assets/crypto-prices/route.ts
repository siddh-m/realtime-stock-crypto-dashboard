import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getCoinPrice, TICKER_TO_COINGECKO_ID } from '@/lib/services/coingecko';
import { prisma } from '@/lib/prisma';
import { checkAlertsForAsset, type TriggeredAlert } from '@/lib/services/alert-checker';
import type { NormalizedQuote } from '@/types/api';

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const symbols = searchParams.get('symbols');

  if (!symbols) {
    return NextResponse.json(
      { error: 'Missing required parameter: symbols' },
      { status: 400 },
    );
  }

  const symbolList = symbols
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  if (symbolList.length === 0) {
    return NextResponse.json({ data: { quotes: {}, triggeredAlerts: [] } });
  }

  // Resolve symbols to CoinGecko IDs
  const symbolToCoinId: Record<string, string> = {};
  const coinIdToSymbol: Record<string, string> = {};

  for (const symbol of symbolList) {
    const coinId = TICKER_TO_COINGECKO_ID[symbol];
    if (coinId) {
      symbolToCoinId[symbol] = coinId;
      coinIdToSymbol[coinId] = symbol;
    }
  }

  const coinIds = Object.values(symbolToCoinId);
  if (coinIds.length === 0) {
    return NextResponse.json({ data: { quotes: {}, triggeredAlerts: [] } });
  }

  try {
    // Single batched CoinGecko request
    const priceResult = await getCoinPrice(coinIds);
    if (!priceResult.success || !priceResult.data) {
      return NextResponse.json(
        { error: priceResult.error ?? 'Failed to fetch crypto prices' },
        { status: 502 },
      );
    }

    const quotes: Record<string, NormalizedQuote> = {};
    const allTriggeredAlerts: TriggeredAlert[] = [];

    for (const [coinId, coinData] of Object.entries(priceResult.data)) {
      const symbol = coinIdToSymbol[coinId];
      if (!symbol || !coinData) continue;

      quotes[symbol] = {
        symbol,
        name: coinId,
        price: coinData.usd,
        change: 0,
        changePercent: coinData.usd_24h_change ?? 0,
        high: 0,
        low: 0,
        volume: coinData.usd_24h_vol ?? 0,
        timestamp: Date.now(),
      };

      // Update asset price in DB and check alerts
      const asset = await prisma.asset.findUnique({
        where: { symbol },
      });

      if (asset) {
        await prisma.asset.update({
          where: { id: asset.id },
          data: { currentPrice: coinData.usd, lastUpdated: new Date() },
        });

        const triggered = await checkAlertsForAsset(asset.id, coinData.usd);
        allTriggeredAlerts.push(...triggered);
      }
    }

    return NextResponse.json({
      data: { quotes, triggeredAlerts: allTriggeredAlerts },
    });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
