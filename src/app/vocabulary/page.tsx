import React, { Suspense } from 'react';
import { VocabularyLibrary } from '@/components/vocabulary/VocabularyLibrary';

export default function VocabularyPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />}>
      <VocabularyLibrary />
    </Suspense>
  );
}
