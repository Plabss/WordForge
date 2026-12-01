'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  StatusBadge,
} from '@/components/ui/primitives';
import { buildDueReviewQueue, buildNewWordBatch } from '@/lib/sm2';
import { formatDurationMs } from '@/lib/utils';

export function DashboardView() {
  const { words, progressMap, analytics, settings, ready } = useWordForge();

  const dueQueue = useMemo(
    () => buildDueReviewQueue(words, progressMap, new Date(), 6),
    [words, progressMap]
  );

  const todayNewBatch = useMemo(
    () =>
      buildNewWordBatch(
        words,
        progressMap,
        settings.dailyNewWordTarget,
        analytics.todayNewWords
      ),
    [words, progressMap, settings.dailyNewWordTarget, analytics.todayNewWords]
  );

  if (!ready) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-[var(--bg-subtle)]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-[var(--bg-subtle)]" />
          ))}
        </div>
      </div>
    );
  }

  const { counts } = analytics;
  const dailyPct = Math.min(
    100,
    Math.round((analytics.todayNewWords / Math.max(1, settings.dailyNewWordTarget)) * 100)
  );
  const masteryPct = Math.round((counts.masteredCount / Math.max(1, counts.total)) * 100);
  const showBengali = settings.explanationLanguage === 'en-bn';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Barron&apos;s High-Frequency 333
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight sm:text-4xl">
            Today&apos;s Study Plan
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Balanced active recall: clear due reviews first, then learn up to{' '}
            {settings.dailyNewWordTarget} new words.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {counts.dueCount > 0 && (
            <Link href="/review">
              <Button variant="primary" size="md">
                <Brain className="h-4 w-4" />
                Review Due ({counts.dueCount})
              </Button>
            </Link>
          )}
          <Link href="/learn">
            <Button variant={counts.dueCount > 0 ? 'secondary' : 'primary'} size="md">
              <GraduationCap className="h-4 w-4" />
              Learn New ({todayNewBatch.length})
            </Button>
          </Link>
          <Link href="/practice">
            <Button variant="outline" size="md">
              <BookOpen className="h-4 w-4" />
              Practice
            </Button>
          </Link>
        </div>
      </div>

      {/* Balanced Daily Session Hero */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <Badge tone="blue">Daily Target</Badge>
              <span className="text-xs text-[var(--text-muted)]">
                {analytics.todayNewWords} of {settings.dailyNewWordTarget} new words learned today
              </span>
            </div>
            <h2 className="text-lg font-semibold">
              {counts.dueCount > 0
                ? `You have ${counts.dueCount} due ${counts.dueCount === 1 ? 'word' : 'words'} waiting for spaced review.`
                : todayNewBatch.length > 0
                ? `All caught up on reviews! Ready for ${todayNewBatch.length} fresh GRE words.`
                : 'Daily goal complete! Reinforce with a mixed GRE practice quiz.'}
            </h2>
            <div className="pt-1">
              <ProgressBar value={dailyPct} />
            </div>
            <div className="flex flex-wrap gap-4 pt-1 text-xs text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {analytics.todayReviews} reviews today
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                {formatDurationMs(analytics.todayStudyTimeMs)} studied today
              </span>
              <span className="flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                {analytics.streakDays}-day streak
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row md:flex-col md:min-w-44">
            <Link href={counts.dueCount > 0 ? '/review' : '/learn'} className="w-full">
              <Button className="w-full" size="lg">
                {counts.dueCount > 0 ? 'Start Review Session' : 'Start Learn Session'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/practice" className="w-full">
              <Button variant="secondary" className="w-full" size="md">
                Quick 10-Word Quiz
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Core Metric Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Total Vocabulary</span>
            <Target className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight">{counts.startedCount}</span>
            <span className="text-sm text-[var(--text-muted)]">/ {counts.total} started</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {counts.newCount} unseen · {counts.bookmarkedCount} bookmarked
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Mastered Words</span>
            <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight">{counts.masteredCount}</span>
            <span className="text-sm text-emerald-600 dark:text-emerald-400">({masteryPct}%)</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {counts.learningCount} learning · {counts.reviewCount} reviewing
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Due for Review</span>
            <Brain className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight">{counts.dueCount}</span>
            <span className="text-sm text-[var(--text-muted)]">cards</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Prioritized by lapses &amp; overdue time
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Recall Accuracy</span>
            <TrendingUp className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight">
              {analytics.totalReviews > 0 ? `${analytics.overallAccuracyPercent}%` : '—'}
            </span>
            <span className="text-sm text-[var(--text-muted)]">
              {analytics.totalReviews} reviews
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            7-day accuracy: {analytics.weeklyAccuracyPercent > 0 ? `${analytics.weeklyAccuracyPercent}%` : 'Not enough data'}
          </p>
        </Card>
      </div>

      {/* Two-Column Lower Section: Review Queue + Weakest Categories */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Review Queue Preview */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Review Queue</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Forgotten and overdue words appear first
              </p>
            </div>
            <Link
              href="/review"
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Open Flashcards →
            </Link>
          </div>

          {dueQueue.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center">
              <p className="text-sm font-medium">No cards due right now</p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Introduce new words in Learn mode and they will enter your SM-2 review schedule automatically.
              </p>
              <Link href="/learn" className="mt-4 inline-block">
                <Button size="sm" variant="secondary">
                  Learn {Math.min(5, todayNewBatch.length || 5)} New Words
                </Button>
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
              {dueQueue.map((word) => {
                const p = progressMap[word.id];
                return (
                  <li key={word.id} className="flex items-center justify-between py-3">
                    <div className="min-w-0 pr-3">
                      <Link
                        href={`/vocabulary/${word.slug}`}
                        className="font-editorial text-base font-semibold hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        {word.original.word}
                      </Link>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {word.original.partOfSpeechRaw} · {word.enhancement.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {p && p.lapses > 0 && (
                        <Badge tone="rose">{p.lapses} {p.lapses === 1 ? 'lapse' : 'lapses'}</Badge>
                      )}
                      <StatusBadge status={p?.status ?? 'new'} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Weakest Categories & Next New Words */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">
                {analytics.weakestCategories.length > 0
                  ? 'Weakest Categories'
                  : 'Up Next in Your Learn Batch'}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {analytics.weakestCategories.length > 0
                  ? 'Categories with lowest recall accuracy or highest lapses'
                  : 'Interleaved across semantic themes for stronger retention'}
              </p>
            </div>
            <Link
              href={analytics.weakestCategories.length > 0 ? '/progress' : '/vocabulary'}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              {analytics.weakestCategories.length > 0 ? 'Full Analytics →' : 'Browse All 333 →'}
            </Link>
          </div>

          {analytics.weakestCategories.length > 0 ? (
            <div className="mt-4 space-y-4">
              {analytics.weakestCategories.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{cat.category}</span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {cat.accuracyPercent}% accuracy · {cat.totalLapses} lapses
                    </span>
                  </div>
                  <ProgressBar
                    value={cat.accuracyPercent}
                    barClassName={
                      cat.accuracyPercent < 65
                        ? 'bg-rose-500'
                        : cat.accuracyPercent < 80
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
              {todayNewBatch.slice(0, 5).map((word) => (
                <li key={word.id} className="flex items-center justify-between py-3">
                  <div className="min-w-0 pr-3">
                    <Link
                      href={`/vocabulary/${word.slug}`}
                      className="font-editorial text-base font-semibold hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      {word.original.word}
                    </Link>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      {showBengali ? (
                        <span className="font-bengali">{word.enhancement.bengaliMeaning}</span>
                      ) : (
                        word.original.definition
                      )}
                    </p>
                  </div>
                  <Badge tone="neutral">{word.enhancement.category}</Badge>
                </li>
              ))}
            </ul>
          )}

          {counts.bookmarkedCount > 0 && (
            <div className="mt-5 flex items-center justify-between rounded-xl bg-[var(--bg-subtle)] px-4 py-3 text-xs">
              <span className="flex items-center gap-2 font-medium">
                <Bookmark className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                {counts.bookmarkedCount} bookmarked words saved
              </span>
              <Link href="/vocabulary?review=bookmarked" className="text-blue-600 dark:text-blue-400 hover:underline">
                View list
              </Link>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
