import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

/**
 * GET: Two modes:
 * - ?symbol=X  → check if symbol is in user's default watchlist (legacy)
 * - (no symbol) → return all user watchlists with items
 */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');

  // Legacy: check single-symbol status
  if (symbol) {
    const watchlist = await prisma.watchlist.findFirst({
      where: { userId: session.user.id },
      include: {
        items: {
          include: { asset: true },
          where: { asset: { symbol: symbol.toUpperCase() } },
        },
      },
    });

    return NextResponse.json({
      data: {
        inWatchlist: (watchlist?.items.length ?? 0) > 0,
        watchlistId: watchlist?.id ?? null,
      },
    });
  }

  // Return all watchlists with items + asset data
  const watchlists = await prisma.watchlist.findMany({
    where: { userId: session.user.id },
    include: {
      items: {
        include: { asset: true },
        orderBy: { addedAt: 'desc' },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json({ data: watchlists });
}

/** POST: Toggle an asset in/out of the user's default watchlist */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { symbol, name, assetType } = body as {
    symbol: string;
    name: string;
    assetType: 'STOCK' | 'CRYPTO';
  };

  if (!symbol || !name || !assetType) {
    return NextResponse.json({ error: 'Missing required fields: symbol, name, assetType' }, { status: 400 });
  }

  // Ensure user has a default watchlist
  let watchlist = await prisma.watchlist.findFirst({
    where: { userId: session.user.id },
  });

  if (!watchlist) {
    watchlist = await prisma.watchlist.create({
      data: {
        userId: session.user.id,
        name: 'My Watchlist',
      },
    });
  }

  // Upsert the asset
  const asset = await prisma.asset.upsert({
    where: { symbol: symbol.toUpperCase() },
    update: {},
    create: {
      symbol: symbol.toUpperCase(),
      name,
      type: assetType,
      currentPrice: 0,
    },
  });

  // Check if item already exists
  const existing = await prisma.watchlistItem.findUnique({
    where: {
      watchlistId_assetId: {
        watchlistId: watchlist.id,
        assetId: asset.id,
      },
    },
  });

  if (existing) {
    // Remove from watchlist
    await prisma.watchlistItem.delete({
      where: { id: existing.id },
    });
    return NextResponse.json({ data: { inWatchlist: false } });
  }

  // Add to watchlist
  await prisma.watchlistItem.create({
    data: {
      watchlistId: watchlist.id,
      assetId: asset.id,
    },
  });

  return NextResponse.json({ data: { inWatchlist: true } });
}

/** PUT: Create a new named watchlist */
export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { name } = body as { name: string };

  if (!name || !name.trim()) {
    return NextResponse.json({ error: 'Missing required field: name' }, { status: 400 });
  }

  const watchlist = await prisma.watchlist.create({
    data: {
      userId: session.user.id,
      name: name.trim(),
    },
  });

  return NextResponse.json({ data: watchlist }, { status: 201 });
}
