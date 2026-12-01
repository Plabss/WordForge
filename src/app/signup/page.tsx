'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, CheckCircle2, Cloud, Loader2 } from 'lucide-react';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { useAuth } from '@/components/providers/AuthProvider';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import { Button, Card } from '@/components/ui/primitives';

function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signUpWithCredentials } = useAuth();
  const { analytics } = useWordForge();

  const nextPath = searchParams.get('next') || '/';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ devVerificationUrl?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await signUpWithCredentials(name, email, password);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Could not create account.');
      return;
    }

    if (res.devVerificationUrl) {
      setSuccessInfo({ devVerificationUrl: res.devVerificationUrl });
    } else {
      router.push(nextPath.startsWith('/') ? nextPath : '/');
      router.refresh();
    }
  };

  if (successInfo) {
    return (
      <div className="mx-auto flex min-h-[82vh] max-w-md flex-col justify-center py-8">
        <Card className="p-6 sm:p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold">Account created!</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            We sent a verification link to <strong>{email}</strong>. Your local study progress has already been synced to your new account.
          </p>

          {successInfo.devVerificationUrl && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-left text-xs dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="font-semibold text-amber-800 dark:text-amber-300">
                Local Development Preview Link
              </div>
              <p className="mt-1 text-[var(--text-secondary)]">
                SMTP is not configured, so you can verify immediately via this link:
              </p>
              <a
                href={successInfo.devVerificationUrl}
                className="mt-2 inline-block break-all font-medium text-blue-600 underline dark:text-blue-400"
              >
                {successInfo.devVerificationUrl}
              </a>
            </div>
          )}

          <div className="pt-2">
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                router.push(nextPath.startsWith('/') ? nextPath : '/');
                router.refresh();
              }}
            >
              Continue to Dashboard
            </Button>
          </div>
        </Card>
      </div>
    );
  }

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
            Create your WordForge account
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Save your GRE mastery across laptop, tablet, and phone.
          </p>
        </div>

        {analytics.counts.startedCount > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
            <Cloud className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              We detected {analytics.counts.startedCount} locally studied{' '}
              {analytics.counts.startedCount === 1 ? 'word' : 'words'}. They will transfer automatically to your new account.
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

        <GoogleButton nextPath={nextPath} label="Sign up with Google" />

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-[var(--border-subtle)]" />
          <span className="px-3 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            or with email
          </span>
          <div className="flex-1 border-t border-[var(--border-subtle)]" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <label className="block space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Full name</span>
            <input
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Amina Rahman"
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-blue-500"
            />
          </label>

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

          <label className="block space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Password</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters with letters & numbers"
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-blue-500"
            />
          </label>

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md py-16 h-96 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />}>
      <SignUpForm />
    </Suspense>
  );
}
