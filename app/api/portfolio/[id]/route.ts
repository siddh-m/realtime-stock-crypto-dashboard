import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    // Verify the portfolio asset belongs to the user's portfolio
    const portfolioAsset = await prisma.portfolioAsset.findUnique({
      where: { id },
      include: {
        portfolio: true,
      },
    });

    if (!portfolioAsset) {
      return NextResponse.json({ error: 'Holding not found' }, { status: 404 });
    }

    if (portfolioAsset.portfolio.userId !== session.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    await prisma.portfolioAsset.delete({
      where: { id },
    });

    return NextResponse.json({ data: { success: true } });
  } catch {
    return NextResponse.json({ error: 'Failed to remove holding' }, { status: 500 });
  }
}
