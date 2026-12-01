'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import {
  Badge,
  Button,
  Card,
  ProgressBar,
} from '@/components/ui/primitives';
import { recordReviewRating, saveQuizAttempt } from '@/lib/db';
import { generatePracticeQuiz } from '@/lib/quiz-engine';
import { cn, formatDurationMs, generateId } from '@/lib/utils';
import type {
  PracticeMode,
  QuizAttempt,
  QuizQuestion,
  QuizQuestionResult,
} from '@/types/vocab';

const PRACTICE_MODES: Array<{
  id: PracticeMode;
  title: string;
  description: string;
  tag: string;
}> = [
  {
    id: 'mixed-gre',
    title: 'Mixed GRE Vocabulary Test',
    description: 'Interleaves definitions, synonyms, fill-in-the-blank, and context questions.',
    tag: 'Recommended',
  },
  {
    id: 'mcq-definition',
    title: 'Multiple-Choice Definition',
    description: 'Match each GRE headword to its exact Barron’s definition.',
    tag: 'Core',
  },
  {
    id: 'word-to-meaning',
    title: 'Word-to-Meaning Recall',
    description: 'Retrieve the plain-English meaning of a given GRE word.',
    tag: 'Recall',
  },
  {
    id: 'meaning-to-word',
    title: 'Meaning-to-Word Identification',
    description: 'Identify the exact Barron’s word from its definition.',
    tag: 'Reverse',
  },
  {
    id: 'synonym-antonym',
    title: 'Synonym & Antonym Challenge',
    description: 'Train GRE Sentence Equivalence instincts with precise pairs.',
    tag: 'GRE Verbal',
  },
  {
    id: 'fill-in-blank',
    title: 'Fill-in-the-Blank',
    description: 'Complete natural sentences with the most fitting word.',
    tag: 'Context',
  },
  {
    id: 'sentence-completion',
    title: 'GRE Sentence Completion',
    description: 'Select the precise vocabulary word that fits logical context clues.',
    tag: 'GRE Verbal',
  },
  {
    id: 'contextual-usage',
    title: 'Contextual Usage',
    description: 'Interpret how a GRE word functions inside a full sentence.',
    tag: 'Reading',
  },
];

