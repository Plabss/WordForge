'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Bookmark,
  BookOpen,
  Filter,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { ALL_CATEGORIES } from '@/data';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  StatusBadge,
} from '@/components/ui/primitives';
import { toggleBookmark } from '@/lib/db';
import { isWordDue } from '@/lib/sm2';
import { cn, speakWord } from '@/lib/utils';
import type {
  DifficultyTier,
  LearningStatus,
  PartOfSpeech,
  WordCategory,
} from '@/types/vocab';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function VocabularyLibrary() {
  const searchParams = useSearchParams();
  const { words, progressMap, settings } = useWordForge();

  const [query, setQuery] = useState('');
  const [letter, setLetter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<LearningStatus | 'all'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyTier | 'all'>('all');
  const [posFilter, setPosFilter] = useState<PartOfSpeech | 'all'>('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'due' | 'bookmarked' | 'lapsed'>(
    (searchParams.get('review') as 'all' | 'due' | 'bookmarked' | 'lapsed') || 'all'
  );
  const [categoryFilter, setCategoryFilter] = useState<WordCategory | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);

  const availableLetters = useMemo(() => {
    const set = new Set(words.map((w) => w.original.word[0].toUpperCase()));
    return ALPHABET.filter((l) => set.has(l));
  }, [words]);

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();

    return words.filter((w) => {
      const p = progressMap[w.id];
      const status: LearningStatus = p?.status ?? 'new';

      if (letter !== 'ALL' && w.original.word[0].toUpperCase() !== letter) return false;
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (difficultyFilter !== 'all' && w.enhancement.difficulty !== difficultyFilter) return false;
      if (posFilter !== 'all' && !w.enhancement.partsOfSpeech.includes(posFilter)) return false;
      if (categoryFilter !== 'all' && w.enhancement.category !== categoryFilter) return false;

      if (reviewFilter === 'due' && !isWordDue(p, now)) return false;
      if (reviewFilter === 'bookmarked' && !p?.bookmarked) return false;
      if (reviewFilter === 'lapsed' && (!p || p.lapses === 0)) return false;

      if (q) {
        const haystack = [
          w.original.word,
          w.original.definition,
          w.enhancement.simpleExplanation,
          w.enhancement.bengaliMeaning,
          ...w.enhancement.synonyms,
          ...w.enhancement.antonyms,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    words,
    progressMap,
    query,
    letter,
    statusFilter,
    difficultyFilter,
    posFilter,
    reviewFilter,
    categoryFilter,
  ]);

  const hasActiveFilters =
    letter !== 'ALL' ||
    statusFilter !== 'all' ||
    difficultyFilter !== 'all' ||
    posFilter !== 'all' ||
    reviewFilter !== 'all' ||
    categoryFilter !== 'all' ||
    query.trim().length > 0;

  const clearFilters = () => {
    setQuery('');
    setLetter('ALL');
    setStatusFilter('all');
    setDifficultyFilter('all');
    setPosFilter('all');
    setReviewFilter('all');
    setCategoryFilter('all');
  };

  const showBengali = settings.explanationLanguage === 'en-bn';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Complete Lexicon
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight">
            Vocabulary Library
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Showing {filteredWords.length} of {words.length} Barron&apos;s GRE High-Frequency words.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowFilters((s) => !s)}
          aria-expanded={showFilters}
        >
          <Filter className="h-3.5 w-3.5" />
          {showFilters ? 'Hide Filters' : 'Filters'}
        </Button>
      </div>

      {/* Search & Quick Filter Bar */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search word, English definition, synonym, or বাংলা অর্থ..."
              aria-label="Search vocabulary"
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['due', 'Due'],
                ['bookmarked', 'Bookmarked'],
                ['lapsed', 'Needs Work'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setReviewFilter(val)}
                className={cn(
                  'h-10 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer',
                  reviewFilter === val
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-blue-600 dark:bg-blue-600'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Expandable Filter Controls */}
        {showFilters && (
          <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>Learning Status</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as LearningStatus | 'all')}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
              >
                <option value="all">All statuses</option>
                <option value="new">New</option>
                <option value="learning">Learning</option>
                <option value="review">Reviewing</option>
                <option value="mastered">Mastered</option>
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>Difficulty</span>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value as DifficultyTier | 'all')}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
              >
                <option value="all">All tiers</option>
                <option value="core">Core</option>
                <option value="challenging">Challenging</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>Part of Speech</span>
              <select
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value as PartOfSpeech | 'all')}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
              >
                <option value="all">All parts of speech</option>
                <option value="noun">Noun</option>
                <option value="verb">Verb</option>
                <option value="adjective">Adjective</option>
                <option value="adverb">Adverb</option>
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>Category</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as WordCategory | 'all')}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
              >
                <option value="all">All categories</option>
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* Alphabetical Jump Strip */}
        <div className="flex flex-wrap items-center gap-1 border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            onClick={() => setLetter('ALL')}
            className={cn(
              'h-7 rounded-md px-2 text-xs font-medium cursor-pointer',
              letter === 'ALL'
                ? 'bg-slate-900 text-white dark:bg-blue-600'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            )}
          >
            All
          </button>
          {availableLetters.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLetter(l)}
              className={cn(
                'h-7 w-7 rounded-md text-xs font-medium cursor-pointer',
                letter === l
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              )}
            >
              {l}
            </button>
          ))}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </Card>

      {/* Word Cards Grid */}
      {filteredWords.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No matching words found"
          description="Try broadening your search query or clearing one of the active filters."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear All Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {filteredWords.map((word) => {
            const p = progressMap[word.id];
            const status = p?.status ?? 'new';
            const due = isWordDue(p);

            return (
              <Card
                key={word.id}
                className="flex flex-col justify-between p-4 sm:p-5 transition-colors hover:border-stone-300 dark:hover:border-slate-600"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/vocabulary/${word.slug}`}
                          className="font-editorial text-xl font-semibold hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {word.original.word}
                        </Link>
                        <button
                          type="button"
                          onClick={() => speakWord(word.original.word)}
                          aria-label={`Pronounce ${word.original.word}`}
                          className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {word.original.partOfSpeechRaw}
                        {settings.showPronunciation ? ` · ${word.enhancement.pronunciation}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void toggleBookmark(word.id)}
                      aria-label={p?.bookmarked ? 'Remove bookmark' : 'Bookmark word'}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <Bookmark
                        className={cn(
                          'h-4 w-4',
                          p?.bookmarked && 'fill-amber-500 text-amber-500'
                        )}
                      />
                    </button>
                  </div>

                  <p className="mt-2.5 text-sm text-[var(--text-primary)]">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)] mr-1.5">
                      Barron&apos;s:
                    </span>
                    {word.original.definition}
                  </p>

                  {showBengali && (
                    <p className="mt-1.5 font-bengali text-sm text-[var(--text-secondary)]">
                      {word.enhancement.bengaliMeaning}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={status} />
                    {due && <Badge tone="rose">Due</Badge>}
                    <Badge tone="neutral">{word.enhancement.difficulty}</Badge>
                  </div>
                  <Link
                    href={`/vocabulary/${word.slug}`}
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Details →
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
