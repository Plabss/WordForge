'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import { Badge, Button, Card } from '@/components/ui/primitives';

export default function AccountPage() {
  const {
    user,
    loading,
    syncStatus,
    lastSyncedAt,
    syncError,
    syncNow,
    resetUserProgress,
    logout,
  } = useAuth();
  const { analytics, vocabSource } = useWordForge();

  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState<{ message: string; devUrl?: string } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  if (loading) {
    return <div className="mx-auto max-w-2xl h-56 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />;
  }

  if (!user) return null;

  const handleResendVerification = async () => {
    setResending(true);
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email }),
      });
      const data = (await res.json()) as {
        message?: string;
        devVerificationUrl?: string;
      };
      setResendInfo({
        message: data.message || 'Verification email sent.',
        devUrl: data.devVerificationUrl,
      });
    } finally {
      setResending(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    const res = await resetUserProgress();
    setResetting(false);
    setConfirmReset(false);
    setResetMsg(res.ok ? 'All progress reset.' : res.error || 'Reset failed.');
    setTimeout(() => setResetMsg(null), 4000);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-editorial text-2xl font-semibold tracking-tight sm:text-3xl">
        Account
      </h1>

      {/* Profile */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-blue-600 text-base font-semibold">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-base font-semibold">{user.name}</div>
              <div className="truncate text-xs text-[var(--text-secondary)]">{user.email}</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {user.emailVerified ? (
                  <Badge tone="emerald">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </Badge>
                ) : (
                  <Badge tone="amber">Unverified</Badge>
                )}
                {user.providers.includes('google') && <Badge tone="blue">Google</Badge>}
                {user.providers.includes('credentials') && <Badge tone="neutral">Email</Badge>}
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="md"
            className="w-full sm:w-auto"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
          >
            {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            {loggingOut ? 'Signing out...' : 'Sign Out'}
          </Button>
        </div>

        {!user.emailVerified && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-3.5">
            <span className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
              <Mail className="h-3.5 w-3.5" />
              {resendInfo?.message || 'Email not verified'}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleResendVerification()}
              disabled={resending}
            >
              {resending ? 'Sending...' : 'Verify Email'}
            </Button>
            {resendInfo?.devUrl && (
              <a
                href={resendInfo.devUrl}
                className="w-full break-all text-xs font-medium text-blue-600 underline dark:text-blue-400"
              >
                {resendInfo.devUrl}
              </a>
            )}
          </div>
        )}
      </Card>

      {/* Cloud Sync */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold">Cloud Sync</h2>
              <Badge tone={vocabSource === 'mongodb' ? 'emerald' : 'neutral'}>
                {vocabSource === 'mongodb' ? 'MongoDB' : 'Local'}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {syncStatus === 'syncing'
                ? 'Syncing...'
                : syncError
                ? syncError
                : lastSyncedAt
                ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : 'Ready'}
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void syncNow({ silent: false, force: true })}
            disabled={syncStatus === 'syncing'}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
            Sync
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
            <div className="text-[11px] text-[var(--text-muted)]">Started</div>
            <div className="mt-0.5 text-lg font-semibold">
              {analytics.counts.startedCount}
              <span className="text-xs font-normal text-[var(--text-muted)]">/{analytics.counts.total}</span>
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
            <div className="text-[11px] text-[var(--text-muted)]">Mastered</div>
            <div className="mt-0.5 text-lg font-semibold">{analytics.counts.masteredCount}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
            <div className="text-[11px] text-[var(--text-muted)]">Reviews</div>
            <div className="mt-0.5 text-lg font-semibold">{analytics.totalReviews}</div>
          </div>
        </div>
      </Card>

      {/* Reset Overall Account Progress */}
      <Card className="border-rose-200/80 p-5 dark:border-rose-900/50">
        {resetMsg && (
          <div className="mb-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {resetMsg}
          </div>
        )}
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
              Reset all cloud &amp; local progress?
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