export function PracticeHubView() {
  const { words, wordById, progressMap, settings } = useWordForge();

  const [selectedMode, setSelectedMode] = useState<PracticeMode>('mixed-gre');
  const [scope, setScope] = useState<'all' | 'studied' | 'weak' | 'bookmarked'>('all');
  const [questionCount, setQuestionCount] = useState<number>(10);

  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [results, setResults] = useState<QuizQuestionResult[]>([]);
  const [completedAttempt, setCompletedAttempt] = useState<QuizAttempt | null>(null);

  const quizStartedAt = useRef<number>(Date.now());
  const questionStartedAt = useRef<number>(Date.now());

  const showBengali = settings.explanationLanguage === 'en-bn';

  const startQuiz = () => {
    const generated = generatePracticeQuiz(words, progressMap, {
      mode: selectedMode,
      count: questionCount,
      scope,
    });
    setQuestions(generated);
    setIndex(0);
    setSelectedOption(null);
    setResults([]);
    setCompletedAttempt(null);
    quizStartedAt.current = Date.now();
    questionStartedAt.current = Date.now();
  };

  const handleSelectOption = async (option: string) => {
    if (!questions || selectedOption !== null) return;
    const q = questions[index];
    const isCorrect = option === q.correctAnswer;
    const responseTimeMs = Math.min(180000, Date.now() - questionStartedAt.current);

    setSelectedOption(option);

    const result: QuizQuestionResult = {
      questionId: q.id,
      wordId: q.wordId,
      mode: q.mode,
      selectedAnswer: option,
      correctAnswer: q.correctAnswer,
      isCorrect,
      responseTimeMs,
    };

    setResults((prev) => [...prev, result]);

    // Feed practice performance gently into SM-2 if the word is already in the learner's deck
    if (progressMap[q.wordId] && progressMap[q.wordId].status !== 'new') {
      await recordReviewRating(q.wordId, isCorrect ? 'good' : 'again', {
        responseTimeMs,
        mode: 'practice',
      });
    }
  };

  const handleNext = async () => {
    if (!questions) return;
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
      setSelectedOption(null);
      questionStartedAt.current = Date.now();
    } else {
      const now = new Date();
      const correctCount = results.filter((r) => r.isCorrect).length;
      const attempt: QuizAttempt = {
        id: generateId('quiz'),
        mode: selectedMode,
        startedAt: new Date(quizStartedAt.current).toISOString(),
        completedAt: now.toISOString(),
        totalQuestions: questions.length,
        correctCount,
        accuracyPercent: Math.round((correctCount / Math.max(1, questions.length)) * 100),
        durationMs: Math.max(1000, Date.now() - quizStartedAt.current),
        results,
      };
      await saveQuizAttempt(attempt, now);
      setCompletedAttempt(attempt);
    }
  };

  // Completed Summary View
  if (completedAttempt && questions) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Card className="p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <Sparkles className="h-7 w-7" />
          </div>
          <p className="mt-3 text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Practice Complete
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-semibold">
            {completedAttempt.correctCount} / {completedAttempt.totalQuestions} Correct ({completedAttempt.accuracyPercent}%)
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Completed in {formatDurationMs(completedAttempt.durationMs)} · Results saved to your analytics history.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={startQuiz}>
              <RotateCcw className="h-4 w-4" />
              Practice Again
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                setQuestions(null);
                setCompletedAttempt(null);
              }}
            >
              Choose Another Mode
            </Button>
          </div>
        </Card>

        {/* Detailed Question Explanations */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Detailed Review &amp; Explanations</h2>
          {completedAttempt.results.map((r, i) => {
            const q = questions[i];
            const word = wordById[r.wordId];
            return (
              <Card key={r.questionId} className="p-4 sm:p-5 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {r.isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                    )}
                    <Link
                      href={word ? `/vocabulary/${word.slug}` : '/vocabulary'}
                      className="font-editorial text-lg font-semibold hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      {word?.original.word}
                    </Link>
                    <Badge tone="neutral">{r.mode}</Badge>
                  </div>
                  <Badge tone={r.isCorrect ? 'emerald' : 'rose'}>
                    {r.isCorrect ? 'Correct' : 'Missed'}
                  </Badge>
                </div>

                {!r.isCorrect && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    Your answer: <span className="line-through">{r.selectedAnswer}</span> · Correct:{' '}
                    <strong>{r.correctAnswer}</strong>
                  </p>
                )}

                <p className="text-sm text-[var(--text-secondary)]">{q?.explanation}</p>
                {showBengali && q?.bengaliHint && (
                  <p className="font-bengali text-xs text-[var(--text-muted)]">
                    বাংলা: {q.bengaliHint}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  // Active Quiz Question View
  if (questions && questions.length > 0) {
    const q = questions[index];
    const word = wordById[q.wordId];
    const answered = selectedOption !== null;
    const isCorrect = selectedOption === q.correctAnswer;

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Question {index + 1} of {questions.length}
            </p>
            <h1 className="mt-0.5 text-lg font-semibold capitalize">
              {q.mode.replace(/-/g, ' ')}
            </h1>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuestions(null);
              setSelectedOption(null);
            }}
          >
            Exit Quiz
          </Button>
        </div>

        <ProgressBar value={index + (answered ? 1 : 0)} max={questions.length} />

        <Card className="p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <h2 className="text-lg font-semibold leading-snug">{q.prompt}</h2>
            {q.contextSentence && (
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 font-editorial text-lg leading-relaxed">
                “{q.contextSentence}”
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            {q.options.map((opt, idx) => {
              const isSelected = selectedOption === opt;
              const isRightOption = opt === q.correctAnswer;
              let style =
                'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]';
              if (answered) {
                if (isRightOption) {
                  style =
                    'border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200';
                } else if (isSelected && !isRightOption) {
                  style =
                    'border-rose-500 bg-rose-50 text-rose-950 dark:bg-rose-950/40 dark:text-rose-200';
                } else {
                  style = 'border-[var(--border-subtle)] opacity-60';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={answered}
                  onClick={() => void handleSelectOption(opt)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border p-4 text-left text-sm transition-colors cursor-pointer disabled:cursor-default',
                    style
                  )}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/20 text-xs font-semibold">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="leading-relaxed">{opt}</span>
                </button>
              );
            })}
          </div>

          {answered && (
            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
              <div
                className={cn(
                  'rounded-xl p-4 text-sm',
                  isCorrect
                    ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                )}
              >
                <div className="font-semibold">
                  {isCorrect ? 'Correct!' : `Not quite — the answer is "${q.correctAnswer}".`}
                </div>
                <p className="mt-1.5 leading-relaxed">{q.explanation}</p>
                {showBengali && (
                  <p className="mt-1.5 font-bengali text-sm">
                    <strong>বাংলা অর্থ:</strong> {q.bengaliHint}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/30">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300 mr-1.5">
                  <Lightbulb className="h-3.5 w-3.5" /> Mnemonic:
                </span>
                {q.mnemonic}
              </div>

              <div className="flex items-center justify-between">
                {word && (
                  <Link
                    href={`/vocabulary/${word.slug}`}
                    target="_blank"
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Open full card for {word.original.word} ↗
                  </Link>
                )}
                <Button onClick={() => void handleNext()}>
                  {index + 1 < questions.length ? 'Next Question' : 'View Results'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // Practice Setup Hub
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Interleaved Active Testing
        </p>
        <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight">
          Practice Modes
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Choose a targeted drill or a mixed GRE-style test. Every question provides immediate explanations and Bengali context.
        </p>
      </div>

      {/* Mode Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        {PRACTICE_MODES.map((m) => {
          const active = selectedMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMode(m.id)}
              className={cn(
                'rounded-2xl border p-4 sm:p-5 text-left transition-all cursor-pointer',
                active
                  ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600 dark:border-blue-500 dark:bg-blue-950/30'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-stone-300 dark:hover:border-slate-600'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{m.title}</span>
                <Badge tone={active ? 'blue' : 'neutral'}>{m.tag}</Badge>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {m.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Session Configuration */}
      <Card className="p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 items-end">
          <label className="space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Word Pool</span>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as typeof scope)}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="all">All 333 Barron&apos;s Words</option>
              <option value="studied">Studied Words Only</option>
              <option value="weak">Weak &amp; Lapsed Words</option>
              <option value="bookmarked">Bookmarked Words</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Number of Questions</span>
            <select
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value={5}>5 Questions (Quick)</option>
              <option value={10}>10 Questions (Standard)</option>
              <option value={15}>15 Questions (Focused)</option>
              <option value={20}>20 Questions (GRE Sprint)</option>
            </select>
          </label>

          <Button size="lg" className="w-full" onClick={startQuiz}>
            <Play className="h-4 w-4" />
            Start Practice Session
          </Button>
        </div>
      </Card>
    </div>
  );
}
