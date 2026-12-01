import type {
  DifficultyTier,
  PartOfSpeech,
  VocabWord,
  WordCategory,
} from '@/types/vocab';

export interface RawWordSeed {
  word: string;
  posRaw: string;
  pos: PartOfSpeech[];
  barronsDef: string;
  pron: string;
  simple: string;
  bn: string;
  ex: [string, string];
  syn: string[];
  ant: string[];
  mnemonic: string;
  ety?: string;
  usage: string;
  confused?: string[];
  cat: WordCategory;
  diff: DifficultyTier;
}

export function buildVocabWords(seeds: RawWordSeed[], startIndex: number): VocabWord[] {
  return seeds.map((s, i) => {
    const index = startIndex + i;
    const slug = s.word.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return {
      id: `b333-${String(index).padStart(3, '0')}-${slug}`,
      slug,
      original: {
        word: s.word,
        definition: s.barronsDef,
        partOfSpeechRaw: s.posRaw,
        sourceLabel: "Barron's GRE High-Frequency 333",
        index,
      },
      enhancement: {
        partsOfSpeech: s.pos,
        pronunciation: s.pron,
        simpleExplanation: s.simple,
        bengaliMeaning: s.bn,
        examples: s.ex,
        synonyms: s.syn,
        antonyms: s.ant,
        mnemonic: s.mnemonic,
        etymology: s.ety,
        usageNotes: s.usage,
        commonlyConfusedWith: s.confused,
        category: s.cat,
        difficulty: s.diff,
      },
    };
  });
}
