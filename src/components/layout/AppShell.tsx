'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle2,
  Cloud,
  Flame,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogIn,
  Moon,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useWordForge } from '@/components/providers/WordForgeProvider';
import { updateSettings } from '@/lib/db';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/learn', label: 'Learn', icon: GraduationCap },
  { href: '/review', label: 'Review', icon: Brain, showDueBadge: true },
  { href: '/practice', label: 'Practice', icon: BookOpen },
  { href: '/vocabulary', label: 'Vocabulary', icon: Library },
  { href: '/progress', label: 'Progress', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const STANDALONE_AUTH_ROUTES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { analytics, resolvedTheme } = useWordForge();
  const { user, loading: authLoading, syncStatus, syncNotice, clearSyncNotice } = useAuth();

  const toggleTheme = () => {
    void updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' });
  };

  if (STANDALONE_AUTH_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`))) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] px-4">
        {children}
      </div>
    );
  }

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex">
        <div className="flex h-16 items-center justify-between px-5 border-b border-[var(--border-subtle)]">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-blue-600 font-editorial text-lg font-bold">
              W
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight leading-none">
                WordForge
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                Barron&apos;s GRE 333
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.showDueBadge && analytics.counts.dueCount > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    )}
                  >
                    {analytics.counts.dueCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-3.5 space-y-3">
          {/* Streak & Mastery Mini Card */}
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                Study Streak
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {analytics.streakDays} {analytics.streakDays === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Mastered</span>
              <span className="font-medium text-[var(--text-primary)]">
                {analytics.counts.masteredCount} / {analytics.counts.total}
              </span>
            </div>
          </div>

          {/* Account / Sync Footer */}
          {!authLoading &&
            (user ? (
              <Link
                href="/account"
                className={cn(
                  'flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs transition-colors',
                  isActive('/account')
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-blue-600 dark:bg-blue-600'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-[11px] font-semibold text-white">
                    {user.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{user.name}</div>
                    <div className="flex items-center gap-1 text-[10px] opacity-75">
                      <Cloud className="h-3 w-3" />
                      {syncStatus === 'syncing' ? 'Syncing...' : 'Cloud Synced'}
                    </div>
                  </div>
                </div>
              </Link>
            ) : (
              <Link
                href="/login"
                className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In / Cloud Sync
              </Link>
            ))}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-blue-600 font-editorial text-base font-bold">
            W
          </div>
          <span className="text-sm font-semibold tracking-tight">WordForge</span>
        </Link>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            <span>{analytics.streakDays}d</span>
          </div>
          <Link
            href={user ? '/account' : '/login'}
            aria-label={user ? 'Account' : 'Sign in'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            {user ? <User className="h-4 w-4 text-blue-600 dark:text-blue-400" /> : <LogIn className="h-4 w-4" />}
          </Link>
          <Link
            href="/settings"
            aria-label="Settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <Settings className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="lg:pl-64 pb-24 lg:pb-12">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8 space-y-5">
          {syncNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {syncNotice}
              </span>
              <button
                type="button"
                onClick={clearSyncNotice}
                aria-label="Dismiss notice"
                className="rounded-md p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {user && !user.emailVerified && pathname !== '/account' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <span>
                Please verify <strong>{user.email}</strong> to secure account recovery.
              </span>
              <Link href="/account" className="font-semibold underline">
                Verify in Account →
              </Link>
            </div>
          )}

          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-6">
          {NAV_ITEMS.slice(0, 6).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex min-h-14 flex-col items-center justify-center py-2 text-[10px] font-medium transition-colors active:scale-95',
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon className="h-5 w-5 mb-0.5" />
                <span>{item.label}</span>
                {item.showDueBadge && analytics.counts.dueCount > 0 && (
                  <span className="absolute top-1.5 right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white">
                    {analytics.counts.dueCount > 99 ? '99+' : analytics.counts.dueCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
