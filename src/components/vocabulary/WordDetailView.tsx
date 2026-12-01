'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookMarked,
  Check,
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
  StatusBadge,
} from '@/components/ui/primitives';
import { saveUserNote, toggleBookmark } from '@/lib/db';
import { cn, formatInterval, speakWord } from '@/lib/utils';

export function WordDetailView({ slug }: { slug: string }) {
  const { wordBySlug, progressMap, settings } = useWordForge();
  const word = wordBySlug[slug];
  const progress = word ? progressMap[word.id] : undefined;

  const [note, setNote] = useState(progress?.userNote ?? '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNote(progress?.userNote ?? '');
  }, [progress?.userNote]);

  if (!word) {
    return (
      <EmptyState
        icon={<BookMarked className="h-5 w-5" />}
        title="Word not found"
        description="This entry does not exist in the current Barron's 333 lexicon."
        action={
          <Link href="/vocabulary">
            <Button variant="secondary">Back to Vocabulary Library</Button>
          </Link>
        }
      />
    );
  }

  const handleSaveNote = async () => {
    await saveUserNote(word.id, note);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const showBengali = settings.explanationLanguage === 'en-bn';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/vocabulary"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Library
        </Link>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void toggleBookmark(word.id)}
        >
          <Bookmark
            className={cn(
              'h-3.5 w-3.5',
              progress?.bookmarked && 'fill-amber-500 text-amber-500'
            )}
          />
          {progress?.bookmarked ? 'Bookmarked' : 'Bookmark'}
        </Button>
      </div>

      {/* Headword & Original Barron's Source Card */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">#{word.original.index} of 333</Badge>
          <StatusBadge status={progress?.status ?? 'new'} />
          <Badge tone="blue">{word.enhancement.category}</Badge>
          <Badge tone="violet">{word.enhancement.difficulty}</Badge>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="font-editorial text-4xl font-semibold tracking-tight sm:text-5xl">
            {word.original.word}
          </h1>
          <button
            type="button"
            onClick={() => speakWord(word.original.word)}
            aria-label={`Pronounce ${word.original.word}`}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:opacity-85 cursor-pointer"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          {word.original.partOfSpeechRaw} · {word.enhancement.pronunciation}
        </p>

        {/* Explicitly Labeled Original Barron's Definition */}
        <div className="mt-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Original Source · {word.original.sourceLabel}
          </div>
          <p className="mt-1.5 text-base font-medium text-[var(--text-primary)]">
            {word.original.definition}
          </p>
        </div>
      </Card>

      {/* Explicitly Labeled Supplementary Learning Enhancements */}
      <Card className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          <Sparkles className="h-3.5 w-3.5" />
          Supplementary Learning Enhancements
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Simple English Explanation
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-primary)]">
              {word.enhancement.simpleExplanation}
            </p>
          </div>

          {showBengali && (
            <div className="space-y-1.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Bengali Meaning (বাংলা অর্থ)
              </h2>
              <p className="font-bengali text-base font-medium text-[var(--text-primary)]">
                {word.enhancement.bengaliMeaning}
              </p>
            </div>
          )}
        </div>

        {/* Example Sentences */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Contextual Examples
          </h2>
          <ul className="space-y-2.5">
            {word.enhancement.examples.map((ex, i) => (
              <li
                key={i}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 font-editorial text-base leading-relaxed"
              >
                “{ex}”
              </li>
            ))}
          </ul>
        </div>

        {/* Synonyms & Antonyms */}
        <div className="grid gap-5 border-t border-[var(--border-subtle)] pt-5 sm:grid-cols-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Synonyms
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {word.enhancement.synonyms.map((s) => (
                <Badge key={s} tone="emerald">
                  {s}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Antonyms
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {word.enhancement.antonyms.map((a) => (
                <Badge key={a} tone="rose">
                  {a}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* Mnemonic & Etymology */}
        <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-5 md:grid-cols-2">
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              <Lightbulb className="h-3.5 w-3.5" />
              Memory Hook (Mnemonic)
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
              {word.enhancement.mnemonic}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Usage Note {word.enhancement.etymology ? '& Etymology' : ''}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
              {word.enhancement.usageNotes}
            </p>
            {word.enhancement.etymology && (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                <strong>Origin:</strong> {word.enhancement.etymology}
              </p>
            )}
          </div>
        </div>

        {word.enhancement.commonlyConfusedWith && word.enhancement.commonlyConfusedWith.length > 0 && (
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/60 p-4 dark:border-rose-900/50 dark:bg-rose-950/25">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Commonly Confused With
            </div>
            <ul className="mt-1.5 list-disc pl-5 text-sm text-[var(--text-primary)]">
              {word.enhancement.commonlyConfusedWith.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* Personal Note & Spaced Repetition Telemetry */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Personal Study Note</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Add your own association, story, or Bengali reminder.
          </p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Write a personal memory cue..."
            className="mt-3 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm outline-none focus:border-blue-500"
          />
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {savedNotice && (
                <span className="inline-flex items-center gap-1">
                  <Check className="h-3.5 w-3.5" /> Saved locally
                </span>
              )}
            </span>
            <Button size="sm" onClick={() => void handleSaveNote()}>
              Save Note
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">Spaced Repetition Status</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[var(--text-muted)]">Current Interval</dt>
              <dd className="mt-1 text-base font-semibold">
                {progress ? formatInterval(progress.intervalDays) : 'Not started'}
              </dd>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[var(--text-muted)]">Ease Factor</dt>
              <dd className="mt-1 text-base font-semibold">
                {progress ? progress.easeFactor.toFixed(2) : '2.50'}
              </dd>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[var(--text-muted)]">Total Reviews / Lapses</dt>
              <dd className="mt-1 text-base font-semibold">
                {progress ? `${progress.totalReviews} / ${progress.lapses}` : '0 / 0'}
              </dd>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
              <dt className="text-[var(--text-muted)]">Next Review</dt>
              <dd className="mt-1 text-sm font-semibold">
                {progress?.nextReviewAt
                  ? new Date(progress.nextReviewAt).toLocaleDateString()
                  : 'Unscheduled'}
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
