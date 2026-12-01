import { isWordDue } from '@/lib/sm2';
import { getLocalDateKey } from '@/lib/utils';
import type {
  DailyStudyLog,
  QuizAttempt,
  ReviewEvent,
  VocabWord,
  WordCategory,
  WordProgress,
} from '@/types/vocab';

export interface MasteryCounts {
  total: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  masteredCount: number;
  startedCount: number;
  dueCount: number;
  bookmarkedCount: number;
}

export interface CategoryStat {
  category: WordCategory;
  totalWords: number;
  studiedWords: number;
  masteredWords: number;
  totalReviews: number;
  accuracyPercent: number;
  totalLapses: number;
  weaknessScore: number;
}

export interface LeechWord {
  word: VocabWord;
  progress: WordProgress;
  accuracyPercent: number;
}

export interface DailyChartPoint {
  date: string;
  label: string;
  reviews: number;
  newWords: number;
  accuracy: number;
  studyMinutes: number;
}

export interface AnalyticsSummary {
  counts: MasteryCounts;
  streakDays: number;
  overallAccuracyPercent: number;
  weeklyAccuracyPercent: number;
  totalReviews: number;
  totalStudyTimeMs: number;
  todayNewWords: number;
  todayReviews: number;
  todayStudyTimeMs: number;
  weakestCategories: CategoryStat[];
  allCategories: CategoryStat[];
  leeches: LeechWord[];
  last14Days: DailyChartPoint[];
  recentQuizzes: QuizAttempt[];
}

export function computeMasteryCounts(
  words: VocabWord[],
  progressMap: Record<string, WordProgress>,
  now: Date = new Date()
): MasteryCounts {
  let newCount = 0;
  let learningCount = 0;
  let reviewCount = 0;
  let masteredCount = 0;
  let dueCount = 0;
  let bookmarkedCount = 0;

  for (const w of words) {
    const p = progressMap[w.id];
    if (!p || p.status === 'new') {
      newCount++;
    } else if (p.status === 'learning') {
      learningCount++;
    } else if (p.status === 'review') {
      reviewCount++;
    } else if (p.status === 'mastered') {
      masteredCount++;
    }

    if (p && isWordDue(p, now)) {
      dueCount++;
    }
    if (p?.bookmarked) {
      bookmarkedCount++;
    }
  }

  return {
    total: words.length,
    newCount,
    learningCount,
    reviewCount,
    masteredCount,
    startedCount: learningCount + reviewCount + masteredCount,
    dueCount,
    bookmarkedCount,
  };
}

