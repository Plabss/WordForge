import { describe, expect, it } from 'vitest';
import { BARRONS_333_WORDS, validateVocabularyDataset } from '@/data';
import { computeAnalyticsSummary, computeStudyStreak } from '@/lib/analytics';
import { createInitialProgress, scheduleReview } from '@/lib/sm2';
import type { DailyStudyLog } from '@/types/vocab';

describe('Barron’s 333 Dataset Validation', () => {
  it('contains exactly 333 unique, Zod-valid words with Bengali meanings and 2 examples each', () => {
    const report = validateVocabularyDataset(BARRONS_333_WORDS);
    expect(report.totalEntries).toBe(333);
    expect(report.uniqueWords).toBe(333);
    expect(report.duplicates).toEqual([]);
    expect(report.malformedEntries).toEqual([]);
    expect(report.missingBengali).toEqual([]);
    expect(report.missingExamples).toEqual([]);
    expect(report.valid).toBe(true);
  });

  it('keeps original Barron’s definition separate from supplementary enhancements', () => {
    const sample = BARRONS_333_WORDS[0];
    expect(sample.original.sourceLabel).toBe("Barron's GRE High-Frequency 333");
    expect(sample.original.definition.length).toBeGreaterThan(3);
    expect(sample.enhancement.bengaliMeaning.length).toBeGreaterThan(1);
    expect(sample.enhancement.examples).toHaveLength(2);
  });
});

describe('Progress & Analytics Calculations', () => {
  it('computes consecutive study streaks accurately', () => {
    const now = new Date('2026-12-05T15:00:00');
    const logs: DailyStudyLog[] = [
      { date: '2026-12-03', newWordsLearned: 5, reviewsCompleted: 10, quizzesCompleted: 0, correctAnswers: 8, totalAnswers: 10, studyTimeMs: 60000 },
      { date: '2026-12-04', newWordsLearned: 0, reviewsCompleted: 12, quizzesCompleted: 1, correctAnswers: 10, totalAnswers: 12, studyTimeMs: 90000 },
      { date: '2026-12-05', newWordsLearned: 3, reviewsCompleted: 5, quizzesCompleted: 0, correctAnswers: 5, totalAnswers: 5, studyTimeMs: 45000 },
    ];
    expect(computeStudyStreak(logs, now)).toBe(3);
  });

  it('identifies leeches (repeatedly forgotten words) and weakest categories', () => {
    const now = new Date('2026-12-05T12:00:00Z');
    const word = BARRONS_333_WORDS[0];
    let p = createInitialProgress(word.id, now);
    const ev1 = scheduleReview(p, 'again', { now });
    p = ev1.progress;
    const ev2 = scheduleReview(p, 'again', { now });
    p = ev2.progress;

    const summary = computeAnalyticsSummary(
      BARRONS_333_WORDS,
      [p],
      [ev1.event, ev2.event],
      [],
      [],
      now
    );

    expect(summary.leeches).toHaveLength(1);
    expect(summary.leeches[0].word.id).toBe(word.id);
    expect(summary.overallAccuracyPercent).toBe(0);
    expect(summary.weakestCategories[0].category).toBe(word.enhancement.category);
  });
});
