import Dexie, { type Table } from 'dexie';
import { ExportBundleSchema, RawVocabImportSchema } from '@/lib/schemas';
import { createInitialProgress, introduceWord, scheduleReview } from '@/lib/sm2';
import { getLocalDateKey } from '@/lib/utils';
import type {
  DailyStudyLog,
  ExportBundle,
  QuizAttempt,
  RecallRating,
  ReviewEvent,
  StudySettings,
  VocabWord,
  WordProgress,
} from '@/types/vocab';

type MutationListener = () => void;
const mutationListeners = new Set<MutationListener>();

export function onLocalDataMutation(listener: MutationListener): () => void {
  mutationListeners.add(listener);
  return () => {
    mutationListeners.delete(listener);
  };
}

function notifyLocalMutation(): void {
  for (const listener of mutationListeners) {
    listener();
  }
}

export const DEFAULT_SETTINGS: StudySettings = {
  id: 'default',
  dailyNewWordTarget: 15,
  dailyReviewLimit: 100,
  explanationLanguage: 'en-bn',
  theme: 'system',
  remindersEnabled: false,
  reminderTime: '20:00',
  showPronunciation: true,
  autoRevealMnemonic: false,
  updatedAt: new Date(0).toISOString(),
};

export class WordForgeDatabase extends Dexie {
  progress!: Table<WordProgress, string>;
  reviewEvents!: Table<ReviewEvent, string>;
  quizAttempts!: Table<QuizAttempt, string>;
  studyLogs!: Table<DailyStudyLog, string>;
  settings!: Table<StudySettings, string>;
  customWords!: Table<VocabWord, string>;

  constructor() {
    super('WordForgeGRE_v1');
    this.version(1).stores({
      progress: 'wordId, status, nextReviewAt, bookmarked, lapses, updatedAt',
      reviewEvents: 'id, wordId, reviewedAt, rating, mode',
      quizAttempts: 'id, mode, completedAt',
      studyLogs: 'date',
      settings: 'id',
      customWords: 'id, slug',
    });
  }
}

export const db = new WordForgeDatabase();

export async function ensureDefaultSettings(): Promise<StudySettings> {
  const existing = await db.settings.get('default');
  if (existing) return existing;
  const fresh: StudySettings = {
    ...DEFAULT_SETTINGS,
    updatedAt: new Date(0).toISOString(),
  };
  await db.settings.put(fresh);
  return fresh;
}

export async function updateSettings(
  patch: Partial<Omit<StudySettings, 'id'>>
): Promise<StudySettings> {
  const current = await ensureDefaultSettings();
  const next: StudySettings = {
    ...current,
    ...patch,
    id: 'default',
    updatedAt: new Date().toISOString(),
  };
  await db.settings.put(next);
  notifyLocalMutation();
  return next;
}

export async function incrementDailyStudyLog(
  patch: Partial<Omit<DailyStudyLog, 'date'>>,
  now: Date = new Date()
): Promise<DailyStudyLog> {
  const dateKey = getLocalDateKey(now);
  const existing = (await db.studyLogs.get(dateKey)) ?? {
    date: dateKey,
    newWordsLearned: 0,
    reviewsCompleted: 0,
    quizzesCompleted: 0,
    correctAnswers: 0,
    totalAnswers: 0,
    studyTimeMs: 0,
  };

  const next: DailyStudyLog = {
    date: dateKey,
    newWordsLearned: existing.newWordsLearned + (patch.newWordsLearned ?? 0),
    reviewsCompleted: existing.reviewsCompleted + (patch.reviewsCompleted ?? 0),
    quizzesCompleted: existing.quizzesCompleted + (patch.quizzesCompleted ?? 0),
    correctAnswers: existing.correctAnswers + (patch.correctAnswers ?? 0),
    totalAnswers: existing.totalAnswers + (patch.totalAnswers ?? 0),
    studyTimeMs: existing.studyTimeMs + (patch.studyTimeMs ?? 0),
  };

  await db.studyLogs.put(next);
  return next;
}

