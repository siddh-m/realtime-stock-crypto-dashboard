import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getQuote, getCompanyProfile } from '@/lib/services/finnhub';
import { getCoinMarketData, resolveTickerToCoinId } from '@/lib/services/coingecko';
import type { AssetDetail } from '@/types/api';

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
      const profile = profileResult.success ? profileResult.data : undefined;

      const detail: AssetDetail = {
        symbol: symbol.toUpperCase(),
        name: profile?.name ?? symbol.toUpperCase(),
        type: 'stock',
        price: quote.c,
        change: quote.d,
        changePercent: quote.dp,
        high24h: quote.h,
        low24h: quote.l,
        volume: 0,
        marketCap: profile?.marketCapitalization ? profile.marketCapitalization * 1_000_000 : 0,
        yearHighOrAth: 0,
        yearLowOrAtl: 0,
        logoUrl: profile?.logo,
        exchange: profile?.exchange,
        industry: profile?.finnhubIndustry,
      };

      return NextResponse.json({ data: detail });
    }

    // Crypto
    const coinIdResult = await resolveTickerToCoinId(symbol);
    if (!coinIdResult.success || !coinIdResult.data) {
      return NextResponse.json({ error: coinIdResult.error ?? 'Failed to resolve coin ID' }, { status: 502 });
    }

    const marketResult = await getCoinMarketData(coinIdResult.data);
    if (!marketResult.success || !marketResult.data) {
      return NextResponse.json({ error: marketResult.error ?? 'Failed to fetch crypto market data' }, { status: 502 });
    }

    const md = marketResult.data.market_data;
    const detail: AssetDetail = {
      symbol: symbol.toUpperCase(),
      name: marketResult.data.name,
      type: 'crypto',
      price: md.current_price.usd,
      change: md.price_change_24h,
      changePercent: md.price_change_percentage_24h,
      high24h: md.high_24h.usd,
      low24h: md.low_24h.usd,
      volume: md.total_volume.usd,
      marketCap: md.market_cap.usd,
      yearHighOrAth: md.ath.usd,
      yearLowOrAtl: md.atl.usd,
      logoUrl: marketResult.data.image.large,
    };

    return NextResponse.json({ data: detail });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
