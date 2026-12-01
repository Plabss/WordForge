import { z } from 'zod';

export const PartOfSpeechSchema = z.enum(['noun', 'verb', 'adjective', 'adverb']);

export const DifficultyTierSchema = z.enum(['core', 'challenging', 'advanced']);

export const WordCategorySchema = z.enum([
  'Speech & Rhetoric',
  'Character & Behavior',
  'Change & Motion',
  'Conflict & Criticism',
  'Harmony & Praise',
  'Knowledge & Logic',
  'Quantity & Intensity',
  'Deception & Clarity',
  'Wealth & Poverty',
  'Time & Permanence',
  'Nature & Physical',
  'Society & Law',
]);

export const LearningStatusSchema = z.enum(['new', 'learning', 'review', 'mastered']);
export const RecallRatingSchema = z.enum(['again', 'hard', 'good', 'easy']);
export const PracticeModeSchema = z.enum([
  'mixed-gre',
  'mcq-definition',
  'word-to-meaning',
  'meaning-to-word',
  'synonym-antonym',
  'fill-in-blank',
  'sentence-completion',
  'contextual-usage',
]);

export const OriginalBarronsEntrySchema = z.object({
  word: z.string().min(1, 'Headword is required').trim(),
  definition: z.string().min(2, 'Original definition is required').trim(),
  partOfSpeechRaw: z.string().min(1),
  sourceLabel: z.literal("Barron's GRE High-Frequency 333"),
  index: z.number().int().min(1),
});

export const LearningEnhancementSchema = z.object({
  partsOfSpeech: z.array(PartOfSpeechSchema).min(1),
  pronunciation: z.string().min(1),
  simpleExplanation: z.string().min(5),
  bengaliMeaning: z.string().min(1),
  examples: z.tuple([z.string().min(10), z.string().min(10)]),
  synonyms: z.array(z.string().min(1)).min(1),
  antonyms: z.array(z.string().min(1)).min(1),
  mnemonic: z.string().min(5),
  etymology: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  usageNotes: z.string().min(5),
  commonlyConfusedWith: z
    .array(z.string().min(1))
    .nullish()
    .transform((v) => v ?? undefined),
  category: WordCategorySchema,
  difficulty: DifficultyTierSchema,
});

export const VocabWordSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  original: OriginalBarronsEntrySchema,
  enhancement: LearningEnhancementSchema,
});

export const WordProgressSchema = z.object({
  wordId: z.string().min(1),
  status: LearningStatusSchema,
  repetitions: z.number().int().min(0),
  intervalDays: z.number().min(0),
  easeFactor: z.number().min(1.3).max(3.0),
  learningStep: z.number().int().min(0).nullable(),
  lapses: z.number().int().min(0),
  totalReviews: z.number().int().min(0),
  correctReviews: z.number().int().min(0),
  introducedAt: z.string().nullable(),
  lastReviewedAt: z.string().nullable(),
  nextReviewAt: z.string().nullable(),
  bookmarked: z.boolean(),
  userNote: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  selfAssessment: z
    .union([z.literal(1), z.literal(2), z.literal(3)])
    .nullish()
    .transform((v) => v ?? undefined),
  updatedAt: z.string(),
});

export const ReviewEventSchema = z.object({
  id: z.string().min(1),
  wordId: z.string().min(1),
  rating: RecallRatingSchema,
  reviewedAt: z.string(),
  responseTimeMs: z.number().min(0),
  previousIntervalDays: z.number().min(0),
  newIntervalDays: z.number().min(0),
  previousEaseFactor: z.number().min(1.3).max(3.0),
  newEaseFactor: z.number().min(1.3).max(3.0),
  previousStatus: LearningStatusSchema,
  newStatus: LearningStatusSchema,
  mode: z.enum(['learn', 'flashcard', 'practice']),
});

export const QuizQuestionResultSchema = z.object({
  questionId: z.string(),
  wordId: z.string(),
  mode: PracticeModeSchema.exclude(['mixed-gre']),
  selectedAnswer: z.string(),
  correctAnswer: z.string(),
  isCorrect: z.boolean(),
  responseTimeMs: z.number().min(0),
});

export const QuizAttemptSchema = z.object({
  id: z.string().min(1),
  mode: PracticeModeSchema,
  startedAt: z.string(),
  completedAt: z.string(),
  totalQuestions: z.number().int().min(1),
  correctCount: z.number().int().min(0),
  accuracyPercent: z.number().min(0).max(100),
  durationMs: z.number().min(0),
  results: z.array(QuizQuestionResultSchema),
});

export const DailyStudyLogSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  newWordsLearned: z.number().int().min(0),
  reviewsCompleted: z.number().int().min(0),
  quizzesCompleted: z.number().int().min(0),
  correctAnswers: z.number().int().min(0),
  totalAnswers: z.number().int().min(0),
  studyTimeMs: z.number().min(0),
});

export const StudySettingsSchema = z.object({
  id: z.literal('default'),
  dailyNewWordTarget: z.number().int().min(1).max(60),
  dailyReviewLimit: z.number().int().min(10).max(333),
  explanationLanguage: z.enum(['en-bn', 'en']),
  theme: z.enum(['system', 'light', 'dark']),
  remindersEnabled: z.boolean(),
  reminderTime: z.string().regex(/^\d{2}:\d{2}$/),
  showPronunciation: z.boolean(),
  autoRevealMnemonic: z.boolean(),
  updatedAt: z.string(),
});

export const ExportBundleSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  app: z.literal('WordForge'),
  settings: StudySettingsSchema,
  progress: z.array(WordProgressSchema),
  reviewEvents: z.array(ReviewEventSchema),
  quizAttempts: z.array(QuizAttemptSchema),
  studyLogs: z.array(DailyStudyLogSchema),
  customWords: z
    .array(VocabWordSchema)
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

/**
 * Schema for importing a raw Barron's 333 JSON list supplied by the user.
 */
export const RawVocabImportSchema = z.array(
  z.object({
    word: z.string().min(1).trim(),
    definition: z.string().min(2).trim(),
    partOfSpeech: z.string().optional(),
    bengaliMeaning: z.string().optional(),
    simpleExplanation: z.string().optional(),
    examples: z.array(z.string()).optional(),
    synonyms: z.array(z.string()).optional(),
    antonyms: z.array(z.string()).optional(),
    mnemonic: z.string().optional(),
  })
);
