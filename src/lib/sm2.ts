import type {
  LearningStatus,
  RecallRating,
  ReviewEvent,
  VocabWord,
  WordProgress,
} from '@/types/vocab';
import { generateId } from './utils';

/**
 * SM-2-Inspired Spaced Repetition Engine for WordForge
 *
 * Design principles:
 * 1. Deterministic & pure: accepts explicit `now` Date so every transition is 100% unit-testable.
 * 2. Learning steps: newly introduced or lapsed words go through intraday learning steps
 *    (10 minutes -> 12 hours) before graduating to day-level review intervals.
 * 3. Mastery rule: a word is NEVER marked `mastered` solely because it was viewed.
 *    Mastery requires at least 4 consecutive successful reviews, an interval >= 21 days,
 *    and an ease factor >= 2.0.
 * 4. Adaptive ease factor: bounded to [1.3, 3.0], starts at 2.5.
 * 5. Overdue & lapse prioritization: review queues surface repeatedly forgotten (lapsed)
 *    and most overdue cards first.
 */

export const LEARNING_STEPS_DAYS = [10 / (24 * 60), 0.5] as const; // 10 min, 12 hours
export const MIN_EASE_FACTOR = 1.3;
export const MAX_EASE_FACTOR = 3.0;
export const INITIAL_EASE_FACTOR = 2.5;
export const MASTERY_MIN_INTERVAL_DAYS = 21;
export const MASTERY_MIN_REPETITIONS = 4;

const DAY_MS = 24 * 60 * 60 * 1000;

export function createInitialProgress(wordId: string, now: Date = new Date()): WordProgress {
  return {
    wordId,
    status: 'new',
    repetitions: 0,
    intervalDays: 0,
    easeFactor: INITIAL_EASE_FACTOR,
    learningStep: null,
    lapses: 0,
    totalReviews: 0,
    correctReviews: 0,
    introducedAt: null,
    lastReviewedAt: null,
    nextReviewAt: null,
    bookmarked: false,
    updatedAt: now.toISOString(),
  };
}

/**
 * Introduces a word from Learn mode after the learner completes active-recall self-assessment.
 * Never marks a word mastered on introduction!
 */
export function introduceWord(
  existing: WordProgress | undefined,
  wordId: string,
  selfAssessment: 1 | 2 | 3,
  now: Date = new Date()
): WordProgress {
  const base = existing ?? createInitialProgress(wordId, now);
  // Confidence 1 (needs work) -> review in 10 min; 2 (getting it) -> 12 hours; 3 (confident) -> 1 day
  const intervalDays =
    selfAssessment === 1
      ? LEARNING_STEPS_DAYS[0]
      : selfAssessment === 2
      ? LEARNING_STEPS_DAYS[1]
      : 1;

  const learningStep = selfAssessment === 3 ? null : selfAssessment === 2 ? 1 : 0;
  const status: LearningStatus = selfAssessment === 3 ? 'review' : 'learning';
  const nextReviewAt = new Date(now.getTime() + intervalDays * DAY_MS).toISOString();

  return {
    ...base,
    status: base.status === 'mastered' ? 'mastered' : status,
    repetitions: base.repetitions > 0 ? base.repetitions : selfAssessment === 3 ? 1 : 0,
    intervalDays: Math.max(base.intervalDays, intervalDays),
    learningStep,
    introducedAt: base.introducedAt ?? now.toISOString(),
    lastReviewedAt: now.toISOString(),
    nextReviewAt,
    selfAssessment,
    updatedAt: now.toISOString(),
  };
}

function clampEase(value: number): number {
  return Math.round(Math.min(MAX_EASE_FACTOR, Math.max(MIN_EASE_FACTOR, value)) * 100) / 100;
}

export interface ScheduleOutcome {
  progress: WordProgress;
  event: ReviewEvent;
}

/**
 * Deterministic SM-2 scheduler for Again / Hard / Good / Easy ratings.
 */
