export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb';

export type DifficultyTier = 'core' | 'challenging' | 'advanced';

export type WordCategory =
  | 'Speech & Rhetoric'
  | 'Character & Behavior'
  | 'Change & Motion'
  | 'Conflict & Criticism'
  | 'Harmony & Praise'
  | 'Knowledge & Logic'
  | 'Quantity & Intensity'
  | 'Deception & Clarity'
  | 'Wealth & Poverty'
  | 'Time & Permanence'
  | 'Nature & Physical'
  | 'Society & Law';

export type LearningStatus = 'new' | 'learning' | 'review' | 'mastered';

export type RecallRating = 'again' | 'hard' | 'good' | 'easy';

export type ExplanationLanguage = 'en-bn' | 'en';

export type ThemePreference = 'system' | 'light' | 'dark';

export type PracticeMode =
  | 'mixed-gre'
  | 'mcq-definition'
  | 'word-to-meaning'
  | 'meaning-to-word'
  | 'synonym-antonym'
  | 'fill-in-blank'
  | 'sentence-completion'
  | 'contextual-usage';

/**
 * Original Barron's GRE 333 source record.
 * Kept strictly separate from supplementary learning enhancements.
 */
export interface OriginalBarronsEntry {
  /** Canonical headword as it appears in Barron's 333 */
  word: string;
  /** Original concise Barron's definition(s), cleaned of OCR/line-break artifacts */
  definition: string;
  /** Raw part-of-speech note from source (supports multiple POS) */
  partOfSpeechRaw: string;
  /** Source provenance tag */
  sourceLabel: "Barron's GRE High-Frequency 333";
  /** 1-based alphabetical index in the 333 list */
  index: number;
}

/**
 * Separately labeled supplementary learning enhancements.
 */
export interface LearningEnhancement {
  partsOfSpeech: PartOfSpeech[];
  pronunciation: string;
  simpleExplanation: string;
  bengaliMeaning: string;
  examples: [string, string];
  synonyms: string[];
  antonyms: string[];
  mnemonic: string;
  etymology?: string;
  usageNotes: string;
  commonlyConfusedWith?: string[];
  category: WordCategory;
  difficulty: DifficultyTier;
}

export interface VocabWord {
  id: string;
  slug: string;
  original: OriginalBarronsEntry;
  enhancement: LearningEnhancement;
}

/**
 * Per-word spaced repetition & learning state stored in IndexedDB.
 */
export interface WordProgress {
  wordId: string;
  status: LearningStatus;
  /** SM-2 repetition count of successful consecutive recalls */
  repetitions: number;
  /** Current interval in days (can be fractional for intraday learning steps) */
  intervalDays: number;
  /** SM-2 ease factor, bounded [1.3, 3.0], starts at 2.5 */
  easeFactor: number;
  /** Current learning step index (0 = first step, null once graduated) */
  learningStep: number | null;
  /** Total times rated 'again' (lapse count — identifies leeches) */
  lapses: number;
  /** Total review count */
  totalReviews: number;
  /** Total correct (hard/good/easy) reviews */
  correctReviews: number;
  /** ISO timestamp when first introduced in Learn mode */
  introducedAt: string | null;
  /** ISO timestamp of last review */
  lastReviewedAt: string | null;
  /** ISO timestamp when next review is due */
  nextReviewAt: string | null;
  /** Whether the user bookmarked/favorited this word */
  bookmarked: boolean;
  /** Optional personal note */
  userNote?: string;
  /** Last self-assessment confidence in Learn mode (1-3) */
  selfAssessment?: 1 | 2 | 3;
  /** Updated timestamp for future sync conflict resolution */
  updatedAt: string;
}

/**
 * Append-only review event record for analytics and deterministic audit trail.
 */
export interface ReviewEvent {
  id: string;
  wordId: string;
  rating: RecallRating;
  reviewedAt: string;
  responseTimeMs: number;
  previousIntervalDays: number;
  newIntervalDays: number;
  previousEaseFactor: number;
  newEaseFactor: number;
  previousStatus: LearningStatus;
  newStatus: LearningStatus;
  mode: 'learn' | 'flashcard' | 'practice';
}

export interface QuizQuestion {
  id: string;
  mode: Exclude<PracticeMode, 'mixed-gre'>;
  wordId: string;
  prompt: string;
  contextSentence?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  bengaliHint: string;
  mnemonic: string;
}

export interface QuizQuestionResult {
  questionId: string;
  wordId: string;
  mode: Exclude<PracticeMode, 'mixed-gre'>;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  responseTimeMs: number;
}

export interface QuizAttempt {
  id: string;
  mode: PracticeMode;
  startedAt: string;
  completedAt: string;
  totalQuestions: number;
  correctCount: number;
  accuracyPercent: number;
  durationMs: number;
  results: QuizQuestionResult[];
}

export interface DailyStudyLog {
  /** YYYY-MM-DD local date key */
  date: string;
  newWordsLearned: number;
  reviewsCompleted: number;
  quizzesCompleted: number;
  correctAnswers: number;
  totalAnswers: number;
  studyTimeMs: number;
}

export interface StudySettings {
  id: 'default';
  dailyNewWordTarget: number;
  dailyReviewLimit: number;
  explanationLanguage: ExplanationLanguage;
  theme: ThemePreference;
  remindersEnabled: boolean;
  reminderTime: string; // HH:MM
  showPronunciation: boolean;
  autoRevealMnemonic: boolean;
  updatedAt: string;
}

export interface ExportBundle {
  schemaVersion: 1;
  exportedAt: string;
  app: 'WordForge';
  settings: StudySettings;
  progress: WordProgress[];
  reviewEvents: ReviewEvent[];
  quizAttempts: QuizAttempt[];
  studyLogs: DailyStudyLog[];
  customWords?: VocabWord[];
}

export interface DatasetValidationReport {
  totalEntries: number;
  uniqueWords: number;
  duplicates: string[];
  malformedEntries: Array<{ index: number; word?: string; error: string }>;
  missingBengali: string[];
  missingExamples: string[];
  valid: boolean;
  sourceNotes: string[];
}
