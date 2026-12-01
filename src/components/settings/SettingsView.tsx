'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { DATASET_SOURCE_NOTES, validateVocabularyDataset } from '@/data';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import { Badge, Button, Card } from '@/components/ui/primitives';
import {
  exportAllData,
  importCustomBarronsJson,
  importStudyBundle,
  resetAllProgress,
  updateSettings,
} from '@/lib/db';
import type { ExplanationLanguage, ThemePreference } from '@/types/vocab';

export function SettingsView() {
  const { words, settings } = useWordForge();
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const backupInputRef = useRef<HTMLInputElement>(null);
  const vocabInputRef = useRef<HTMLInputElement>(null);

  const validationReport = useMemo(() => validateVocabularyDataset(words), [words]);

  const showToast = (tone: 'success' | 'error', text: string) => {
    setStatusMessage({ tone, text });
    setTimeout(() => setStatusMessage(null), 5000);
  };

  const handleExport = async () => {
    try {
      const bundle = await exportAllData();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wordforge-gre-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('success', 'Study data exported as JSON backup.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const summary = await importStudyBundle(parsed);
      showToast(
        'success',
        `Restored ${summary.progressCount} word records, ${summary.reviewCount} reviews, and ${summary.quizCount} quizzes.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to import backup.');
    } finally {
      e.target.value = '';
    }
  };

  const handleImportCustomVocab = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = await importCustomBarronsJson(parsed);
      showToast(
        'success',
        `Validated and imported vocabulary: ${result.matched} Barron's definitions updated, ${result.added} new entries added.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Vocabulary import failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleReminderToggle = async (enabled: boolean) => {
    if (enabled && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        await Notification.requestPermission();
      }
    }
    await updateSettings({ remindersEnabled: enabled });
  };

  const handleReset = async () => {
    await resetAllProgress();
    setConfirmReset(false);
    showToast('success', 'All study progress, reviews, and quiz history have been reset.');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Preferences &amp; Local Data
        </p>
        <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight">
          Study Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          All progress is stored locally in your browser&apos;s IndexedDB and works offline after initial load.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={
            statusMessage.tone === 'success'
              ? 'flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
          }
        >
          {statusMessage.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Study Pacing */}
      <Card className="p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-semibold">Learning Pacing</h2>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Daily New-Word Target</span>
            <p className="text-xs text-[var(--text-muted)]">
              Recommended: 10–20 words/day (default 15)
            </p>
            <input
              type="number"
              min={1}
              max={60}
              value={settings.dailyNewWordTarget}
              onChange={(e) => {
                const v = Math.max(1, Math.min(60, Number(e.target.value) || 15));
                void updateSettings({ dailyNewWordTarget: v });
              }}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Daily Review Queue Limit</span>
            <p className="text-xs text-[var(--text-muted)]">
              Max flashcards loaded per review session
            </p>
            <input
              type="number"
              min={10}
              max={333}
              value={settings.dailyReviewLimit}
              onChange={(e) => {
                const v = Math.max(10, Math.min(333, Number(e.target.value) || 100));
                void updateSettings({ dailyReviewLimit: v });
              }}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </label>
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-medium">Daily Review Reminder</div>
            <p className="text-xs text-[var(--text-muted)]">
              Set your preferred daily review time
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="time"
              value={settings.reminderTime}
              onChange={(e) => void updateSettings({ reminderTime: e.target.value })}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={settings.remindersEnabled}
                onChange={(e) => void handleReminderToggle(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              Enabled
            </label>
          </div>
        </div>
      </Card>

      {/* Display & Language */}
      <Card className="p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-semibold">Language &amp; Appearance</h2>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Explanation Language</span>
            <select
              value={settings.explanationLanguage}
              onChange={(e) =>
                void updateSettings({
                  explanationLanguage: e.target.value as ExplanationLanguage,
                })
              }
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              <option value="en-bn">English + Bengali (Default)</option>
              <option value="en">English Only</option>
            </select>
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Color Theme</span>
            <select
              value={settings.theme}
              onChange={(e) =>
                void updateSettings({ theme: e.target.value as ThemePreference })
              }
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              <option value="system">System Default</option>
              <option value="light">Light Theme</option>
              <option value="dark">Dark Theme</option>
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-sm cursor-pointer">
          <div>
            <div className="font-medium">Show IPA Pronunciation</div>
            <p className="text-xs text-[var(--text-muted)]">
              Display phonetic transcriptions alongside headwords
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.showPronunciation}
            onChange={(e) => void updateSettings({ showPronunciation: e.target.checked })}
            className="h-4 w-4 accent-blue-600"
          />
        </label>
      </Card>

      {/* Backup, Restore & Custom Vocabulary Import */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-base font-semibold">Data Portability &amp; Vocabulary Import</h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Export your entire progress, SM-2 schedules, bookmarks, and quiz history as a Zod-validated JSON file, or import your own Barron&apos;s 333 JSON list.
        </p>

        <div className="flex flex-wrap gap-3 pt-1">
          <Button variant="primary" onClick={() => void handleExport()}>
            <Download className="h-4 w-4" />
            Export Study Data (JSON)
          </Button>

          <Button
            variant="secondary"
            onClick={() => backupInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Import Study Backup
          </Button>
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportBackup(e)}
            className="hidden"
          />

          <Button
            variant="outline"
            onClick={() => vocabInputRef.current?.click()}
          >
            <FileJson className="h-4 w-4" />
            Import Custom Barron&apos;s JSON
          </Button>
          <input
            ref={vocabInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportCustomVocab(e)}
            className="hidden"
          />
        </div>
      </Card>

      {/* Dataset Validation & Source Provenance */}
      <Card className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Dataset Integrity Report</h2>
          <Badge tone={validationReport.valid ? 'emerald' : 'amber'}>
            {validationReport.uniqueWords} / {validationReport.totalEntries} Unique Validated
          </Badge>
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-xs text-[var(--text-secondary)]">
          {DATASET_SOURCE_NOTES.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </Card>

      {/* Danger Zone: Safe Reset */}
      <Card className="border-rose-200/80 p-5 sm:p-6 dark:border-rose-900/50">
        <h2 className="text-base font-semibold text-rose-700 dark:text-rose-400">
          Reset Study Progress
        </h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Clears all SM-2 intervals, review events, quiz history, and streaks. Export a JSON backup first if you want to keep a copy.
        </p>

        {!confirmReset ? (
          <div className="mt-4">
            <Button variant="outline" size="sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset All Progress...
            </Button>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-rose-50 p-3.5 dark:bg-rose-950/30">
            <span className="text-xs font-medium text-rose-800 dark:text-rose-200">
              Are you sure? This permanently erases your local study history.
            </span>
            <div className="flex gap-2">
              <Button variant="danger" size="sm" onClick={() => void handleReset()}>
                Yes, Reset Everything
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
