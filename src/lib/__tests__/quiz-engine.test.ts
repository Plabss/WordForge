import { describe, expect, it } from 'vitest';
import { BARRONS_333_WORDS } from '@/data';
import { generatePracticeQuiz } from '@/lib/quiz-engine';
import type { PracticeMode } from '@/types/vocab';

const ALL_MODES: PracticeMode[] = [
  'mixed-gre',
  'mcq-definition',
  'word-to-meaning',
  'meaning-to-word',
  'synonym-antonym',
  'fill-in-blank',
  'sentence-completion',
  'contextual-usage',
];

describe('Practice Quiz Engine', () => {
  it('generates valid, non-ambiguous questions for all 8 practice modes', () => {
    for (const mode of ALL_MODES) {
      const questions = generatePracticeQuiz(BARRONS_333_WORDS, {}, {
        mode,
        count: 7,
        rng: () => 0.42,
      });

      expect(questions).toHaveLength(7);
      for (const q of questions) {
        expect(q.options.length).toBeGreaterThanOrEqual(4);
        expect(q.options).toContain(q.correctAnswer);
        // No duplicate options
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.explanation.length).toBeGreaterThan(10);
        expect(q.bengaliHint.length).toBeGreaterThan(0);
      }
    }
  });

  it('interleaves multiple question types in mixed-gre mode', () => {
    const questions = generatePracticeQuiz(BARRONS_333_WORDS, {}, {
      mode: 'mixed-gre',
      count: 7,
      rng: () => 0.25,
    });
    const modes = new Set(questions.map((q) => q.mode));
    expect(modes.size).toBe(7);
  });
});
