'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Cloud, Loader2 } from 'lucide-react';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { useAuth } from '@/components/providers/AuthProvider';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import { Button, Card } from '@/components/ui/primitives';

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    'Google OAuth is not configured on this server yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_state_mismatch: 'Security verification failed. Please try signing in with Google again.',
  google_token_failed: 'Could not complete Google authentication. Please try again.',
  google_profile_failed: 'Could not retrieve your Google profile. Please try again.',
  google_callback_error: 'An unexpected error occurred during Google sign-in.',
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signInWithCredentials } = useAuth();
  const { analytics } = useWordForge();

  const nextPath = searchParams.get('next') || '/';
  const oauthErrorKey = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    oauthErrorKey ? OAUTH_ERROR_MESSAGES[oauthErrorKey] || 'Authentication failed.' : null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await signInWithCredentials(email, password);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Invalid email or password.');
      return;
    }

    router.push(nextPath.startsWith('/') ? nextPath : '/');
    router.refresh();
  };

  return (
    <div className="mx-auto flex min-h-[82vh] max-w-md flex-col justify-center py-8">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to WordForge
      </Link>

      <Card className="p-6 sm:p-8 space-y-6">
        <div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-blue-600 font-editorial text-xl font-bold">
            W
          </div>
          <h1 className="mt-4 font-editorial text-2xl font-semibold tracking-tight">
            Sign in to WordForge
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Sync your Barron&apos;s 333 progress, SM-2 schedules, and bookmarks across devices.
          </p>
        </div>

        {analytics.counts.startedCount > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
            <Cloud className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Your local progress ({analytics.counts.startedCount} studied{' '}
              {analytics.counts.startedCount === 1 ? 'word' : 'words'}) will be safely merged into your account on sign-in.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <GoogleButton nextPath={nextPath} />

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-[var(--border-subtle)]" />
          <span className="px-3 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            or with email
          </span>
          <div className="flex-1 border-t border-[var(--border-subtle)]" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <label className="block space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Email address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-blue-500"
            />
          </label>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-[var(--text-secondary)]">Password</span>
              <Link
                href="/forgot-password"
                className="text-blue-600 hover:underline dark:text-blue-400"
              >
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-blue-500"
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          New to WordForge?{' '}
          <Link
            href={`/signup${nextPath !== '/' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md py-16 h-96 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />}>
      <LoginForm />
    </Suspense>
  );
}