export function computeStudyStreak(
  studyLogs: DailyStudyLog[],
  now: Date = new Date()
): number {
  const activeDates = new Set(
    studyLogs
      .filter((l) => l.newWordsLearned > 0 || l.reviewsCompleted > 0 || l.quizzesCompleted > 0)
      .map((l) => l.date)
  );

  if (activeDates.size === 0) return 0;

  let streak = 0;
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);

  // Allow streak to continue if user hasn't studied *yet* today, starting from yesterday
  const todayKey = getLocalDateKey(cursor);
  if (!activeDates.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (activeDates.has(getLocalDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

export function computeCategoryStats(
  words: VocabWord[],
  progressMap: Record<string, WordProgress>
): CategoryStat[] {
  const map = new Map<
    WordCategory,
    {
      totalWords: number;
      studiedWords: number;
      masteredWords: number;
      totalReviews: number;
      correctReviews: number;
      totalLapses: number;
    }
  >();

  for (const w of words) {
    const cat = w.enhancement.category;
    const entry = map.get(cat) ?? {
      totalWords: 0,
      studiedWords: 0,
      masteredWords: 0,
      totalReviews: 0,
      correctReviews: 0,
      totalLapses: 0,
    };
    entry.totalWords++;
    const p = progressMap[w.id];
    if (p && p.status !== 'new') {
      entry.studiedWords++;
      if (p.status === 'mastered') entry.masteredWords++;
      entry.totalReviews += p.totalReviews;
      entry.correctReviews += p.correctReviews;
      entry.totalLapses += p.lapses;
    }
    map.set(cat, entry);
  }

  const stats: CategoryStat[] = [];
  for (const [category, data] of map.entries()) {
    const accuracyPercent =
      data.totalReviews > 0
        ? Math.round((data.correctReviews / data.totalReviews) * 100)
        : 0;
    // Higher weakness score = needs more attention
    const weaknessScore =
      data.totalReviews > 0
        ? (100 - accuracyPercent) + data.totalLapses * 8
        : 0;

    stats.push({
      category,
      totalWords: data.totalWords,
      studiedWords: data.studiedWords,
      masteredWords: data.masteredWords,
      totalReviews: data.totalReviews,
      accuracyPercent,
      totalLapses: data.totalLapses,
      weaknessScore,
    });
  }

  return stats.sort((a, b) => b.weaknessScore - a.weaknessScore);
}

export function computeAnalyticsSummary(
  words: VocabWord[],
  progressList: WordProgress[],
  reviewEvents: ReviewEvent[],
  quizAttempts: QuizAttempt[],
  studyLogs: DailyStudyLog[],
  now: Date = new Date()
): AnalyticsSummary {
  const progressMap: Record<string, WordProgress> = {};
  for (const p of progressList) {
    progressMap[p.wordId] = p;
  }

  const counts = computeMasteryCounts(words, progressMap, now);
  const streakDays = computeStudyStreak(studyLogs, now);

  const totalReviews = reviewEvents.length;
  const correctEvents = reviewEvents.filter((e) => e.rating !== 'again').length;
  const overallAccuracyPercent =
    totalReviews > 0 ? Math.round((correctEvents / totalReviews) * 100) : 0;

  const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const weeklyEvents = reviewEvents.filter(
    (e) => new Date(e.reviewedAt).getTime() >= sevenDaysAgoMs
  );
  const weeklyCorrect = weeklyEvents.filter((e) => e.rating !== 'again').length;
  const weeklyAccuracyPercent =
    weeklyEvents.length > 0 ? Math.round((weeklyCorrect / weeklyEvents.length) * 100) : 0;

  const totalStudyTimeMs = studyLogs.reduce((sum, l) => sum + l.studyTimeMs, 0);

  const todayKey = getLocalDateKey(now);
  const todayLog = studyLogs.find((l) => l.date === todayKey);

  const allCategories = computeCategoryStats(words, progressMap);
  const weakestCategories = allCategories
    .filter((c) => c.totalReviews > 0)
    .slice(0, 4);

  const wordById = new Map(words.map((w) => [w.id, w]));
  const leeches: LeechWord[] = progressList
    .filter((p) => p.lapses >= 1 && wordById.has(p.wordId))
    .map((p) => ({
      word: wordById.get(p.wordId)!,
      progress: p,
      accuracyPercent:
        p.totalReviews > 0 ? Math.round((p.correctReviews / p.totalReviews) * 100) : 0,
    }))
    .sort((a, b) => b.progress.lapses - a.progress.lapses || a.accuracyPercent - b.accuracyPercent)
    .slice(0, 12);

  // Build 14-day series
  const logByDate = new Map(studyLogs.map((l) => [l.date, l]));
  const last14Days: DailyChartPoint[] = [];
  for (let offset = 13; offset >= 0; offset--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const key = getLocalDateKey(d);
    const log = logByDate.get(key);
    const accuracy =
      log && log.totalAnswers > 0
        ? Math.round((log.correctAnswers / log.totalAnswers) * 100)
        : 0;
    last14Days.push({
      date: key,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      reviews: log?.reviewsCompleted ?? 0,
      newWords: log?.newWordsLearned ?? 0,
      accuracy,
      studyMinutes: Math.round(((log?.studyTimeMs ?? 0) / 60000) * 10) / 10,
    });
  }

  const recentQuizzes = [...quizAttempts]
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
    .slice(0, 10);

  return {
    counts,
    streakDays,
    overallAccuracyPercent,
    weeklyAccuracyPercent,
    totalReviews,
    totalStudyTimeMs,
    todayNewWords: todayLog?.newWordsLearned ?? 0,
    todayReviews: todayLog?.reviewsCompleted ?? 0,
    todayStudyTimeMs: todayLog?.studyTimeMs ?? 0,
    weakestCategories,
    allCategories,
    leeches,
    last14Days,
    recentQuizzes,
  };
}