export async function recordLearnIntroduction(
  wordId: string,
  selfAssessment: 1 | 2 | 3,
  studyTimeMs: number = 15000,
  now: Date = new Date()
): Promise<WordProgress> {
  const existing = await db.progress.get(wordId);
  const isFirstTime = !existing || existing.status === 'new';
  const updated = introduceWord(existing, wordId, selfAssessment, now);

  await db.transaction('rw', db.progress, db.studyLogs, async () => {
    await db.progress.put(updated);
    await incrementDailyStudyLog(
      {
        newWordsLearned: isFirstTime ? 1 : 0,
        studyTimeMs,
      },
      now
    );
  });

  notifyLocalMutation();
  return updated;
}

export async function recordReviewRating(
  wordId: string,
  rating: RecallRating,
  options: {
    responseTimeMs?: number;
    mode?: 'learn' | 'flashcard' | 'practice';
    now?: Date;
  } = {}
): Promise<{ progress: WordProgress; event: ReviewEvent }> {
  const now = options.now ?? new Date();
  const current = (await db.progress.get(wordId)) ?? createInitialProgress(wordId, now);
  const { progress, event } = scheduleReview(current, rating, {
    now,
    responseTimeMs: options.responseTimeMs ?? 0,
    mode: options.mode ?? 'flashcard',
  });

  await db.transaction('rw', db.progress, db.reviewEvents, db.studyLogs, async () => {
    await db.progress.put(progress);
    await db.reviewEvents.add(event);
    await incrementDailyStudyLog(
      {
        reviewsCompleted: 1,
        correctAnswers: rating === 'again' ? 0 : 1,
        totalAnswers: 1,
        studyTimeMs: Math.min(options.responseTimeMs ?? 5000, 120000),
      },
      now
    );
  });

  notifyLocalMutation();
  return { progress, event };
}

export async function toggleBookmark(wordId: string, now: Date = new Date()): Promise<boolean> {
  const current = (await db.progress.get(wordId)) ?? createInitialProgress(wordId, now);
  const nextBookmarked = !current.bookmarked;
  await db.progress.put({
    ...current,
    bookmarked: nextBookmarked,
    updatedAt: now.toISOString(),
  });
  notifyLocalMutation();
  return nextBookmarked;
}

export async function saveUserNote(wordId: string, note: string, now: Date = new Date()): Promise<void> {
  const current = (await db.progress.get(wordId)) ?? createInitialProgress(wordId, now);
  await db.progress.put({
    ...current,
    userNote: note.trim() || undefined,
    updatedAt: now.toISOString(),
  });
  notifyLocalMutation();
}

export async function saveQuizAttempt(attempt: QuizAttempt, now: Date = new Date()): Promise<void> {
  await db.transaction('rw', db.quizAttempts, db.studyLogs, async () => {
    await db.quizAttempts.add(attempt);
    await incrementDailyStudyLog(
      {
        quizzesCompleted: 1,
        correctAnswers: attempt.correctCount,
        totalAnswers: attempt.totalQuestions,
        studyTimeMs: attempt.durationMs,
      },
      now
    );
  });
  notifyLocalMutation();
}

export async function exportAllData(): Promise<ExportBundle> {
  const [settings, progress, reviewEvents, quizAttempts, studyLogs, customWords] =
    await Promise.all([
      ensureDefaultSettings(),
      db.progress.toArray(),
      db.reviewEvents.toArray(),
      db.quizAttempts.toArray(),
      db.studyLogs.toArray(),
      db.customWords.toArray(),
    ]);

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    app: 'WordForge',
    settings,
    progress,
    reviewEvents,
    quizAttempts,
    studyLogs,
    customWords: customWords.length > 0 ? customWords : undefined,
  };
}

/**
 * Writes a validated bundle into IndexedDB.
 * Does NOT fire local mutation listeners when called from cloud sync restore.
 */
