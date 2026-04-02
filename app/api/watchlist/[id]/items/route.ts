import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

/** POST: Add an asset to a specific watchlist */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: watchlistId } = await params;
  const body = await request.json();
  const { symbol, name, assetType } = body as {
    symbol: string;
    name: string;
    assetType: 'STOCK' | 'CRYPTO';
  };

  if (!symbol || !name || !assetType) {
    return NextResponse.json(
      { error: 'Missing required fields: symbol, name, assetType' },
      { status: 400 },
    );
  }

  const watchlist = await prisma.watchlist.findUnique({ where: { id: watchlistId } });
  if (!watchlist || watchlist.userId !== session.user.id) {
    return NextResponse.json({ error: 'Watchlist not found' }, { status: 404 });
  }

  // Upsert asset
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

  // Check for duplicate
  const existing = await prisma.watchlistItem.findUnique({
    where: {
      watchlistId_assetId: {
        watchlistId,
        assetId: asset.id,
      },
    },
  });

  if (existing) {
    return NextResponse.json({ error: 'Asset already in watchlist' }, { status: 409 });
  }

  const item = await prisma.watchlistItem.create({
    data: { watchlistId, assetId: asset.id },
    include: { asset: true },
  });

  return NextResponse.json({ data: item }, { status: 201 });
}

/** DELETE: Remove an asset from a specific watchlist */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: watchlistId } = await params;
  const { searchParams } = new URL(request.url);
  const assetId = searchParams.get('assetId');

  if (!assetId) {
    return NextResponse.json({ error: 'Missing required parameter: assetId' }, { status: 400 });
  }

  const watchlist = await prisma.watchlist.findUnique({ where: { id: watchlistId } });
  if (!watchlist || watchlist.userId !== session.user.id) {
    return NextResponse.json({ error: 'Watchlist not found' }, { status: 404 });
  }

  const item = await prisma.watchlistItem.findUnique({
    where: {
      watchlistId_assetId: {
        watchlistId,
        assetId,
      },
    },
  });

  if (!item) {
    return NextResponse.json({ error: 'Item not found in watchlist' }, { status: 404 });
  }

  await prisma.watchlistItem.delete({ where: { id: item.id } });

  return NextResponse.json({ data: { deleted: true } });
}