export function scheduleReview(
  current: WordProgress,
  rating: RecallRating,
  options: {
    now?: Date;
    responseTimeMs?: number;
    mode?: 'learn' | 'flashcard' | 'practice';
  } = {}
): ScheduleOutcome {
  const now = options.now ?? new Date();
  const responseTimeMs = options.responseTimeMs ?? 0;
  const mode = options.mode ?? 'flashcard';

  const prevInterval = current.intervalDays;
  const prevEase = current.easeFactor;
  const prevStatus = current.status;

  let newEase = prevEase;
  let newInterval = prevInterval;
  let newRepetitions = current.repetitions;
  let newLearningStep = current.learningStep;
  let newLapses = current.lapses;
  let newStatus: LearningStatus = current.status;

  const isLearningPhase =
    current.status === 'new' ||
    current.status === 'learning' ||
    current.learningStep !== null;

  if (rating === 'again') {
    // Failed recall: reset streak, drop ease, bring card back in 10 minutes
    newEase = clampEase(prevEase - 0.2);
    newRepetitions = 0;
    newLearningStep = 0;
    newInterval = LEARNING_STEPS_DAYS[0];
    newLapses = current.lapses + 1;
    newStatus = 'learning';
  } else if (isLearningPhase) {
    if (rating === 'hard') {
      newEase = clampEase(prevEase - 0.15);
      const step = current.learningStep ?? 0;
      newLearningStep = step;
      newInterval = LEARNING_STEPS_DAYS[step] ?? LEARNING_STEPS_DAYS[0];
      newStatus = 'learning';
    } else if (rating === 'good') {
      const nextStep = (current.learningStep ?? -1) + 1;
      if (nextStep < LEARNING_STEPS_DAYS.length) {
        newLearningStep = nextStep;
        newInterval = LEARNING_STEPS_DAYS[nextStep];
        newStatus = 'learning';
      } else {
        // Graduate to review phase
        newLearningStep = null;
        newRepetitions = 1;
        newInterval = 1;
        newStatus = 'review';
      }
    } else {
      // Easy graduates immediately with a 4-day bonus interval
      newEase = clampEase(prevEase + 0.15);
      newLearningStep = null;
      newRepetitions = 1;
      newInterval = 4;
      newStatus = 'review';
    }
  } else {
    // Graduated review / mastered card
    const effectivePrevInterval = Math.max(1, prevInterval);
    if (rating === 'hard') {
      newEase = clampEase(prevEase - 0.15);
      newRepetitions = current.repetitions + 1;
      newInterval = Math.max(1, Math.round(effectivePrevInterval * 1.2 * 10) / 10);
    } else if (rating === 'good') {
      newRepetitions = current.repetitions + 1;
      if (newRepetitions === 1) {
        newInterval = 1;
      } else if (newRepetitions === 2) {
        newInterval = 6;
      } else {
        newInterval = Math.round(effectivePrevInterval * newEase * 10) / 10;
      }
    } else {
      // Easy
      newEase = clampEase(prevEase + 0.15);
      newRepetitions = current.repetitions + 1;
      const baseNext =
        newRepetitions === 1
          ? 4
          : newRepetitions === 2
          ? 8
          : effectivePrevInterval * newEase * 1.3;
      newInterval = Math.round(baseNext * 10) / 10;
    }

    // Cap interval at 365 days for practical GRE preparation
    newInterval = Math.min(365, newInterval);
    newLearningStep = null;

    // Strict mastery qualification: sustained recalls + 21d+ interval + solid ease
    if (
      newRepetitions >= MASTERY_MIN_REPETITIONS &&
      newInterval >= MASTERY_MIN_INTERVAL_DAYS &&
      newEase >= 2.0
    ) {
      newStatus = 'mastered';
    } else {
      newStatus = 'review';
    }
  }

  const nextReviewAt = new Date(now.getTime() + newInterval * DAY_MS).toISOString();

  const updatedProgress: WordProgress = {
    ...current,
    status: newStatus,
    repetitions: newRepetitions,
    intervalDays: newInterval,
    easeFactor: newEase,
    learningStep: newLearningStep,
    lapses: newLapses,
    totalReviews: current.totalReviews + 1,
    correctReviews: current.correctReviews + (rating === 'again' ? 0 : 1),
    introducedAt: current.introducedAt ?? now.toISOString(),
    lastReviewedAt: now.toISOString(),
    nextReviewAt,
    updatedAt: now.toISOString(),
  };

  const event: ReviewEvent = {
    id: generateId('rev'),
    wordId: current.wordId,
    rating,
    reviewedAt: now.toISOString(),
    responseTimeMs,
    previousIntervalDays: prevInterval,
    newIntervalDays: newInterval,
    previousEaseFactor: prevEase,
    newEaseFactor: newEase,
    previousStatus: prevStatus,
    newStatus,
    mode,
  };

  return { progress: updatedProgress, event };
}

