'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  Brain,
  CheckCircle2,
  Eye,
  GraduationCap,
  Lightbulb,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
} from '@/components/ui/primitives';
import { recordLearnIntroduction, toggleBookmark } from '@/lib/db';
import { buildNewWordBatch } from '@/lib/sm2';
import { cn, speakWord } from '@/lib/utils';

type RevealStage = 0 | 1 | 2;

export function LearnSessionView() {
  const { words, progressMap, analytics, settings, ready } = useWordForge();
  const [extraBatchCount, setExtraBatchCount] = useState(0);

  // Snapshot a stable session batch so completing a word doesn't shift array indices mid-session
  const initialBatch = useMemo(
    () =>
      buildNewWordBatch(
        words,
        progressMap,
        settings.dailyNewWordTarget + extraBatchCount,
        analytics.todayNewWords
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, extraBatchCount]
  );

  const [sessionWords, setSessionWords] = useState<typeof initialBatch | null>(null);
  const activeBatch = sessionWords ?? initialBatch;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealStage, setRevealStage] = useState<RevealStage>(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const cardStartedAt = useRef<number>(Date.now());

  if (!ready) {
    return <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />;
  }

  const startExtraBatch = () => {
    const fresh = buildNewWordBatch(words, progressMap, 5, 0);
    setSessionWords(fresh);
    setCurrentIndex(0);
    setRevealStage(0);
    setCompletedCount(0);
    setSessionDone(false);
    setExtraBatchCount((c) => c + 5);
    cardStartedAt.current = Date.now();
  };

  if (activeBatch.length === 0 || sessionDone) {
    const remainingUnseen = analytics.counts.newCount;
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Guided Acquisition
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight">
            Learn New Words
          </h1>
        </div>

        <Card className="p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-editorial text-2xl font-semibold">
            {completedCount > 0
              ? `Great session! You introduced ${completedCount} new ${completedCount === 1 ? 'word' : 'words'}.`
              : remainingUnseen === 0
              ? 'You have introduced all 333 Barron’s words!'
              : `Daily target of ${settings.dailyNewWordTarget} new words reached.`}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
            These words are now scheduled in your SM-2 review engine (not yet mastered — true mastery comes from spaced active recall).
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/review">
              <Button size="lg">
                <Brain className="h-4 w-4" />
                Go to Spaced Review
              </Button>
            </Link>
            <Link href="/practice">
              <Button variant="secondary" size="lg">
                Test Recall in Practice
              </Button>
            </Link>
            {remainingUnseen > 0 && (
              <Button variant="outline" size="lg" onClick={startExtraBatch}>
                Learn 5 More Words
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const word = activeBatch[currentIndex];
  if (!word) {
    return (
      <EmptyState
        icon={<GraduationCap className="h-5 w-5" />}
        title="Ready to learn"
        description="Start a fresh batch of 5 Barron's GRE words."
        action={<Button onClick={startExtraBatch}>Start 5-Word Batch</Button>}
      />
    );
  }

  const progress = progressMap[word.id];
  const showBengali = settings.explanationLanguage === 'en-bn';

  const handleAssess = async (confidence: 1 | 2 | 3) => {
    const elapsed = Math.min(180000, Date.now() - cardStartedAt.current);
    // Lock sessionWords on first interaction so live DB updates don't mutate the batch
    if (!sessionWords) setSessionWords(activeBatch);
    await recordLearnIntroduction(word.id, confidence, elapsed);
    setCompletedCount((c) => c + 1);

    if (currentIndex + 1 >= activeBatch.length) {
      setSessionDone(true);
    } else {
      setCurrentIndex((i) => i + 1);
      setRevealStage(0);
      cardStartedAt.current = Date.now();
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Learn Mode · Progressive Reveal
          </p>
          <h1 className="mt-0.5 font-editorial text-2xl font-semibold">
            Word {currentIndex + 1} of {activeBatch.length}
          </h1>
        </div>
        <Badge tone="blue">{word.enhancement.category}</Badge>
      </div>

      <ProgressBar value={currentIndex} max={activeBatch.length} />

      <Card className="p-6 sm:p-8 space-y-6">
        {/* Headword Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-editorial text-4xl font-semibold tracking-tight sm:text-5xl">
                {word.original.word}
              </h2>
              <button
                type="button"
                onClick={() => speakWord(word.original.word)}
                aria-label={`Pronounce ${word.original.word}`}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:opacity-85 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              {word.original.partOfSpeechRaw}
              {settings.showPronunciation ? ` · ${word.enhancement.pronunciation}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void toggleBookmark(word.id)}
            aria-label={progress?.bookmarked ? 'Remove bookmark' : 'Bookmark word'}
            className="rounded-xl border border-[var(--border-subtle)] p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Bookmark
              className={cn(
                'h-4 w-4',
                progress?.bookmarked && 'fill-amber-500 text-amber-500'
              )}
            />
          </button>
        </div>

        {/* Stage 0: Active Recall Prompt before showing meaning */}
        {revealStage === 0 && (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center space-y-3">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Active Recall Check
            </p>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              Pause for 3 seconds: Do you recognize this word, its root, or its tone? Attempting recall before seeing the answer strengthens memory pathways.
            </p>
            <div className="pt-2">
              <Button size="lg" onClick={() => setRevealStage(1)}>
                <Eye className="h-4 w-4" />
                Reveal Meaning
              </Button>
            </div>
          </div>
        )}

        {/* Stage 1+: Core Meaning (Original Barron's + Simple English + Bengali) */}
        {revealStage >= 1 && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Original Barron&apos;s Definition
              </div>
              <p className="mt-1 text-base font-medium text-[var(--text-primary)]">
                {word.original.definition}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Simple Explanation
                </div>
                <p className="mt-1 text-sm leading-relaxed">
                  {word.enhancement.simpleExplanation}
                </p>
              </div>
              {showBengali && (
                <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Bengali Meaning (বাংলা অর্থ)
                  </div>
                  <p className="mt-1 font-bengali text-base font-medium">
                    {word.enhancement.bengaliMeaning}
                  </p>
                </div>
              )}
            </div>

            {revealStage === 1 && (
              <div className="flex justify-center pt-1">
                <Button variant="secondary" onClick={() => setRevealStage(2)}>
                  <Sparkles className="h-4 w-4" />
                  Show Examples, Synonyms &amp; Mnemonic
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Stage 2: Deep Context, Synonyms/Antonyms, Mnemonic, Self-Assessment */}
        {revealStage >= 2 && (
          <div className="space-y-5 border-t border-[var(--border-subtle)] pt-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Examples in Context
              </div>
              {word.enhancement.examples.map((ex, i) => (
                <p
                  key={i}
                  className="rounded-xl bg-[var(--bg-canvas)] px-4 py-3 font-editorial text-base leading-relaxed border border-[var(--border-subtle)]"
                >
                  “{ex}”
                </p>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Synonyms
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {word.enhancement.synonyms.map((s) => (
                    <Badge key={s} tone="emerald">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Antonyms
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {word.enhancement.antonyms.map((a) => (
                    <Badge key={a} tone="rose">
                      {a}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <Lightbulb className="h-3.5 w-3.5" />
                Mnemonic
              </div>
              <p className="mt-1 text-sm">{word.enhancement.mnemonic}</p>
            </div>

            {/* Self-Assessment */}
            <div className="border-t border-[var(--border-subtle)] pt-5">
              <p className="text-center text-xs font-medium text-[var(--text-secondary)]">
                How well do you feel you understand <strong className="text-[var(--text-primary)]">{word.original.word}</strong>?
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => void handleAssess(1)}
                  className="rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-left transition-colors hover:bg-rose-100/80 dark:border-rose-900/60 dark:bg-rose-950/30 cursor-pointer"
                >
                  <div className="text-sm font-semibold text-rose-800 dark:text-rose-300">
                    Unfamiliar
                  </div>
                  <div className="text-xs text-rose-700/80 dark:text-rose-400">
                    Review again in 10m
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => void handleAssess(2)}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-left transition-colors hover:bg-amber-100/80 dark:border-amber-900/60 dark:bg-amber-950/30 cursor-pointer"
                >
                  <div className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                    Getting It
                  </div>
                  <div className="text-xs text-amber-700/80 dark:text-amber-400">
                    Review again in 12h
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => void handleAssess(3)}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-left transition-colors hover:bg-emerald-100/80 dark:border-emerald-900/60 dark:bg-emerald-950/30 cursor-pointer"
                >
                  <div className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    Confident
                  </div>
                  <div className="text-xs text-emerald-700/80 dark:text-emerald-400">
                    First recall in 1 day
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
