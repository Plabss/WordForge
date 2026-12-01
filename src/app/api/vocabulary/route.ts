import { NextResponse } from 'next/server';
import { getAuthStore } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

/**
 * GET /api/vocabulary
 * Serves the Barron's GRE 333 vocabulary list directly from MongoDB's `vocabulary`
 * collection when MONGODB_URI is configured (auto-seeding all 333 words on first access).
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
          'Cache-Control': 'no-store',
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
