import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, importStudyBundle, db, resetAllProgress } from '@/lib/db';
import { ExportBundleSchema } from '@/lib/schemas';
import { createInitialProgress } from '@/lib/sm2';
import { mergeStudyBundles } from '@/lib/sync-merge';
import type { ExportBundle } from '@/types/vocab';

function makeBundle(overrides: Partial<ExportBundle> = {}): ExportBundle {
  return {
    schemaVersion: 1,
    exportedAt: '2026-12-01T10:00:00.000Z',
    app: 'WordForge',
    settings: { ...DEFAULT_SETTINGS, updatedAt: '2026-12-01T10:00:00.000Z' },
    progress: [],
    reviewEvents: [],
    quizAttempts: [],
    studyLogs: [],
    ...overrides,
  };
}

describe('Guest-to-Account & Cross-Device Sync Merge', () => {
  it('migrates guest data into a brand-new cloud account without loss', () => {
    const guest = makeBundle({
      progress: [
        {
          ...createInitialProgress('b333-001-abate'),
          status: 'learning',
          totalReviews: 2,
          bookmarked: true,
          userNote: 'remember debate dying down',
        },
      ],
      reviewEvents: [
        {
          id: 'rev_1',
          wordId: 'b333-001-abate',
          rating: 'good',
          reviewedAt: '2026-12-01T10:05:00.000Z',
          responseTimeMs: 2500,
          previousIntervalDays: 0,
          newIntervalDays: 1,
          previousEaseFactor: 2.5,
          newEaseFactor: 2.5,
          previousStatus: 'new',
          newStatus: 'review',
          mode: 'flashcard',
        },
      ],
      studyLogs: [
        {
          date: '2026-12-01',
          newWordsLearned: 5,
          reviewsCompleted: 1,
          quizzesCompleted: 0,
          correctAnswers: 1,
          totalAnswers: 1,
          studyTimeMs: 40000,
        },
      ],
    });

    const { merged, stats } = mergeStudyBundles(guest, null);
    expect(stats.hadGuestData).toBe(true);
    expect(stats.progressMerged).toBe(1);
    expect(stats.reviewsMerged).toBe(1);
    expect(merged.progress[0].bookmarked).toBe(true);
    expect(merged.progress[0].userNote).toBe('remember debate dying down');
  });

  it('merges local and cloud bundles without duplicating events or double-counting daily logs', () => {
    const sharedEvent = {
      id: 'rev_shared',
      wordId: 'b333-001-abate',
      rating: 'good' as const,
      reviewedAt: '2026-12-01T10:00:00.000Z',
      responseTimeMs: 2000,
      previousIntervalDays: 0,
      newIntervalDays: 1,
      previousEaseFactor: 2.5,
      newEaseFactor: 2.5,
      previousStatus: 'new' as const,
      newStatus: 'review' as const,
      mode: 'flashcard' as const,
    };

    const cloud = makeBundle({
      progress: [
        {
          ...createInitialProgress('b333-001-abate'),
          status: 'review',
          totalReviews: 3,
          intervalDays: 6,
          bookmarked: false,
          userNote: 'cloud note',
          updatedAt: '2026-12-01T12:00:00.000Z',
        },
      ],
      reviewEvents: [sharedEvent],
      studyLogs: [
        {
          date: '2026-12-01',
          newWordsLearned: 10,
          reviewsCompleted: 8,
          quizzesCompleted: 1,
          correctAnswers: 7,
          totalAnswers: 8,
          studyTimeMs: 120000,
        },
      ],
    });

    const local = makeBundle({
      progress: [
        {
          ...createInitialProgress('b333-001-abate'),
          status: 'learning',
          totalReviews: 1,
          intervalDays: 1,
          bookmarked: true,
          updatedAt: '2026-12-01T11:00:00.000Z',
        },
        {
          ...createInitialProgress('b333-002-aberrant'),
          status: 'learning',
          totalReviews: 1,
          updatedAt: '2026-12-01T13:00:00.000Z',
        },
      ],
      reviewEvents: [
        sharedEvent,
        { ...sharedEvent, id: 'rev_local_only', wordId: 'b333-002-aberrant' },
      ],
      studyLogs: [
        {
          date: '2026-12-01',
          newWordsLearned: 4,
          reviewsCompleted: 12,
          quizzesCompleted: 0,
          correctAnswers: 10,
          totalAnswers: 12,
          studyTimeMs: 90000,
        },
      ],
    });

    const { merged } = mergeStudyBundles(local, cloud);

    // Both words preserved, richer review count wins, bookmark OR-merged, cloud note kept
    expect(merged.progress).toHaveLength(2);
    const abate = merged.progress.find((p) => p.wordId === 'b333-001-abate');
    expect(abate?.totalReviews).toBe(3);
    expect(abate?.intervalDays).toBe(6);
    expect(abate?.bookmarked).toBe(true);
    expect(abate?.userNote).toBe('cloud note');

    // Review events deduplicated by id (2 total, not 3)
    expect(merged.reviewEvents).toHaveLength(2);

    // Same-day study log uses max instead of summing (idempotent)
    expect(merged.studyLogs).toHaveLength(1);
    expect(merged.studyLogs[0].newWordsLearned).toBe(10);
    expect(merged.studyLogs[0].reviewsCompleted).toBe(12);

    // Running merge a second time produces identical counts (idempotent)
    const secondPass = mergeStudyBundles(merged, merged);
    expect(secondPass.merged.reviewEvents).toHaveLength(2);
    expect(secondPass.merged.progress).toHaveLength(2);
  });

  it('restores progress cleanly when MongoDB BSON returns null for optional fields (logout -> login regression)', async () => {
    await resetAllProgress();

    // Simulate a MongoDB BSON document where undefined optional fields were stored as null
    const mongoReturnedBundle = {
      schemaVersion: 1,
      exportedAt: '2026-12-02T02:00:00.000Z',
      app: 'WordForge',
      settings: { ...DEFAULT_SETTINGS, updatedAt: '2026-12-02T02:00:00.000Z' },
      progress: [
        {
          ...createInitialProgress('b333-001-abate'),
          status: 'review',
          repetitions: 2,
          intervalDays: 6,
          totalReviews: 2,
          correctReviews: 2,
          userNote: null,
          selfAssessment: null,
        },
      ],
      reviewEvents: [],
      quizAttempts: [],
      studyLogs: [],
      customWords: null,
    };

    const parsed = ExportBundleSchema.safeParse(mongoReturnedBundle);
    expect(parsed.success).toBe(true);

    const imported = await importStudyBundle(mongoReturnedBundle);
    expect(imported.progressCount).toBe(1);

    const restored = await db.progress.get('b333-001-abate');
    expect(restored?.status).toBe('review');
    expect(restored?.intervalDays).toBe(6);
  });
});
