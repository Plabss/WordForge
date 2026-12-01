import type {
  PracticeMode,
  QuizQuestion,
  VocabWord,
  WordProgress,
} from '@/types/vocab';
import { generateId } from './utils';

type SingleQuestionMode = Exclude<PracticeMode, 'mixed-gre'>;

const ALL_SINGLE_MODES: SingleQuestionMode[] = [
  'mcq-definition',
  'word-to-meaning',
  'meaning-to-word',
  'synonym-antonym',
  'fill-in-blank',
  'sentence-completion',
  'contextual-usage',
];

function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Selects plausible, non-ambiguous distractor words:
 * - Never includes the target word
 * - Excludes any word listed in the target's synonyms or antonyms (avoids ambiguity)
 * - Strongly prefers matching part of speech so grammar doesn't give away the answer
 */
function pickDistractorWords(
  target: VocabWord,
  pool: VocabWord[],
  count: number,
  rng: () => number
): VocabWord[] {
  const forbidden = new Set(
    [
      target.original.word,
      ...target.enhancement.synonyms,
      ...target.enhancement.antonyms,
    ].map((s) => s.toLowerCase().trim())
  );

  const primaryPos = target.enhancement.partsOfSpeech[0];
  const candidates = pool.filter(
    (w) =>
      w.id !== target.id &&
      !forbidden.has(w.original.word.toLowerCase()) &&
      !w.enhancement.synonyms.some((s) => s.toLowerCase() === target.original.word.toLowerCase())
  );

  const samePos = shuffle(
    candidates.filter((w) => w.enhancement.partsOfSpeech.includes(primaryPos)),
    rng
  );
  const otherPos = shuffle(
    candidates.filter((w) => !w.enhancement.partsOfSpeech.includes(primaryPos)),
    rng
  );

  return [...samePos, ...otherPos].slice(0, count);
}

/**
 * Masks the target headword (and common inflections like -s, -ed, -ing) inside an example sentence.
 */
