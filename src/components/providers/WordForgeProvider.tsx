'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { computeAnalyticsSummary, type AnalyticsSummary } from '@/lib/analytics';
import { db, DEFAULT_SETTINGS, ensureDefaultSettings } from '@/lib/db';
import type {
  DailyStudyLog,
  QuizAttempt,
  ReviewEvent,
  StudySettings,
  VocabWord,
  WordProgress,
} from '@/types/vocab';

const VOCAB_CACHE_KEY = 'wf_vocab_cache_v1';

interface WordForgeContextValue {
  ready: boolean;
  words: VocabWord[];
  vocabSource: 'mongodb' | 'bundled';
  wordById: Record<string, VocabWord>;
  wordBySlug: Record<string, VocabWord>;
  progressMap: Record<string, WordProgress>;
  progressList: WordProgress[];
  reviewEvents: ReviewEvent[];
  quizAttempts: QuizAttempt[];
  studyLogs: DailyStudyLog[];
  settings: StudySettings;
  analytics: AnalyticsSummary;
  resolvedTheme: 'light' | 'dark';
}

const WordForgeContext = createContext<WordForgeContextValue | null>(null);

export function WordForgeProvider({ children }: { children: React.ReactNode }) {
  const [dbReady, setDbReady] = useState(false);
  const [wordsLoaded, setWordsLoaded] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [baseWords, setBaseWords] = useState<VocabWord[]>([]);
  const [vocabSource, setVocabSource] = useState<'mongodb' | 'bundled'>('mongodb');

  useEffect(() => {
    let active = true;
    ensureDefaultSettings()
      .catch(() => undefined)
      .finally(() => {
        if (active) setDbReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load Barron's 333 vocabulary from MongoDB (/api/vocabulary) with instant cache hydration
  useEffect(() => {
    let active = true;

    try {
      const cached = localStorage.getItem(VOCAB_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as {
          words?: VocabWord[];
          source?: 'mongodb' | 'bundled';
        };
        if (parsed.words && parsed.words.length > 0) {
          setBaseWords(parsed.words);
          if (parsed.source) setVocabSource(parsed.source);
          setWordsLoaded(true);
        }
      }
    } catch {
      // Ignore storage errors
    }

    fetch('/api/vocabulary')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { words?: VocabWord[]; source?: 'mongodb' | 'bundled' } | null) => {
        if (!active || !data?.words?.length) return;
        setBaseWords(data.words);
        if (data.source) setVocabSource(data.source);
        setWordsLoaded(true);
        try {
          localStorage.setItem(
            VOCAB_CACHE_KEY,
            JSON.stringify({ words: data.words, source: data.source })
          );
        } catch {
          // Ignore quota errors
        }
      })
      .catch(() => {
        if (active) setWordsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const progressList = useLiveQuery(() => db.progress.toArray(), [], [] as WordProgress[]);
  const reviewEvents = useLiveQuery(() => db.reviewEvents.toArray(), [], [] as ReviewEvent[]);
  const quizAttempts = useLiveQuery(() => db.quizAttempts.toArray(), [], [] as QuizAttempt[]);
  const studyLogs = useLiveQuery(() => db.studyLogs.toArray(), [], [] as DailyStudyLog[]);
  const customWords = useLiveQuery(() => db.customWords.toArray(), [], [] as VocabWord[]);
  const settingsRow = useLiveQuery(() => db.settings.get('default'), [], undefined);

  const settings = settingsRow ?? DEFAULT_SETTINGS;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const dark =
        settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', dark);
      setResolvedTheme(dark ? 'dark' : 'light');
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme]);

  const words = useMemo(() => {
    if (!customWords || customWords.length === 0) return baseWords;
    const merged = new Map<string, VocabWord>();
    for (const w of baseWords) merged.set(w.id, w);
    for (const cw of customWords) merged.set(cw.id, cw);
    return Array.from(merged.values()).sort((a, b) =>
      a.original.word.localeCompare(b.original.word, 'en', { sensitivity: 'base' })
    );
  }, [baseWords, customWords]);

  const wordById = useMemo(
    () => Object.fromEntries(words.map((w) => [w.id, w])),
    [words]
  );

  const wordBySlug = useMemo(
    () => Object.fromEntries(words.map((w) => [w.slug, w])),
    [words]
  );

  const progressMap = useMemo(() => {
    const map: Record<string, WordProgress> = {};
    for (const p of progressList) {
      map[p.wordId] = p;
    }
    return map;
  }, [progressList]);

  const analytics = useMemo(
    () =>
      computeAnalyticsSummary(
        words,
        progressList,
        reviewEvents,
        quizAttempts,
        studyLogs
      ),
    [words, progressList, reviewEvents, quizAttempts, studyLogs]
  );

  const value: WordForgeContextValue = {
    ready: dbReady && wordsLoaded,
    words,
    vocabSource,
    wordById,
    wordBySlug,
    progressMap,
    progressList,
    reviewEvents,
    quizAttempts,
    studyLogs,
    settings,
    analytics,
    resolvedTheme,
  };

  return <WordForgeContext.Provider value={value}>{children}</WordForgeContext.Provider>;
}

export function useWordForge(): WordForgeContextValue {
  const ctx = useContext(WordForgeContext);
  if (!ctx) {
    throw new Error('useWordForge must be used within WordForgeProvider');
  }
  return ctx;
}
