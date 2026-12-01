'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import { Badge, Button, Card } from '@/components/ui/primitives';

export default function AccountPage() {
  const { user, loading, syncStatus, lastSyncedAt, syncError, syncNow, logout } = useAuth();
  const { analytics, vocabSource } = useWordForge();

  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState<{ message: string; devUrl?: string } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  if (loading) {
    return <div className="mx-auto max-w-3xl h-64 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />;
  }

  if (!user) {
    return null;
  }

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

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Protected Account
        </p>
        <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight">
          Account &amp; Cloud Sync
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Your GRE vocabulary data is isolated to your account and synced automatically across devices.
        </p>
      </div>

      {/* Profile Card */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-blue-600 text-lg font-semibold">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-semibold">{user.name}</h2>
              <p className="text-sm text-[var(--text-secondary)]">{user.email}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {user.emailVerified ? (
                  <Badge tone="emerald">
                    <CheckCircle2 className="h-3 w-3" /> Email Verified
                  </Badge>
                ) : (
                  <Badge tone="amber">Verification Pending</Badge>
                )}
                {user.providers.includes('google') && <Badge tone="blue">Google Connected</Badge>}
                {user.providers.includes('credentials') && (
                  <Badge tone="neutral">Email &amp; Password</Badge>
                )}
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            {loggingOut ? 'Signing out...' : 'Sign Out'}
          </Button>
        </div>

        {!user.emailVerified && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <Mail className="h-4 w-4" />
              Verify your email address to secure account recovery
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleResendVerification()}
                disabled={resending}
              >
                {resending ? 'Sending...' : 'Resend Verification Email'}
              </Button>
              {resendInfo && (
                <span className="text-xs text-[var(--text-secondary)]">
                  {resendInfo.message}
                </span>
              )}
            </div>
            {resendInfo?.devUrl && (
              <a
                href={resendInfo.devUrl}
                className="block break-all text-xs font-medium text-blue-600 underline dark:text-blue-400"
              >
                Dev verify link: {resendInfo.devUrl}
              </a>
            )}
          </div>
        )}
      </Card>

      {/* Cloud Sync Telemetry */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold">Cross-Device Sync</h2>
              <Badge tone={vocabSource === 'mongodb' ? 'emerald' : 'neutral'}>
                {vocabSource === 'mongodb' ? 'MongoDB Connected' : 'Local Mode'}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {syncStatus === 'syncing'
                ? 'Synchronizing your progress...'
                : syncError
                ? `Sync error: ${syncError}`
                : lastSyncedAt
                ? `Last synced: ${new Date(lastSyncedAt).toLocaleString()}`
                : 'Ready to sync'}
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void syncNow({ silent: false })}
            disabled={syncStatus === 'syncing'}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
            />
            Sync Now
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3.5">
            <div className="text-[var(--text-muted)]">Studied Words</div>
            <div className="mt-1 text-xl font-semibold">
              {analytics.counts.startedCount} / {analytics.counts.total}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3.5">
            <div className="text-[var(--text-muted)]">Review Events</div>
            <div className="mt-1 text-xl font-semibold">{analytics.totalReviews}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3.5">
            <div className="text-[var(--text-muted)]">Bookmarks &amp; Mastered</div>
            <div className="mt-1 text-xl font-semibold">
              {analytics.counts.bookmarkedCount} · {analytics.counts.masteredCount}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            Signing out automatically flushes your latest progress to the cloud and clears this browser&apos;s local study cache so other users on a shared device never access your data.
          </span>
        </div>
      </Card>
    </div>
  );
}