export async function importStudyBundle(
  rawJson: unknown,
  options: { notifySync?: boolean } = {}
): Promise<{
  progressCount: number;
  reviewCount: number;
  quizCount: number;
}> {
  const parsed = ExportBundleSchema.safeParse(rawJson);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new Error(
      `Invalid WordForge backup file: ${firstIssue?.path.join('.') || 'root'} — ${firstIssue?.message}`
    );
  }

  const bundle = parsed.data;
  await db.transaction(
    'rw',
    [db.settings, db.progress, db.reviewEvents, db.quizAttempts, db.studyLogs, db.customWords],
    async () => {
      await db.settings.put(bundle.settings);
      await db.progress.clear();
      await db.progress.bulkPut(bundle.progress);
      await db.reviewEvents.clear();
      await db.reviewEvents.bulkPut(bundle.reviewEvents);
      await db.quizAttempts.clear();
      await db.quizAttempts.bulkPut(bundle.quizAttempts);
      await db.studyLogs.clear();
      await db.studyLogs.bulkPut(bundle.studyLogs);
      if (bundle.customWords) {
        await db.customWords.clear();
        await db.customWords.bulkPut(bundle.customWords);
      }
    }
  );

  if (options.notifySync) {
    notifyLocalMutation();
  }

  return {
    progressCount: bundle.progress.length,
    reviewCount: bundle.reviewEvents.length,
    quizCount: bundle.quizAttempts.length,
  };
}

export async function importCustomBarronsJson(
  rawJson: unknown,
  existingWords: VocabWord[] = []
): Promise<{
  matched: number;
  added: number;
}> {
  const parsed = RawVocabImportSchema.safeParse(rawJson);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(
      `Invalid vocabulary JSON: ${issue?.path.join('.') || 'root'} — ${issue?.message}`
    );
  }

  const byWord = new Map(existingWords.map((w) => [w.original.word.toLowerCase(), w]));

  let matched = 0;
  let added = 0;
  const toStore: VocabWord[] = [];

  parsed.data.forEach((entry, idx) => {
    const key = entry.word.toLowerCase();
    const base = byWord.get(key);
    if (base) {
      matched++;
      toStore.push({
        ...base,
        original: {
          ...base.original,
          definition: entry.definition,
          partOfSpeechRaw: entry.partOfSpeech ?? base.original.partOfSpeechRaw,
        },
        enhancement: {
          ...base.enhancement,
          bengaliMeaning: entry.bengaliMeaning ?? base.enhancement.bengaliMeaning,
          simpleExplanation: entry.simpleExplanation ?? base.enhancement.simpleExplanation,
          mnemonic: entry.mnemonic ?? base.enhancement.mnemonic,
        },
      });
    } else {
      added++;
      const slug = key.replace(/[^a-z0-9]+/g, '-');
      toStore.push({
        id: `custom-${String(idx + 1).padStart(3, '0')}-${slug}`,
        slug,
        original: {
          word: entry.word,
          definition: entry.definition,
          partOfSpeechRaw: entry.partOfSpeech ?? 'n.',
          sourceLabel: "Barron's GRE High-Frequency 333",
          index: existingWords.length + added,
        },
        enhancement: {
          partsOfSpeech: ['noun'],
          pronunciation: `/${entry.word.toLowerCase()}/`,
          simpleExplanation: entry.simpleExplanation ?? entry.definition,
          bengaliMeaning: entry.bengaliMeaning ?? 'অনুবাদ যোগ করা হয়নি',
          examples: [
            entry.examples?.[0] ?? `The scholar used "${entry.word}" accurately in the essay.`,
            entry.examples?.[1] ?? `Context helps clarify the meaning of "${entry.word}".`,
          ],
          synonyms: entry.synonyms?.length ? entry.synonyms : ['related term'],
          antonyms: entry.antonyms?.length ? entry.antonyms : ['opposite term'],
          mnemonic: entry.mnemonic ?? `Connect "${entry.word}" directly to its definition.`,
          usageNotes: 'Imported from user-supplied vocabulary JSON.',
          category: 'Knowledge & Logic',
          difficulty: 'core',
        },
      });
    }
  });

  await db.customWords.bulkPut(toStore);
  notifyLocalMutation();
  return { matched, added };
}

export async function resetAllProgress(): Promise<void> {
  await db.transaction(
    'rw',
    [db.progress, db.reviewEvents, db.quizAttempts, db.studyLogs],
    async () => {
      await db.progress.clear();
      await db.reviewEvents.clear();
      await db.quizAttempts.clear();
      await db.studyLogs.clear();
    }
  );
}