function maskWordInSentence(sentence: string, word: string): string | null {
  const stem = word.length > 4 && word.endsWith('e') ? word.slice(0, -1) : word;
  const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedStem = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b(${escapedWord}[a-z]*|${escapedStem}(?:ed|ing|es|s|d))\\b`, 'i');
  if (!regex.test(sentence)) return null;
  return sentence.replace(regex, '________');
}

function buildQuestionForMode(
  target: VocabWord,
  mode: SingleQuestionMode,
  allWords: VocabWord[],
  rng: () => number
): QuizQuestion {
  const distractors = pickDistractorWords(target, allWords, 3, rng);
  const baseExplanation = `${target.original.word} (${target.original.partOfSpeechRaw}): ${target.original.definition}. ${target.enhancement.simpleExplanation}`;

  if (mode === 'mcq-definition') {
    const correctAnswer = target.original.definition;
    const options = shuffle(
      [correctAnswer, ...distractors.map((d) => d.original.definition)],
      rng
    );
    return {
      id: generateId('q'),
      mode,
      wordId: target.id,
      prompt: `Select the Barron's definition that best matches "${target.original.word}".`,
      options,
      correctAnswer,
      explanation: baseExplanation,
      bengaliHint: target.enhancement.bengaliMeaning,
      mnemonic: target.enhancement.mnemonic,
    };
  }

  if (mode === 'word-to-meaning') {
    const correctAnswer = target.enhancement.simpleExplanation;
    const options = shuffle(
      [correctAnswer, ...distractors.map((d) => d.enhancement.simpleExplanation)],
      rng
    );
    return {
      id: generateId('q'),
      mode,
      wordId: target.id,
      prompt: `Recall the meaning of "${target.original.word}" (${target.original.partOfSpeechRaw}) before selecting:`,
      options,
      correctAnswer,
      explanation: baseExplanation,
      bengaliHint: target.enhancement.bengaliMeaning,
      mnemonic: target.enhancement.mnemonic,
    };
  }

  if (mode === 'meaning-to-word') {
    const correctAnswer = target.original.word;
    const options = shuffle(
      [correctAnswer, ...distractors.map((d) => d.original.word)],
      rng
    );
    return {
      id: generateId('q'),
      mode,
      wordId: target.id,
      prompt: `Which GRE word means: "${target.original.definition}"?`,
      options,
      correctAnswer,
      explanation: baseExplanation,
      bengaliHint: target.enhancement.bengaliMeaning,
      mnemonic: target.enhancement.mnemonic,
    };
  }

  if (mode === 'synonym-antonym') {
    const askAntonym = rng() > 0.5 && target.enhancement.antonyms.length > 0;
    if (askAntonym) {
      const correctAnswer = target.enhancement.antonyms[0];
      const distractorPool = distractors
        .map((d) => d.enhancement.synonyms[0])
        .filter((s) => s.toLowerCase() !== correctAnswer.toLowerCase());
      const options = shuffle([correctAnswer, ...distractorPool.slice(0, 3)], rng);
      return {
        id: generateId('q'),
        mode,
        wordId: target.id,
        prompt: `Choose the closest ANTONYM (opposite) of "${target.original.word}".`,
        options,
        correctAnswer,
        explanation: `"${correctAnswer}" is opposite in meaning to "${target.original.word}" (${target.original.definition}).`,
        bengaliHint: target.enhancement.bengaliMeaning,
        mnemonic: target.enhancement.mnemonic,
      };
    } else {
      const correctAnswer = target.enhancement.synonyms[0];
      const distractorPool = distractors
        .map((d) => d.enhancement.synonyms[0])
        .filter((s) => s.toLowerCase() !== correctAnswer.toLowerCase());
      const options = shuffle([correctAnswer, ...distractorPool.slice(0, 3)], rng);
      return {
        id: generateId('q'),
        mode,
        wordId: target.id,
        prompt: `Choose the closest SYNONYM of "${target.original.word}".`,
        options,
        correctAnswer,
        explanation: `"${correctAnswer}" matches "${target.original.word}" (${target.original.definition}).`,
        bengaliHint: target.enhancement.bengaliMeaning,
        mnemonic: target.enhancement.mnemonic,
      };
    }
  }

  if (mode === 'fill-in-blank' || mode === 'sentence-completion') {
    const masked =
      maskWordInSentence(target.enhancement.examples[0], target.original.word) ??
      maskWordInSentence(target.enhancement.examples[1], target.original.word) ??
      `In this context, the most accurate term meaning "${target.original.definition}" is ________.`;

    const correctAnswer = target.original.word;
    const options = shuffle(
      [correctAnswer, ...distractors.map((d) => d.original.word)],
      rng
    );

    return {
      id: generateId('q'),
      mode,
      wordId: target.id,
      prompt:
        mode === 'sentence-completion'
          ? 'GRE Sentence Completion — choose the word that best completes the sentence:'
          : 'Fill in the blank with the most precise vocabulary word:',
      contextSentence: masked,
      options,
      correctAnswer,
      explanation: `${baseExplanation} Example: "${target.enhancement.examples[0]}"`,
      bengaliHint: target.enhancement.bengaliMeaning,
      mnemonic: target.enhancement.mnemonic,
    };
  }

  // contextual-usage
  const sentence = target.enhancement.examples[1] ?? target.enhancement.examples[0];
  const correctAnswer = target.enhancement.simpleExplanation;
  const options = shuffle(
    [correctAnswer, ...distractors.map((d) => d.enhancement.simpleExplanation)],
    rng
  );

  return {
    id: generateId('q'),
    mode: 'contextual-usage',
    wordId: target.id,
    prompt: `In the sentence below, what does "${target.original.word}" mean in context?`,
    contextSentence: sentence,
    options,
    correctAnswer,
    explanation: `${baseExplanation} Usage note: ${target.enhancement.usageNotes}`,
    bengaliHint: target.enhancement.bengaliMeaning,
    mnemonic: target.enhancement.mnemonic,
  };
}

export interface QuizGenerationOptions {
  mode: PracticeMode;
  count?: number;
  scope?: 'studied' | 'weak' | 'bookmarked' | 'all';
  rng?: () => number;
}

export function generatePracticeQuiz(
  allWords: VocabWord[],
  progressMap: Record<string, WordProgress>,
  options: QuizGenerationOptions
): QuizQuestion[] {
  const rng = options.rng ?? Math.random;
  const count = Math.min(options.count ?? 10, allWords.length);
  const scope = options.scope ?? 'all';

  let candidates: VocabWord[] = allWords;
  if (scope === 'studied') {
    const studied = allWords.filter((w) => {
      const p = progressMap[w.id];
      return p && p.status !== 'new';
    });
    if (studied.length >= 4) candidates = studied;
  } else if (scope === 'weak') {
    const weak = allWords.filter((w) => {
      const p = progressMap[w.id];
      return p && (p.lapses > 0 || p.easeFactor < 2.3 || p.status === 'learning');
    });
    if (weak.length >= 4) candidates = weak;
  } else if (scope === 'bookmarked') {
    const bookmarked = allWords.filter((w) => progressMap[w.id]?.bookmarked);
    if (bookmarked.length >= 1) candidates = bookmarked;
  }

  const chosen = shuffle(candidates, rng).slice(0, count);

  return chosen.map((word, index) => {
    const questionMode: SingleQuestionMode =
      options.mode === 'mixed-gre'
        ? ALL_SINGLE_MODES[index % ALL_SINGLE_MODES.length]
        : options.mode;
    return buildQuestionForMode(word, questionMode, allWords, rng);
  });
}
