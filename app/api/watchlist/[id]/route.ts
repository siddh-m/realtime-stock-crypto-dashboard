import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

/** PATCH: Rename a watchlist */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { name } = body as { name: string };

  if (!name || !name.trim()) {
    return NextResponse.json({ error: 'Missing required field: name' }, { status: 400 });
  }

  const watchlist = await prisma.watchlist.findUnique({ where: { id } });

  if (!watchlist || watchlist.userId !== session.user.id) {
    return NextResponse.json({ error: 'Watchlist not found' }, { status: 404 });
  }

  const updated = await prisma.watchlist.update({
    where: { id },
    data: { name: name.trim() },
  });

  return NextResponse.json({ data: updated });
}

/** DELETE: Delete a watchlist */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  const watchlist = await prisma.watchlist.findUnique({ where: { id } });

  if (!watchlist || watchlist.userId !== session.user.id) {
    return NextResponse.json({ error: 'Watchlist not found' }, { status: 404 });
  }

  await prisma.watchlist.delete({ where: { id } });

  return NextResponse.json({ data: { deleted: true } });
}
