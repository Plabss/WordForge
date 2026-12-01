import { WordDetailView } from '@/components/vocabulary/WordDetailView';

export default async function WordDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <WordDetailView slug={slug} />;
}
