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
import { ALL_CATEGORIES } from '@/lib/constants';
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
const PAGE_SIZE = 30;

export function VocabularyLibrary() {
  const searchParams = useSearchParams();
  const { words, progressMap, settings, ready } = useWordForge();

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
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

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

  const displayedWords = useMemo(
    () => filteredWords.slice(0, visibleCount),
    [filteredWords, visibleCount]
  );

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
    setVisibleCount(PAGE_SIZE);
  };

  if (!ready) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-9 w-48 rounded-xl bg-[var(--bg-subtle)]" />
        <div className="h-24 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-[var(--bg-subtle)]" />
          ))}
        </div>
      </div>
    );
  }

  const showBengali = settings.explanationLanguage === 'en-bn';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold tracking-tight sm:text-3xl">
            Vocabulary
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {filteredWords.length} of {words.length} words
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowFilters((s) => !s)}
          aria-expanded={showFilters}
        >
          <Filter className="h-3.5 w-3.5" />
          Filters
        </Button>
      </div>

      {/* Search & Quick Filter Bar */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search word, meaning, synonym, বাংলা..."
              aria-label="Search vocabulary"
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['all', 'All'],
                ['due', 'Due'],
                ['bookmarked', 'Saved'],
                ['lapsed', 'Missed'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setReviewFilter(val);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={cn(
                  'h-11 shrink-0 rounded-xl border px-3.5 text-xs font-medium transition-colors cursor-pointer',
                  reviewFilter === val
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-blue-600 dark:bg-blue-600'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border-subtle)] pt-3 lg:grid-cols-4">
            <select
              aria-label="Learning Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as LearningStatus | 'all');
                setVisibleCount(PAGE_SIZE);
              }}
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            >
              <option value="all">All statuses</option>
              <option value="new">New</option>
              <option value="learning">Learning</option>
              <option value="review">Reviewing</option>
              <option value="mastered">Mastered</option>
            </select>

            <select
              aria-label="Difficulty"
              value={difficultyFilter}
              onChange={(e) => {
                setDifficultyFilter(e.target.value as DifficultyTier | 'all');
                setVisibleCount(PAGE_SIZE);
              }}
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            >
              <option value="all">All tiers</option>
              <option value="core">Core</option>
              <option value="challenging">Challenging</option>
              <option value="advanced">Advanced</option>
            </select>

            <select
              aria-label="Part of Speech"
              value={posFilter}
              onChange={(e) => {
                setPosFilter(e.target.value as PartOfSpeech | 'all');
                setVisibleCount(PAGE_SIZE);
              }}
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            >
              <option value="all">All POS</option>
              <option value="noun">Noun</option>
              <option value="verb">Verb</option>
              <option value="adjective">Adjective</option>
              <option value="adverb">Adverb</option>
            </select>

            <select
              aria-label="Category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as WordCategory | 'all');
                setVisibleCount(PAGE_SIZE);
              }}
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            >
              <option value="all">All categories</option>
              {ALL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Horizontal scrollable A-Z strip on mobile */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-[var(--border-subtle)] pt-2.5">
          <button
            type="button"
            onClick={() => {
              setLetter('ALL');
              setVisibleCount(PAGE_SIZE);
            }}
            className={cn(
              'h-8 shrink-0 rounded-md px-2.5 text-xs font-medium cursor-pointer',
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
              onClick={() => {
                setLetter(l);
                setVisibleCount(PAGE_SIZE);
              }}
              className={cn(
                'h-8 w-8 shrink-0 rounded-md text-xs font-medium cursor-pointer',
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
              className="ml-auto shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 cursor-pointer"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </Card>

      {/* Word Cards */}
      {filteredWords.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No matching words"
          description="Try a different search or clear filters."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {displayedWords.map((word) => {
              const p = progressMap[word.id];
              const status = p?.status ?? 'new';
              const due = isWordDue(p);

              return (
                <Card
                  key={word.id}
                  className="flex flex-col justify-between p-4 transition-colors hover:border-stone-300 dark:hover:border-slate-600"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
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
                            className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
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
                        className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Bookmark
                          className={cn(
                            'h-4 w-4',
                            p?.bookmarked && 'fill-amber-500 text-amber-500'
                          )}
                        />
                      </button>
                    </div>

                    <p className="mt-2 text-sm text-[var(--text-primary)]">
                      {word.original.definition}
                    </p>

                    {showBengali && (
                      <p className="mt-1 font-bengali text-sm text-[var(--text-secondary)]">
                        {word.enhancement.bengaliMeaning}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={status} />
                      {due && <Badge tone="rose">Due</Badge>}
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

          {visibleCount < filteredWords.length && (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                Load More ({filteredWords.length - visibleCount} remaining)
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
