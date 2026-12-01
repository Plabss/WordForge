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
  const lastSyncHashRef = useRef<string>('');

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

  // Merge base 333 words with any user-imported custom overrides
  const words = useMemo(() => {
    if (!customWords || customWords.length === 0) return BARRONS_333_WORDS;
    const merged = new Map<string, VocabWord>();
    for (const w of BARRONS_333_WORDS) merged.set(w.id, w);
    for (const cw of customWords) merged.set(cw.id, cw);
    return Array.from(merged.values()).sort((a, b) =>
      a.original.word.localeCompare(b.original.word, 'en', { sensitivity: 'base' })
    );
  }, [customWords]);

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

  // Debounced background cloud sync whenever authenticated user updates local IndexedDB data
  useEffect(() => {
    if (!initialized || !user) return;
    const fingerprint = `${progressList.length}:${reviewEvents.length}:${quizAttempts.length}:${studyLogs.length}:${settings.updatedAt}:${progressList.map((p) => p.updatedAt).slice(-5).join(',')}`;
    if (!lastSyncHashRef.current) {
      lastSyncHashRef.current = fingerprint;
      return;
    }
    if (fingerprint === lastSyncHashRef.current) return;
    lastSyncHashRef.current = fingerprint;

    const timer = setTimeout(() => {
      void syncNow({ silent: true });
    }, 1800);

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
