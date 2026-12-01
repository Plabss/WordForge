'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Brain,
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

export function DashboardView() {
  const { words, progressMap, analytics, settings, ready } = useWordForge();

  const dueQueue = useMemo(
    () => buildDueReviewQueue(words, progressMap, new Date(), 5),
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
      <div className="space-y-4 animate-pulse">
        <div className="h-9 w-48 rounded-xl bg-[var(--bg-subtle)]" />
        <div className="h-36 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-[var(--bg-subtle)]" />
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-editorial text-2xl font-semibold tracking-tight sm:text-3xl">
          Dashboard
        </h1>
        <div className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-medium">
          <Flame className="h-3.5 w-3.5 text-amber-500" />
          <span>{analytics.streakDays}d streak</span>
        </div>
      </div>

      {/* Primary Action Card */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">
            Daily Goal · {analytics.todayNewWords}/{settings.dailyNewWordTarget} new
          </span>
          <span>{analytics.todayReviews} reviewed</span>
        </div>

        <ProgressBar value={dailyPct} />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1">
          <Link href="/review" className="w-full">
            <Button
              variant={counts.dueCount > 0 ? 'primary' : 'secondary'}
              size="lg"
              className="w-full justify-between"
            >
              <span className="flex items-center gap-2">
                <Brain className="h-4 w-4" />
                Review ({counts.dueCount})
              </span>
              <ArrowRight className="h-4 w-4 opacity-70" />
            </Button>
          </Link>

          <Link href="/learn" className="w-full">
            <Button
              variant={counts.dueCount === 0 ? 'primary' : 'secondary'}
              size="lg"
              className="w-full justify-between"
            >
              <span className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4" />
                Learn ({todayNewBatch.length})
              </span>
              <ArrowRight className="h-4 w-4 opacity-70" />
            </Button>
          </Link>

          <Link href="/practice" className="w-full">
            <Button variant="outline" size="lg" className="w-full justify-between">
              <span className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Practice
              </span>
              <ArrowRight className="h-4 w-4 opacity-70" />
            </Button>
          </Link>
        </div>
      </Card>

      {/* Compact 2x2 Mobile / 4-col Desktop Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Started</span>
            <Target className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-1.5 text-xl font-semibold">
            {counts.startedCount}
            <span className="text-xs font-normal text-[var(--text-muted)]">/{counts.total}</span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Mastered</span>
            <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1.5 text-xl font-semibold">
            {counts.masteredCount}
            <span className="ml-1 text-xs font-normal text-emerald-600 dark:text-emerald-400">
              {masteryPct}%
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Due</span>
            <Brain className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-1.5 text-xl font-semibold">{counts.dueCount}</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Accuracy</span>
            <TrendingUp className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
          </div>
          <div className="mt-1.5 text-xl font-semibold">
            {analytics.totalReviews > 0 ? `${analytics.overallAccuracyPercent}%` : '—'}
          </div>
        </Card>
      </div>

      {/* Review Queue & Next Words */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Due Queue</h2>
            <Link
              href="/review"
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Start →
            </Link>
          </div>

          {dueQueue.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--text-secondary)]">
              No cards due right now.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
              {dueQueue.map((word) => {
                const p = progressMap[word.id];
                return (
                  <li key={word.id} className="flex items-center justify-between py-2.5">
                    <Link
                      href={`/vocabulary/${word.slug}`}
                      className="font-editorial text-base font-semibold hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      {word.original.word}
                    </Link>
                    <div className="flex items-center gap-1.5">
                      {p && p.lapses > 0 && <Badge tone="rose">{p.lapses}× missed</Badge>}
                      <StatusBadge status={p?.status ?? 'new'} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {analytics.weakestCategories.length > 0 ? 'Focus Categories' : 'Up Next'}
            </h2>
            <Link
              href={analytics.weakestCategories.length > 0 ? '/progress' : '/vocabulary'}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              View all →
            </Link>
          </div>

          {analytics.weakestCategories.length > 0 ? (
            <div className="mt-3 space-y-3">
              {analytics.weakestCategories.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{cat.category}</span>
                    <span className="text-[var(--text-secondary)]">{cat.accuracyPercent}%</span>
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
            <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
              {todayNewBatch.slice(0, 5).map((word) => (
                <li key={word.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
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
                </li>
              ))}
            </ul>
          )}

          {counts.bookmarkedCount > 0 && (
            <Link
              href="/vocabulary?review=bookmarked"
              className="mt-4 flex items-center justify-between rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-medium"
            >
              <span className="flex items-center gap-2">
                <Bookmark className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {counts.bookmarkedCount} bookmarked
              </span>
              <span className="text-blue-600 dark:text-blue-400">Open →</span>
            </Link>
          )}
        </Card>
      </div>
    </div>
  );
}
