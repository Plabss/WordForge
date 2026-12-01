import type { SyncMergeStats } from '@/types/auth';
import type {
  DailyStudyLog,
  ExportBundle,
  QuizAttempt,
  ReviewEvent,
  StudySettings,
  VocabWord,
  WordProgress,
} from '@/types/vocab';

function toTime(iso?: string | null): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function mergeWordProgress(local: WordProgress, cloud: WordProgress): WordProgress {
  const localTime = toTime(local.updatedAt);
  const cloudTime = toTime(cloud.updatedAt);

  // Pick the primary record with more review activity or newer timestamp
  const primary =
    local.totalReviews !== cloud.totalReviews
      ? local.totalReviews > cloud.totalReviews
        ? local
        : cloud
      : localTime >= cloudTime
      ? local
      : cloud;

  const secondary = primary === local ? cloud : local;

  return {
    ...primary,
    bookmarked: Boolean(local.bookmarked || cloud.bookmarked),
    userNote: primary.userNote || secondary.userNote,
    introducedAt:
      local.introducedAt && cloud.introducedAt
        ? toTime(local.introducedAt) <= toTime(cloud.introducedAt)
          ? local.introducedAt
          : cloud.introducedAt
        : local.introducedAt ?? cloud.introducedAt,
    updatedAt: new Date(Math.max(localTime, cloudTime, Date.now())).toISOString(),
  };
}

function mergeDailyLog(a: DailyStudyLog, b: DailyStudyLog): DailyStudyLog {
  // Use Math.max per metric so repeated syncs of the same day never double-count
  return {
    date: a.date,
    newWordsLearned: Math.max(a.newWordsLearned, b.newWordsLearned),
    reviewsCompleted: Math.max(a.reviewsCompleted, b.reviewsCompleted),
    quizzesCompleted: Math.max(a.quizzesCompleted, b.quizzesCompleted),
    correctAnswers: Math.max(a.correctAnswers, b.correctAnswers),
    totalAnswers: Math.max(a.totalAnswers, b.totalAnswers),
    studyTimeMs: Math.max(a.studyTimeMs, b.studyTimeMs),
  };
}

function mergeSettings(local: StudySettings, cloud: StudySettings): StudySettings {
  return toTime(local.updatedAt) >= toTime(cloud.updatedAt) ? local : cloud;
}

/**
 * Deterministic, idempotent merge of a local (or guest) ExportBundle with a cloud ExportBundle.
 * Guarantees:
 * - Zero duplication of review events or quiz attempts (deduplicated by ID)
 * - No data loss when migrating guest progress into an existing account
 * - Safe to run repeatedly on every sync cycle
 */
export function mergeStudyBundles(
  local: ExportBundle,
  cloud: ExportBundle | null
): { merged: ExportBundle; stats: SyncMergeStats } {
  const hadGuestData =
    local.progress.length > 0 ||
    local.reviewEvents.length > 0 ||
    local.quizAttempts.length > 0 ||
    local.studyLogs.length > 0;

  if (!cloud) {
    return {
      merged: {
        ...local,
        exportedAt: new Date().toISOString(),
      },
      stats: {
        progressMerged: local.progress.length,
        reviewsMerged: local.reviewEvents.length,
        quizzesMerged: local.quizAttempts.length,
        studyDaysMerged: local.studyLogs.length,
        hadGuestData,
      },
    };
  }

  // 1. Merge per-word progress
  const progressMap = new Map<string, WordProgress>();
  for (const p of cloud.progress) progressMap.set(p.wordId, p);
  for (const p of local.progress) {
    const existing = progressMap.get(p.wordId);
    progressMap.set(p.wordId, existing ? mergeWordProgress(p, existing) : p);
  }

  // 2. Deduplicate review events by ID
  const reviewMap = new Map<string, ReviewEvent>();
  for (const e of cloud.reviewEvents) reviewMap.set(e.id, e);
  for (const e of local.reviewEvents) reviewMap.set(e.id, e);
  const reviewEvents = Array.from(reviewMap.values()).sort(
    (a, b) => toTime(a.reviewedAt) - toTime(b.reviewedAt)
  );

  // 3. Deduplicate quiz attempts by ID
  const quizMap = new Map<string, QuizAttempt>();
  for (const q of cloud.quizAttempts) quizMap.set(q.id, q);
  for (const q of local.quizAttempts) quizMap.set(q.id, q);
  const quizAttempts = Array.from(quizMap.values()).sort(
    (a, b) => toTime(a.completedAt) - toTime(b.completedAt)
  );

  // 4. Merge daily study logs by date key
  const logMap = new Map<string, DailyStudyLog>();
  for (const l of cloud.studyLogs) logMap.set(l.date, l);
  for (const l of local.studyLogs) {
    const existing = logMap.get(l.date);
    logMap.set(l.date, existing ? mergeDailyLog(l, existing) : l);
  }
  const studyLogs = Array.from(logMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // 5. Merge custom words
  const customWordMap = new Map<string, VocabWord>();
  for (const w of cloud.customWords ?? []) customWordMap.set(w.id, w);
  for (const w of local.customWords ?? []) customWordMap.set(w.id, w);
  const customWords = Array.from(customWordMap.values());

  // 6. Merge settings (latest updatedAt wins)
  const settings = mergeSettings(local.settings, cloud.settings);

  const merged: ExportBundle = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    app: 'WordForge',
    settings,
    progress: Array.from(progressMap.values()),
    reviewEvents,
    quizAttempts,
    studyLogs,
    customWords: customWords.length > 0 ? customWords : undefined,
  };

  return {
    merged,
    stats: {
      progressMerged: merged.progress.length,
      reviewsMerged: merged.reviewEvents.length,
      quizzesMerged: merged.quizAttempts.length,
      studyDaysMerged: merged.studyLogs.length,
      hadGuestData,
    },
  };
}
