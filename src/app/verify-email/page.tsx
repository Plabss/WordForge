'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button, Card } from '@/components/ui/primitives';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const { refreshUser } = useAuth();

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token.');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const data = (await res.json()) as { message?: string; error?: string };
        if (cancelled) return;
        if (!res.ok) {
          setStatus('error');
          setMessage(data.error || 'This verification link is invalid or has expired.');
        } else {
          await refreshUser();
          setStatus('success');
          setMessage(data.message || 'Your email address is now verified.');
        }
      } catch {
        if (!cancelled) {
          setStatus('error');
          setMessage('Network error while verifying email.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, refreshUser]);

  return (
    <div className="mx-auto flex min-h-[82vh] max-w-md flex-col justify-center py-8">
      <Card className="p-6 sm:p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)]">
          {status === 'loading' && <Loader2 className="h-6 w-6 animate-spin text-blue-600" />}
          {status === 'success' && <CheckCircle2 className="h-6 w-6 text-emerald-600" />}
          {status === 'error' && <AlertCircle className="h-6 w-6 text-rose-600" />}
        </div>

        <h1 className="font-editorial text-2xl font-semibold">
          {status === 'loading'
            ? 'Verifying Email'
            : status === 'success'
            ? 'Email Verified'
            : 'Verification Failed'}
        </h1>

        <p className="text-sm text-[var(--text-secondary)]">{message}</p>

        <div className="pt-2 flex flex-col gap-2">
          <Link href="/">
            <Button size="lg" className="w-full">
              Go to Dashboard
            </Button>
          </Link>
          {status === 'error' && (
            <Link href="/account">
              <Button variant="secondary" className="w-full">
                Request a New Link
              </Button>
            </Link>
          )}
        </div>
      </Card>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md py-16 h-64 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />}>
      <VerifyEmailInner />
    </Suspense>
  );
}
