import { describe, expect, it } from 'vitest';
import { BARRONS_333_WORDS } from '@/data';
import {
  buildDueReviewQueue,
  buildNewWordBatch,
  createInitialProgress,
  INITIAL_EASE_FACTOR,
  introduceWord,
  isWordDue,
  LEARNING_STEPS_DAYS,
  MIN_EASE_FACTOR,
  scheduleReview,
} from '@/lib/sm2';
import type { WordProgress } from '@/types/vocab';

describe('SM-2 Spaced Repetition Engine', () => {
  const baseNow = new Date('2026-12-01T12:00:00.000Z');

  it('never marks a word mastered solely because it was introduced in Learn mode', () => {
    const p1 = introduceWord(undefined, 'w1', 1, baseNow);
    const p2 = introduceWord(undefined, 'w2', 2, baseNow);
    const p3 = introduceWord(undefined, 'w3', 3, baseNow);

    expect(p1.status).toBe('learning');
    expect(p2.status).toBe('learning');
    expect(p3.status).toBe('review');
    expect(p1.status).not.toBe('mastered');
    expect(p2.status).not.toBe('mastered');
    expect(p3.status).not.toBe('mastered');
    expect(p1.intervalDays).toBeCloseTo(LEARNING_STEPS_DAYS[0], 5);
    expect(p2.intervalDays).toBeCloseTo(LEARNING_STEPS_DAYS[1], 5);
    expect(p3.intervalDays).toBe(1);
  });

  it('brings a failed recall back quickly, increments lapses, and lowers ease factor', () => {
    const graduated: WordProgress = {
      ...createInitialProgress('w1', baseNow),
      status: 'review',
      repetitions: 3,
      intervalDays: 14,
      easeFactor: 2.5,
      learningStep: null,
    };

    const { progress, event } = scheduleReview(graduated, 'again', { now: baseNow });

    expect(progress.status).toBe('learning');
    expect(progress.repetitions).toBe(0);
    expect(progress.lapses).toBe(1);
    expect(progress.intervalDays).toBeCloseTo(LEARNING_STEPS_DAYS[0], 5);
    expect(progress.easeFactor).toBe(2.3);
    expect(event.rating).toBe('again');
    expect(event.newStatus).toBe('learning');
  });

  it('progressively increases intervals on successful recalls and eventually reaches mastered', () => {
    let state = introduceWord(undefined, 'w1', 3, baseNow);
    let currentTime = new Date(baseNow);

    const intervals: number[] = [];
    for (let i = 0; i < 4; i++) {
      currentTime = new Date(currentTime.getTime() + state.intervalDays * 86400000 + 1000);
      const res = scheduleReview(state, 'good', { now: currentTime });
      state = res.progress;
      intervals.push(state.intervalDays);
    }

    // Intervals should strictly increase (e.g., 6 -> 15 -> 37.5 -> 93.8)
    expect(intervals[0]).toBe(6);
    expect(intervals[1]).toBeGreaterThan(intervals[0]);
    expect(intervals[2]).toBeGreaterThan(intervals[1]);
    expect(state.status).toBe('mastered');
    expect(state.easeFactor).toBe(INITIAL_EASE_FACTOR);
  });

  it('clamps ease factor at MIN_EASE_FACTOR even after repeated failures', () => {
    let state = createInitialProgress('w1', baseNow);
    for (let i = 0; i < 15; i++) {
      state = scheduleReview(state, 'again', { now: baseNow }).progress;
    }
    expect(state.easeFactor).toBe(MIN_EASE_FACTOR);
  });

  it('prioritizes learning/lapsed and overdue words first in the due queue', () => {
    const wA = BARRONS_333_WORDS[0];
    const wB = BARRONS_333_WORDS[1];
    const wC = BARRONS_333_WORDS[2];

    const past2Days = new Date(baseNow.getTime() - 2 * 86400000).toISOString();
    const past1Hour = new Date(baseNow.getTime() - 3600000).toISOString();
    const future2Days = new Date(baseNow.getTime() + 2 * 86400000).toISOString();

    const progressMap: Record<string, WordProgress> = {
      [wA.id]: {
        ...createInitialProgress(wA.id, baseNow),
        status: 'review',
        lapses: 0,
        nextReviewAt: past2Days,
      },
      [wB.id]: {
        ...createInitialProgress(wB.id, baseNow),
        status: 'learning',
        lapses: 3,
        nextReviewAt: past1Hour,
      },
      [wC.id]: {
        ...createInitialProgress(wC.id, baseNow),
        status: 'review',
        lapses: 0,
        nextReviewAt: future2Days,
      },
    };

    expect(isWordDue(progressMap[wC.id], baseNow)).toBe(false);
    const queue = buildDueReviewQueue([wA, wB, wC], progressMap, baseNow);
    expect(queue.map((w) => w.id)).toEqual([wB.id, wA.id]);
  });

  it('respects daily new-word target and interleaves categories in Learn batch', () => {
    const batch = buildNewWordBatch(BARRONS_333_WORDS, {}, 15, 5);
    expect(batch).toHaveLength(10);
    const uniqueCategories = new Set(batch.map((w) => w.enhancement.category));
    expect(uniqueCategories.size).toBeGreaterThan(3);
  });
});
