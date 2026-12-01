'use client';

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BARRONS_333_WORDS } from '@/data';
import { useAuth } from '@/components/providers/AuthProvider';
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
  const { user, syncNow } = useAuth();
  const [initialized, setInitialized] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [baseWords, setBaseWords] = useState<VocabWord[]>(BARRONS_333_WORDS);
  const [vocabSource, setVocabSource] = useState<'mongodb' | 'bundled'>('bundled');
  const lastSyncHashRef = useRef<string>('');
  const lastUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    ensureDefaultSettings()
      .catch(() => undefined)
      .finally(() => {
        if (active) setInitialized(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load Barron's 333 vocabulary directly from MongoDB via /api/vocabulary
  useEffect(() => {
    let active = true;
    fetch('/api/vocabulary', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { words?: VocabWord[]; source?: 'mongodb' | 'bundled' } | null) => {
        if (!active || !data?.words?.length) return;
        setBaseWords(data.words);
        if (data.source) setVocabSource(data.source);
      })
      .catch(() => {
        // Offline fallback keeps bundled 333 words seamlessly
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

  // Sync theme to document root class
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

  // Merge MongoDB/base 333 words with any user-imported custom overrides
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

  // Debounced background cloud sync whenever authenticated user updates study data
  useEffect(() => {
    if (!initialized || !user) {
      lastUserIdRef.current = null;
      lastSyncHashRef.current = '';
      return;
    }

    const fingerprint = `${progressList.length}:${reviewEvents.length}:${quizAttempts.length}:${studyLogs.length}:${settings.updatedAt}:${progressList
      .map((p) => `${p.wordId}@${p.updatedAt}`)
      .sort()
      .slice(-10)
      .join(',')}`;

    // Reset baseline fingerprint when user logs in so initial cloud restore doesn't trigger a duplicate sync
    if (lastUserIdRef.current !== user.id) {
      lastUserIdRef.current = user.id;
      lastSyncHashRef.current = fingerprint;
      return;
    }

    if (fingerprint === lastSyncHashRef.current) return;
    lastSyncHashRef.current = fingerprint;

    const timer = setTimeout(() => {
      void syncNow({ silent: true });
    }, 1200);

    return () => clearTimeout(timer);
  }, [
    initialized,
    user,
    progressList,
    reviewEvents,
    quizAttempts,
    studyLogs,
    settings.updatedAt,
    syncNow,
  ]);

  const value: WordForgeContextValue = {
    ready: initialized,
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