/**
 * Preview intervals for all 4 rating buttons on a flashcard.
 */
export function previewIntervals(
  current: WordProgress,
  now: Date = new Date()
): Record<RecallRating, number> {
  return {
    again: scheduleReview(current, 'again', { now }).progress.intervalDays,
    hard: scheduleReview(current, 'hard', { now }).progress.intervalDays,
    good: scheduleReview(current, 'good', { now }).progress.intervalDays,
    easy: scheduleReview(current, 'easy', { now }).progress.intervalDays,
  };
}

export function isWordDue(progress: WordProgress | undefined, now: Date = new Date()): boolean {
  if (!progress || progress.status === 'new' || !progress.nextReviewAt) return false;
  return new Date(progress.nextReviewAt).getTime() <= now.getTime();
}

export function getOverdueDays(progress: WordProgress, now: Date = new Date()): number {
  if (!progress.nextReviewAt) return 0;
  const diffMs = now.getTime() - new Date(progress.nextReviewAt).getTime();
  return Math.max(0, diffMs / DAY_MS);
}

/**
 * Builds the prioritized due review queue:
 * 1. Learning/lapsed cards first (urgent reinforcement)
 * 2. High-lapse difficult words
 * 3. Most overdue words
 */
export function buildDueReviewQueue(
  words: VocabWord[],
  progressMap: Record<string, WordProgress>,
  now: Date = new Date(),
  limit: number = 100
): VocabWord[] {
  const duePairs = words
    .map((word) => ({ word, progress: progressMap[word.id] }))
    .filter((pair): pair is { word: VocabWord; progress: WordProgress } =>
      Boolean(pair.progress && isWordDue(pair.progress, now))
    );

  duePairs.sort((a, b) => {
    // 1. Learning cards first
    const aLearning = a.progress.status === 'learning' ? 1 : 0;
    const bLearning = b.progress.status === 'learning' ? 1 : 0;
    if (aLearning !== bLearning) return bLearning - aLearning;

    // 2. Higher lapses (forgotten more often) prioritized
    if (a.progress.lapses !== b.progress.lapses) {
      return b.progress.lapses - a.progress.lapses;
    }

    // 3. Lower ease factor (harder words)
    if (a.progress.easeFactor !== b.progress.easeFactor) {
      return a.progress.easeFactor - b.progress.easeFactor;
    }

    // 4. Most overdue first
    return getOverdueDays(b.progress, now) - getOverdueDays(a.progress, now);
  });

  return duePairs.slice(0, limit).map((p) => p.word);
}

/**
 * Selects a balanced batch of new words for today's Learn session.
 * Respects daily target and avoids overloading if the user already learned words today.
 */
export function buildNewWordBatch(
  words: VocabWord[],
  progressMap: Record<string, WordProgress>,
  dailyTarget: number,
  alreadyLearnedToday: number
): VocabWord[] {
  const remaining = Math.max(0, dailyTarget - alreadyLearnedToday);
  if (remaining === 0) return [];

  const unseen = words.filter((w) => {
    const p = progressMap[w.id];
    return !p || p.status === 'new';
  });

  // Interleave categories so a single session isn't 15 nearly identical A-words in a row
  const byCategory = new Map<string, VocabWord[]>();
  for (const w of unseen) {
    const list = byCategory.get(w.enhancement.category) ?? [];
    list.push(w);
    byCategory.set(w.enhancement.category, list);
  }

  const batch: VocabWord[] = [];
  const queues = Array.from(byCategory.values());
  let idx = 0;
  while (batch.length < remaining && queues.some((q) => q.length > 0)) {
    const q = queues[idx % queues.length];
    if (q.length > 0) {
      batch.push(q.shift()!);
    }
    idx++;
  }

  return batch;
}
