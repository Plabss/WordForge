import type { Metadata } from 'next';
import { WORD_BY_SLUG } from '@/data';
import { WordDetailView } from '@/components/vocabulary/WordDetailView';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const word = WORD_BY_SLUG[slug];

  if (!word) {
    return {
      title: 'Word Not Found',
      robots: { index: false },
    };
  }

  const headword =
    word.original.word.charAt(0).toUpperCase() + word.original.word.slice(1);
  const title = `${headword} (${word.original.partOfSpeechRaw}) — GRE Meaning & Bengali`;
  const description = `${headword}: ${word.original.definition}. Bengali meaning: ${word.enhancement.bengaliMeaning}. Examples, synonyms, antonyms, and mnemonic.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/vocabulary/${word.slug}`,
    },
    openGraph: {
      title: `${headword} | WordForge GRE 333`,
      description,
    },
  };
}

export default async function WordDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <WordDetailView slug={slug} />;
}
