import { AssetDetailContent } from '@/components/asset/asset-detail-content';

export default async function AssetDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ symbol: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { symbol } = await params;
  const sp = await searchParams;
  const type = (sp.type === 'crypto' ? 'crypto' : 'stock') as 'stock' | 'crypto';

  return <AssetDetailContent symbol={symbol.toUpperCase()} type={type} />;
}
