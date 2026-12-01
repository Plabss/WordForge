'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import { Button, Card } from '@/components/ui/primitives';
import {
  exportAllData,
  importCustomBarronsJson,
  importStudyBundle,
  updateSettings,
} from '@/lib/db';
import type { ExplanationLanguage, ThemePreference } from '@/types/vocab';

export function SettingsView() {
  const { words, settings } = useWordForge();
  const { user, resetUserProgress } = useAuth();
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const backupInputRef = useRef<HTMLInputElement>(null);
  const vocabInputRef = useRef<HTMLInputElement>(null);

  const showToast = (tone: 'success' | 'error', text: string) => {
    setStatusMessage({ tone, text });
    setTimeout(() => setStatusMessage(null), 4000);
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
      a.download = `wordforge-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('success', 'Backup exported.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const summary = await importStudyBundle(parsed, { notifySync: true });
      showToast('success', `Restored ${summary.progressCount} words.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Import failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleImportCustomVocab = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const result = await importCustomBarronsJson(parsed, words);
      showToast('success', `Updated ${result.matched}, added ${result.added}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Import failed.');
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
    setResetting(true);
    const res = await resetUserProgress();
    setResetting(false);
    setConfirmReset(false);
    if (res.ok) {
      showToast('success', user ? 'All cloud & local progress reset.' : 'Progress reset.');
    } else {
      showToast('error', res.error || 'Reset failed.');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-editorial text-2xl font-semibold tracking-tight sm:text-3xl">
        Settings
      </h1>

      {statusMessage && (
        <div
          role="status"
          className={
            statusMessage.tone === 'success'
              ? 'flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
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
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold">Study Pacing</h2>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Daily New Words</span>
            <input
              type="number"
              min={1}
              max={60}
              value={settings.dailyNewWordTarget}
              onChange={(e) => {
                const v = Math.max(1, Math.min(60, Number(e.target.value) || 15));
                void updateSettings({ dailyNewWordTarget: v });
              }}
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Daily Review Limit</span>
            <input
              type="number"
              min={10}
              max={333}
              value={settings.dailyReviewLimit}
              onChange={(e) => {
                const v = Math.max(10, Math.min(333, Number(e.target.value) || 100));
                void updateSettings({ dailyReviewLimit: v });
              }}
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
          <span className="text-sm font-medium">Review Reminder</span>
          <div className="flex items-center gap-2.5">
            <input
              type="time"
              aria-label="Reminder time"
              value={settings.reminderTime}
              onChange={(e) => void updateSettings({ reminderTime: e.target.value })}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
            />
            <input
              type="checkbox"
              aria-label="Enable reminders"
              checked={settings.remindersEnabled}
              onChange={(e) => void handleReminderToggle(e.target.checked)}
              className="h-4 w-4 accent-blue-600 cursor-pointer"
            />
          </div>
        </div>
      </Card>

      {/* Display & Language */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold">Language &amp; Theme</h2>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Explanations</span>
            <select
              value={settings.explanationLanguage}
              onChange={(e) =>
                void updateSettings({
                  explanationLanguage: e.target.value as ExplanationLanguage,
                })
              }
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="en-bn">English + বাংলা</option>
              <option value="en">English Only</option>
            </select>
          </label>

          <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Theme</span>
            <select
              value={settings.theme}
              onChange={(e) =>
                void updateSettings({ theme: e.target.value as ThemePreference })
              }
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-sm cursor-pointer">
          <span className="font-medium">IPA Pronunciation</span>
          <input
            type="checkbox"
            checked={settings.showPronunciation}
            onChange={(e) => void updateSettings({ showPronunciation: e.target.checked })}
            className="h-4 w-4 accent-blue-600"
          />
        </label>
      </Card>

      {/* Backup & Import */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold">Data</h2>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <Button variant="primary" className="w-full" onClick={() => void handleExport()}>
            <Download className="h-4 w-4" />
            Export
          </Button>

          <Button
            variant="secondary"
            className="w-full"
            onClick={() => backupInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Import Backup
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
            className="w-full"
            onClick={() => vocabInputRef.current?.click()}
          >
            <FileJson className="h-4 w-4" />
            Import Words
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

      {/* Reset Overall Progress */}
      <Card className="border-rose-200/80 p-5 dark:border-rose-900/50">
        {!confirmReset ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-rose-700 dark:text-rose-400">
              Reset Overall Progress
            </span>
            <Button variant="outline" size="sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
              {user ? 'Reset all cloud & local progress?' : 'Reset all progress?'}
            </span>
            <div className="flex gap-2">
              <Button
                variant="danger"
                size="sm"
                disabled={resetting}
                onClick={() => void handleReset()}
              >
                {resetting ? 'Resetting...' : 'Confirm Reset'}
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
