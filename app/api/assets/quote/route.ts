import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getQuote, getCompanyProfile } from '@/lib/services/finnhub';
import { getCoinPrice, resolveTickerToCoinId } from '@/lib/services/coingecko';
import type { NormalizedQuote } from '@/types/api';

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');
  const type = searchParams.get('type');

  if (!symbol) {
    return NextResponse.json({ error: 'Missing required parameter: symbol' }, { status: 400 });
  }

  if (!type || (type !== 'stock' && type !== 'crypto')) {
    return NextResponse.json({ error: 'Invalid type parameter: must be "stock" or "crypto"' }, { status: 400 });
  }

  try {
    if (type === 'stock') {
      const [quoteResult, profileResult] = await Promise.all([
        getQuote(symbol),
        getCompanyProfile(symbol),
      ]);

      if (!quoteResult.success || !quoteResult.data) {
        return NextResponse.json({ error: quoteResult.error ?? 'Failed to fetch stock quote' }, { status: 502 });
      }

      const quote = quoteResult.data;
      const name = profileResult.success && profileResult.data?.name
        ? profileResult.data.name
        : symbol.toUpperCase();

      const normalized: NormalizedQuote = {
        symbol: symbol.toUpperCase(),
        name,
        price: quote.c,
        change: quote.d,
        changePercent: quote.dp,
        high: quote.h,
        low: quote.l,
        volume: 0,
        timestamp: quote.t,
      };

      return NextResponse.json({ data: normalized });
    }

    // Crypto
    const coinIdResult = await resolveTickerToCoinId(symbol);
    if (!coinIdResult.success || !coinIdResult.data) {
      return NextResponse.json({ error: coinIdResult.error ?? 'Failed to resolve coin ID' }, { status: 502 });
    }

    const priceResult = await getCoinPrice(coinIdResult.data);
    if (!priceResult.success || !priceResult.data) {
      return NextResponse.json({ error: priceResult.error ?? 'Failed to fetch crypto price' }, { status: 502 });
    }

    const coinData = priceResult.data[coinIdResult.data];
    if (!coinData) {
      return NextResponse.json({ error: `No price data for ${symbol}` }, { status: 404 });
    }

    const normalized: NormalizedQuote = {
      symbol: symbol.toUpperCase(),
      name: coinIdResult.data,
      price: coinData.usd,
      change: 0,
      changePercent: coinData.usd_24h_change ?? 0,
      high: 0,
      low: 0,
      volume: coinData.usd_24h_vol ?? 0,
      timestamp: Date.now(),
    };

    return NextResponse.json({ data: normalized });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
