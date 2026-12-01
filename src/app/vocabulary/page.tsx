import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { VocabularyLibrary } from '@/components/vocabulary/VocabularyLibrary';

export const metadata: Metadata = {
  title: "Barron's GRE 333 Word List",
  description:
    'Browse and search all 333 Barron’s High-Frequency GRE words with definitions, Bengali meanings, synonyms, antonyms, and mnemonics.',
};

export default function VocabularyPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />}>
      <VocabularyLibrary />
    </Suspense>
  );
}
