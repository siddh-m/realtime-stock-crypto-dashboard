import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { DashboardContent } from "@/components/dashboard/dashboard-content";

export default async function DashboardPage() {
  const session = await auth();

  const portfolio = await prisma.portfolio.findFirst({
    where: {
      userId: session!.user.id,
      isDefault: true,
    },
    include: {
      portfolioAssets: {
        include: {
          asset: true,
        },
      },
    },
  });

  const holdings =
    portfolio?.portfolioAssets.map((pa) => ({
      symbol: pa.asset.symbol,
      name: pa.asset.name,
      type: pa.asset.type.toLowerCase() as "stock" | "crypto",
      quantity: Number(pa.quantity),
      avgBuyPrice: Number(pa.avgBuyPrice),
      currentPrice: Number(pa.asset.currentPrice),
    })) ?? [];

  return <DashboardContent holdings={holdings} />;
}
