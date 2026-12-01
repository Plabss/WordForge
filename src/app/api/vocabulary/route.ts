import { NextResponse } from 'next/server';
import { getAuthStore } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

/**
 * GET /api/vocabulary
 * Serves the Barron's GRE 333 vocabulary list directly from MongoDB's `vocabulary`
 * collection (auto-seeding on first access) with browser caching for mobile speed.
 */
export async function GET() {
  try {
    const store = getAuthStore();
    const { words, source } = await store.getVocabularyWords();
    return NextResponse.json(
      {
        words,
        count: words.length,
        source,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
        },
      }
    );
  } catch (err) {
    console.error('[GET /api/vocabulary]', err);
    return NextResponse.json(
      { error: 'Unable to load vocabulary from database.' },
      { status: 500 }
    );
  }
}
