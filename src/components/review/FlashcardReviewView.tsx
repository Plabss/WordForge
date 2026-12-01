'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  Brain,
  CheckCircle2,
  Eye,
  GraduationCap,
  Keyboard,
  Lightbulb,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  StatusBadge,
} from '@/components/ui/primitives';
import { recordReviewRating, toggleBookmark } from '@/lib/db';
import {
  buildDueReviewQueue,
  createInitialProgress,
  previewIntervals,
} from '@/lib/sm2';
import { cn, formatInterval, speakWord } from '@/lib/utils';
import type { RecallRating, VocabWord } from '@/types/vocab';

export function FlashcardReviewView() {
  const { words, progressMap, settings, ready } = useWordForge();

  const [frontMode, setFrontMode] = useState<'word' | 'context'>('word');
  const [queue, setQueue] = useState<VocabWord[]>([]);
  const [queueInitialized, setQueueInitialized] = useState(false);
  const [isExtraPractice, setIsExtraPractice] = useState(false);

  const [revealed, setRevealed] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [againCount, setAgainCount] = useState(0);
  const [goodPlusCount, setGoodPlusCount] = useState(0);
  const [sessionInitialTotal, setSessionInitialTotal] = useState(0);

  const cardShownAt = useRef<number>(Date.now());
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!ready || queueInitialized) return;
    const due = buildDueReviewQueue(words, progressMap, new Date(), settings.dailyReviewLimit);
    setQueue(due);
    setSessionInitialTotal(due.length);
    setQueueInitialized(true);
    cardShownAt.current = Date.now();
  }, [ready, queueInitialized, words, progressMap, settings.dailyReviewLimit]);

  const currentWord = queue[0];
  const currentProgress = useMemo(() => {
    if (!currentWord) return null;
    return progressMap[currentWord.id] ?? createInitialProgress(currentWord.id);
  }, [currentWord, progressMap]);

  const nextIntervals = useMemo(() => {
    if (!currentProgress) return null;
    return previewIntervals(currentProgress);
  }, [currentProgress]);

  const handleRate = useCallback(
    async (rating: RecallRating) => {
      if (!currentWord || !revealed) return;
      const elapsed = Math.min(180000, Date.now() - cardShownAt.current);

      await recordReviewRating(currentWord.id, rating, {
        responseTimeMs: elapsed,
        mode: 'flashcard',
      });

      setReviewedCount((c) => c + 1);
      if (rating === 'again') {
        setAgainCount((c) => c + 1);
      } else {
        setGoodPlusCount((c) => c + 1);
      }

      setQueue((prev) => {
        const [, ...rest] = prev;
        if (rating === 'again') {
          // Re-insert failed card 2 spots later in the session for active retrieval reinforcement
          const insertAt = Math.min(2, rest.length);
          const next = [...rest];
          next.splice(insertAt, 0, currentWord);
          return next;
        }
        return rest;
      });

      setRevealed(false);
      cardShownAt.current = Date.now();
    },
    [currentWord, revealed]
  );

  // Keyboard shortcuts: Space/Enter to flip, 1-4 to rate, P to pronounce
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (!currentWord) return;

      if (e.code === 'Space' || e.key === 'Enter') {
        if (!revealed) {
          e.preventDefault();
          setRevealed(true);
        }
      } else if (e.key.toLowerCase() === 'p') {
        speakWord(currentWord.original.word);
      } else if (revealed) {
        if (e.key === '1') void handleRate('again');
        else if (e.key === '2') void handleRate('hard');
        else if (e.key === '3') void handleRate('good');
        else if (e.key === '4') void handleRate('easy');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentWord, revealed, handleRate]);

  const startExtraReview = () => {
    const studied = words
      .filter((w) => progressMap[w.id] && progressMap[w.id].status !== 'new')
      .sort((a, b) => {
        const pa = progressMap[a.id];
        const pb = progressMap[b.id];
        return (pb?.lapses ?? 0) - (pa?.lapses ?? 0) || (pa?.easeFactor ?? 2.5) - (pb?.easeFactor ?? 2.5);
      })
      .slice(0, 10);

    const pool = studied.length > 0 ? studied : words.slice(0, 10);
    setQueue(pool);
    setSessionInitialTotal(pool.length);
    setReviewedCount(0);
    setAgainCount(0);
    setGoodPlusCount(0);
    setRevealed(false);
    setIsExtraPractice(true);
    cardShownAt.current = Date.now();
  };

  if (!ready || !queueInitialized) {
    return <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />;
  }

  if (!currentWord) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Spaced Repetition
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight">
            Flashcard Review
          </h1>
        </div>

        <Card className="p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-editorial text-2xl font-semibold">
            {reviewedCount > 0
              ? 'Review queue complete!'
              : 'All caught up on due reviews'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
            {reviewedCount > 0
              ? `You completed ${reviewedCount} reviews (${goodPlusCount} recalled, ${againCount} reinforced). Your next intervals have been updated in IndexedDB.`
              : 'No words are currently due. Learn new words to add them to your spaced repetition schedule, or run a bonus review of your toughest words.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/learn">
              <Button size="lg">
                <GraduationCap className="h-4 w-4" />
                Learn New Words
              </Button>
            </Link>
            <Button variant="secondary" size="lg" onClick={startExtraReview}>
              <RotateCcw className="h-4 w-4" />
              Review 10 Toughest Words
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const showBengali = settings.explanationLanguage === 'en-bn';
  const contextClue = currentWord.enhancement.examples[0].replace(
    new RegExp(`\\b${currentWord.original.word}[a-z]*\\b`, 'gi'),
    '________'
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || !revealed) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (deltaX < -75) {
      void handleRate('again');
    } else if (deltaX > 75) {
      void handleRate('good');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {isExtraPractice ? 'Bonus Practice Queue' : 'SM-2 Spaced Review'}
          </p>
          <h1 className="mt-0.5 font-editorial text-2xl font-semibold">
            {queue.length} {queue.length === 1 ? 'card' : 'cards'} remaining
          </h1>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          <button
            type="button"
            onClick={() => setFrontMode('word')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors',
              frontMode === 'word'
                ? 'bg-slate-900 text-white dark:bg-blue-600'
                : 'text-[var(--text-secondary)]'
            )}
          >
            Word Front
          </button>
          <button
            type="button"
            onClick={() => setFrontMode('context')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors',
              frontMode === 'context'
                ? 'bg-slate-900 text-white dark:bg-blue-600'
                : 'text-[var(--text-secondary)]'
            )}
          >
            Context Front
          </button>
        </div>
      </div>

      <ProgressBar
        value={Math.max(0, sessionInitialTotal - queue.length)}
        max={Math.max(1, sessionInitialTotal)}
      />

      {/* Flashcard Surface */}
      <Card
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="p-6 sm:p-8 space-y-6 min-h-[340px] flex flex-col justify-between"
      >
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <StatusBadge status={currentProgress?.status ?? 'new'} />
              <Badge tone="neutral">{currentWord.enhancement.category}</Badge>
              {currentProgress && currentProgress.lapses > 0 && (
                <Badge tone="rose">{currentProgress.lapses} lapses</Badge>
              )}
            </div>
            <button
              type="button"
              onClick={() => void toggleBookmark(currentWord.id)}
              aria-label="Toggle bookmark"
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Bookmark
                className={cn(
                  'h-4 w-4',
                  currentProgress?.bookmarked && 'fill-amber-500 text-amber-500'
                )}
              />
            </button>
          </div>

          {/* Front Prompt */}
          <div className="mt-8 text-center">
            {frontMode === 'word' || revealed ? (
              <>
                <div className="inline-flex items-center gap-3">
                  <h2 className="font-editorial text-4xl font-semibold tracking-tight sm:text-5xl">
                    {currentWord.original.word}
                  </h2>
                  <button
                    type="button"
                    onClick={() => speakWord(currentWord.original.word)}
                    aria-label={`Pronounce ${currentWord.original.word}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 text-sm text-[var(--text-muted)]">
                  {currentWord.original.partOfSpeechRaw}
                  {settings.showPronunciation ? ` · ${currentWord.enhancement.pronunciation}` : ''}
                </p>
              </>
            ) : (
              <div className="space-y-3">
                <Badge tone="blue">Contextual Recall</Badge>
                <p className="font-editorial text-xl sm:text-2xl leading-relaxed text-[var(--text-primary)]">
                  “{contextClue}”
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Hint: {currentWord.original.partOfSpeechRaw} · starts with &ldquo;{currentWord.original.word[0].toUpperCase()}&rdquo;
                </p>
              </div>
            )}
          </div>

          {/* Back Answer */}
          {revealed && (
            <div className="mt-8 space-y-4 border-t border-[var(--border-subtle)] pt-6">
              <div className="rounded-xl bg-[var(--bg-subtle)] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Original Barron&apos;s Definition
                </div>
                <p className="mt-1 text-base font-medium">
                  {currentWord.original.definition}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Simple Explanation
                  </div>
                  <p className="mt-1 text-sm">{currentWord.enhancement.simpleExplanation}</p>
                </div>
                {showBengali && (
                  <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Bengali Meaning
                    </div>
                    <p className="mt-1 font-bengali text-base font-medium">
                      {currentWord.enhancement.bengaliMeaning}
                    </p>
                  </div>
                )}
              </div>

              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 font-editorial text-sm sm:text-base">
                “{currentWord.enhancement.examples[0]}”
              </p>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-semibold text-[var(--text-muted)] mr-1">Synonyms:</span>
                {currentWord.enhancement.synonyms.map((s) => (
                  <Badge key={s} tone="emerald">{s}</Badge>
                ))}
                <span className="font-semibold text-[var(--text-muted)] ml-2 mr-1">Antonyms:</span>
                {currentWord.enhancement.antonyms.map((a) => (
                  <Badge key={a} tone="rose">{a}</Badge>
                ))}
              </div>

              <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/30">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300 mr-1.5">
                  <Lightbulb className="h-3.5 w-3.5" /> Mnemonic:
                </span>
                {currentWord.enhancement.mnemonic}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <div className="pt-4">
          {!revealed ? (
            <Button
              size="lg"
              className="w-full"
              onClick={() => setRevealed(true)}
            >
              <Eye className="h-4 w-4" />
              Show Answer
              <span className="ml-1 text-xs opacity-70">(Space)</span>
            </Button>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    {
                      rating: 'again' as const,
                      label: 'Again',
                      key: '1',
                      cls: 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
                    },
                    {
                      rating: 'hard' as const,
                      label: 'Hard',
                      key: '2',
                      cls: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
                    },
                    {
                      rating: 'good' as const,
                      label: 'Good',
                      key: '3',
                      cls: 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300',
                    },
                    {
                      rating: 'easy' as const,
                      label: 'Easy',
                      key: '4',
                      cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
                    },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.rating}
                    type="button"
                    onClick={() => void handleRate(btn.rating)}
                    className={cn(
                      'rounded-xl border px-3 py-3 text-center transition-colors cursor-pointer',
                      btn.cls
                    )}
                  >
                    <div className="text-sm font-semibold">
                      {btn.label}{' '}
                      <span className="text-[10px] opacity-65">({btn.key})</span>
                    </div>
                    <div className="mt-0.5 text-xs opacity-80">
                      {nextIntervals ? formatInterval(nextIntervals[btn.rating]) : ''}
                    </div>
                  </button>
                ))}
              </div>
              <p className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Keyboard className="h-3.5 w-3.5" />
                Keys: Space to flip · 1–4 to rate · P to pronounce · Swipe left (Again) / right (Good) on mobile
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
