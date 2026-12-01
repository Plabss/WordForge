import { beforeEach, describe, expect, it } from 'vitest';
import { BARRONS_333_WORDS } from '@/data';
import {
  db,
  ensureDefaultSettings,
  exportAllData,
  importStudyBundle,
  recordLearnIntroduction,
  recordReviewRating,
  resetAllProgress,
  saveQuizAttempt,
  toggleBookmark,
} from '@/lib/db';

describe('IndexedDB Learning, Review & Export/Import Integration Flow', () => {
  beforeEach(async () => {
    await resetAllProgress();
    await db.settings.clear();
    await ensureDefaultSettings();
  });

  it('persists learn -> review -> bookmark -> quiz -> export -> reset -> re-import faithfully', async () => {
    const word = BARRONS_333_WORDS[0];
    const now = new Date('2026-12-02T10:00:00.000Z');

    // 1. Introduce word in Learn mode
    const learned = await recordLearnIntroduction(word.id, 3, 12000, now);
    expect(learned.status).toBe('review');

    // 2. Bookmark word
    const bookmarked = await toggleBookmark(word.id, now);
    expect(bookmarked).toBe(true);

    // 3. Complete a flashcard review
    const { progress: reviewed, event } = await recordReviewRating(word.id, 'good', {
      responseTimeMs: 3200,
      mode: 'flashcard',
      now: new Date(now.getTime() + 86400000),
    });
    expect(reviewed.totalReviews).toBe(1);
    expect(reviewed.intervalDays).toBe(6);
    expect(event.rating).toBe('good');

    // 4. Save a practice quiz attempt
    await saveQuizAttempt(
      {
        id: 'quiz_test_1',
        mode: 'mixed-gre',
        startedAt: now.toISOString(),
        completedAt: now.toISOString(),
        totalQuestions: 5,
        correctCount: 4,
        accuracyPercent: 80,
        durationMs: 25000,
        results: [],
      },
      now
    );

    // 5. Export full JSON bundle
    const bundle = await exportAllData();
    expect(bundle.schemaVersion).toBe(1);
    expect(bundle.progress).toHaveLength(1);
    expect(bundle.reviewEvents).toHaveLength(1);
    expect(bundle.quizAttempts).toHaveLength(1);

    // 6. Reset all progress
    await resetAllProgress();
    expect(await db.progress.count()).toBe(0);
    expect(await db.reviewEvents.count()).toBe(0);

    // 7. Re-import bundle and verify complete restoration
    const restored = await importStudyBundle(bundle);
    expect(restored.progressCount).toBe(1);
    expect(restored.reviewCount).toBe(1);
    expect(restored.quizCount).toBe(1);

    const restoredWord = await db.progress.get(word.id);
    expect(restoredWord?.bookmarked).toBe(true);
    expect(restoredWord?.intervalDays).toBe(6);
  });
});
