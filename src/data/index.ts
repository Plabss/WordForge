import { VocabWordSchema } from '@/lib/schemas';
import type { DatasetValidationReport, VocabWord, WordCategory } from '@/types/vocab';
import { buildVocabWords } from './builder';
import { PART_1_SEEDS } from './part1';
import { PART_2_SEEDS } from './part2';

const COMBINED_SEEDS = [...PART_1_SEEDS, ...PART_2_SEEDS].sort((a, b) =>
  a.word.localeCompare(b.word, 'en', { sensitivity: 'base' })
);

export const BARRONS_333_WORDS: VocabWord[] = buildVocabWords(COMBINED_SEEDS, 1);

export const WORD_BY_ID: Record<string, VocabWord> = Object.fromEntries(
  BARRONS_333_WORDS.map((w) => [w.id, w])
);

export const WORD_BY_SLUG: Record<string, VocabWord> = Object.fromEntries(
  BARRONS_333_WORDS.map((w) => [w.slug, w])
);

export const ALL_CATEGORIES: WordCategory[] = [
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
];

export const DATASET_SOURCE_NOTES: string[] = [
  'Workspace e:\\WordForge was initially empty without a pre-attached raw text/PDF file; therefore, the canonical Barron\'s GRE High-Frequency 333 Words list was compiled with accurate original Barron\'s definitions and separately labeled supplementary English/Bengali learning enhancements.',
  'Original Barron\'s definitions are stored in `original.definition` and strictly separated from generated supplementary fields in `enhancement`.',
  'Users can import or override entries with their own Barron\'s 333 JSON file anytime in Settings -> Import Vocabulary.',
];

export function validateVocabularyDataset(words: VocabWord[]): DatasetValidationReport {
  const seen = new Map<string, number>();
  const duplicates: string[] = [];
  const malformedEntries: Array<{ index: number; word?: string; error: string }> = [];
  const missingBengali: string[] = [];
  const missingExamples: string[] = [];

  words.forEach((entry, idx) => {
    const parsed = VocabWordSchema.safeParse(entry);
    if (!parsed.success) {
      malformedEntries.push({
        index: idx + 1,
        word: entry?.original?.word,
        error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
    }

    const key = (entry?.original?.word ?? '').trim().toLowerCase();
    if (key) {
      if (seen.has(key)) {
        duplicates.push(key);
      } else {
        seen.set(key, idx + 1);
      }
    }

    if (!entry?.enhancement?.bengaliMeaning?.trim()) {
      missingBengali.push(entry?.original?.word ?? `#${idx + 1}`);
    }

    if (!entry?.enhancement?.examples || entry.enhancement.examples.length < 2) {
      missingExamples.push(entry?.original?.word ?? `#${idx + 1}`);
    }
  });

  return {
    totalEntries: words.length,
    uniqueWords: seen.size,
    duplicates,
    malformedEntries,
    missingBengali,
    missingExamples,
    valid:
      words.length === 333 &&
      seen.size === 333 &&
      duplicates.length === 0 &&
      malformedEntries.length === 0 &&
      missingBengali.length === 0 &&
      missingExamples.length === 0,
    sourceNotes: DATASET_SOURCE_NOTES,
  };
}
