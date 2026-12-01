'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BarChart3,
  Clock,
  Flame,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  StatusBadge,
} from '@/components/ui/primitives';
import { formatDurationMs } from '@/lib/utils';

const MASTERY_COLORS = ['#94a3b8', '#f59e0b', '#3b82f6', '#10b981'];

export function ProgressAnalyticsView() {
  const { analytics, settings, resolvedTheme } = useWordForge();
  const { counts } = analytics;

  const masteryData = [
    { name: 'New', value: counts.newCount },
    { name: 'Learning', value: counts.learningCount },
    { name: 'Reviewing', value: counts.reviewCount },
    { name: 'Mastered', value: counts.masteredCount },
  ];

  const axisColor = resolvedTheme === 'dark' ? '#94a3b8' : '#64748b';
  const gridColor = resolvedTheme === 'dark' ? '#1e293b' : '#e7e5e4';
  const showBengali = settings.explanationLanguage === 'en-bn';

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Learning Science Telemetry
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight">
            Progress &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track retention, recall accuracy, study time, and words that need extra reinforcement.
          </p>
        </div>

        <Link href="/review">
          <Button variant="primary" size="md">
            Review Due ({counts.dueCount})
          </Button>
        </Link>
      </div>

      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Overall Accuracy</span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">
            {analytics.totalReviews > 0 ? `${analytics.overallAccuracyPercent}%` : '—'}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            7-day: {analytics.weeklyAccuracyPercent > 0 ? `${analytics.weeklyAccuracyPercent}%` : '—'} · {analytics.totalReviews} reviews
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Study Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">
            {analytics.streakDays} {analytics.streakDays === 1 ? 'day' : 'days'}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Today: {analytics.todayNewWords} new · {analytics.todayReviews} reviews
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Total Study Time</span>
            <Clock className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">
            {formatDurationMs(analytics.totalStudyTimeMs)}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Today: {formatDurationMs(analytics.todayStudyTimeMs)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Mastery Rate</span>
            <Sparkles className="h-4 w-4 text-violet-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">
            {counts.masteredCount} / {counts.total}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Requires 4+ recalls &amp; 21d+ interval
          </p>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* 14-Day Activity Chart */}
        <Card className="p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">14-Day Study Activity</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Daily reviews completed and new words introduced
              </p>
            </div>
            <BarChart3 className="h-4 w-4 text-[var(--text-muted)]" />
          </div>

          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.last14Days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: `1px solid ${gridColor}`,
                    backgroundColor: resolvedTheme === 'dark' ? '#131822' : '#ffffff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="reviews" name="Reviews" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="newWords" name="New Words" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Mastery Distribution */}
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Mastery Distribution</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Breakdown of all {counts.total} Barron&apos;s words
          </p>

          <div className="mt-4 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={masteryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={2}
                >
                  {masteryData.map((entry, idx) => (
                    <Cell key={entry.name} fill={MASTERY_COLORS[idx]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {masteryData.map((item, idx) => (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: MASTERY_COLORS[idx] }}
                  />
                  {item.name}
                </span>
                <span className="font-semibold">{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Repeatedly Forgotten Words (Leeches) & Category Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Words Repeatedly Forgotten</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Words with lapses are automatically prioritized in review sessions
              </p>
            </div>
            <AlertCircle className="h-4 w-4 text-rose-500" />
          </div>

          {analytics.leeches.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-secondary)]">
              No lapsed words recorded yet. As you review flashcards, any words you miss will be tracked here for targeted reinforcement.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
              {analytics.leeches.map((item) => (
                <li key={item.word.id} className="flex items-center justify-between py-3">
                  <div className="min-w-0 pr-3">
                    <Link
                      href={`/vocabulary/${item.word.slug}`}
                      className="font-editorial text-base font-semibold hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      {item.word.original.word}
                    </Link>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      {showBengali ? (
                        <span className="font-bengali">{item.word.enhancement.bengaliMeaning}</span>
                      ) : (
                        item.word.original.definition
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone="rose">{item.progress.lapses} lapses</Badge>
                    <StatusBadge status={item.progress.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Category Coverage</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Progress across all 12 semantic GRE categories
          </p>

          <div className="mt-4 space-y-3.5 max-h-80 overflow-y-auto pr-1">
            {analytics.allCategories.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{cat.category}</span>
                  <span className="text-[var(--text-secondary)]">
                    {cat.studiedWords}/{cat.totalWords} studied
                    {cat.totalReviews > 0 ? ` · ${cat.accuracyPercent}% acc` : ''}
                  </span>
                </div>
                <ProgressBar value={cat.studiedWords} max={cat.totalWords} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Practice Quizzes */}
      {analytics.recentQuizzes.length > 0 && (
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Recent Practice Quizzes</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="pb-2 font-medium">Mode</th>
                  <th className="pb-2 font-medium">Score</th>
                  <th className="pb-2 font-medium">Accuracy</th>
                  <th className="pb-2 font-medium">Duration</th>
                  <th className="pb-2 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {analytics.recentQuizzes.map((q) => (
                  <tr key={q.id}>
                    <td className="py-2.5 font-medium capitalize">{q.mode.replace(/-/g, ' ')}</td>
                    <td className="py-2.5">
                      {q.correctCount} / {q.totalQuestions}
                    </td>
                    <td className="py-2.5">
                      <Badge tone={q.accuracyPercent >= 80 ? 'emerald' : q.accuracyPercent >= 60 ? 'amber' : 'rose'}>
                        {q.accuracyPercent}%
                      </Badge>
                    </td>
                    <td className="py-2.5 text-[var(--text-secondary)]">
                      {formatDurationMs(q.durationMs)}
                    </td>
                    <td className="py-2.5 text-[var(--text-secondary)]">
                      {new Date(q.completedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
