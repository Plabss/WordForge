'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  db,
  DEFAULT_SETTINGS,
  exportAllData,
  importStudyBundle,
  onLocalDataMutation,
  resetAllProgress,
} from '@/lib/db';
import type { AuthUser, SyncMergeStats } from '@/types/auth';
import type { ExportBundle } from '@/types/vocab';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  googleConfigured: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncNotice: string | null;
  syncError: string | null;
  clearSyncNotice: () => void;
  refreshUser: () => Promise<AuthUser | null>;
  syncNow: (options?: {
    silent?: boolean;
    force?: boolean;
  }) => Promise<SyncMergeStats | null>;
  signInWithCredentials: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signUpWithCredentials: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; devVerificationUrl?: string }>;
  resetUserProgress: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const inFlightPromiseRef = useRef<Promise<SyncMergeStats | null> | null>(null);
  const initialSyncedUserId = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSyncNotice = useCallback(() => setSyncNotice(null), []);

  const syncNow = useCallback(
    async (
      options: { silent?: boolean; force?: boolean } = {}
    ): Promise<SyncMergeStats | null> => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      if (inFlightPromiseRef.current) {
        if (!options.force) {
          return inFlightPromiseRef.current;
        }
        await inFlightPromiseRef.current.catch(() => null);
      }

      const run = (async (): Promise<SyncMergeStats | null> => {
        setSyncStatus('syncing');
        setSyncError(null);
        dirtyRef.current = false;

        try {
          const localBundle = await exportAllData();
          const res = await fetch('/api/sync', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bundle: localBundle }),
          });

          if (!res.ok) {
            const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(errPayload.error || `Sync failed (${res.status})`);
          }

          const data = (await res.json()) as {
            bundle: ExportBundle;
            updatedAt: string;
            stats: SyncMergeStats;
          };

          // Write canonical merged bundle locally WITHOUT re-triggering mutation sync
          await importStudyBundle(data.bundle, { notifySync: false });
          setLastSyncedAt(data.updatedAt);
          setSyncStatus('synced');

          if (!options.silent && (data.stats.progressMerged > 0 || data.stats.reviewsMerged > 0)) {
            setSyncNotice(
              `Synced ${data.stats.progressMerged} words & ${data.stats.reviewsMerged} reviews.`
            );
          }

          return data.stats;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unable to sync with cloud.';
          console.error('[AuthProvider.syncNow]', err);
          setSyncError(msg);
          setSyncStatus('error');
          return null;
        } finally {
          inFlightPromiseRef.current = null;
        }
      })();

      inFlightPromiseRef.current = run;
      return run;
    },
    []
  );

  // Event-driven sync: ONLY runs 2.5s after an actual user action mutates local data
  useEffect(() => {
    if (!user) return;

    const unsubscribe = onLocalDataMutation(() => {
      dirtyRef.current = true;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        void syncNow({ silent: true });
      }, 2500);
    });

    // Flush unsynced edits when mobile user backgrounds the tab
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && dirtyRef.current) {
        void syncNow({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [user, syncNow]);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = (await res.json()) as {
        user: AuthUser | null;
        googleConfigured: boolean;
      };
      setUser(data.user);
      setGoogleConfigured(Boolean(data.googleConfigured));
      if (data.user?.lastSyncedAt) {
        setLastSyncedAt(data.user.lastSyncedAt);
      }
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // Restore cloud data once per authenticated session
  useEffect(() => {
    if (!user) {
      initialSyncedUserId.current = null;
      return;
    }
    if (initialSyncedUserId.current === user.id) return;
    initialSyncedUserId.current = user.id;

    const isGoogleReturn =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('synced') === 'google';

    void syncNow({ silent: !isGoogleReturn, force: true });
  }, [user, syncNow]);

  const signInWithCredentials = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json()) as { user?: AuthUser; error?: string };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error || 'Invalid email or password.' };
        }
        initialSyncedUserId.current = data.user.id;
        setUser(data.user);
        await syncNow({ silent: false, force: true });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error. Please try again.' };
      }
    },
    [syncNow]
  );

  const signUpWithCredentials = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password }),
        });
        const data = (await res.json()) as {
          user?: AuthUser;
          error?: string;
          devVerificationUrl?: string;
        };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error || 'Unable to create account.' };
        }
        initialSyncedUserId.current = data.user.id;
        setUser(data.user);
        await syncNow({ silent: false, force: true });
        return { ok: true, devVerificationUrl: data.devVerificationUrl };
      } catch {
        return { ok: false, error: 'Network error. Please try again.' };
      }
    },
    [syncNow]
  );

  const resetUserProgress = useCallback(async () => {
    try {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (inFlightPromiseRef.current) {
        await inFlightPromiseRef.current.catch(() => null);
      }

      if (user) {
        const res = await fetch('/api/sync', {
          method: 'DELETE',
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          return { ok: false, error: errData.error || 'Failed to reset cloud progress.' };
        }
      }

      await resetAllProgress();
      dirtyRef.current = false;
      setLastSyncedAt(null);
      setSyncStatus(user ? 'synced' : 'idle');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while resetting progress.' };
    }
  }, [user]);

  const logout = useCallback(async () => {
    try {
      if (user) {
        await syncNow({ silent: true, force: true });
      }
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } finally {
      await resetAllProgress();
      await db.customWords.clear();
      await db.settings.put({
        ...DEFAULT_SETTINGS,
        updatedAt: new Date(0).toISOString(),
      });
      setUser(null);
      setLastSyncedAt(null);
      setSyncStatus('idle');
      setSyncNotice(null);
      setSyncError(null);
      dirtyRef.current = false;
      initialSyncedUserId.current = null;
      router.push('/login');
      router.refresh();
    }
  }, [user, syncNow, router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        googleConfigured,
        syncStatus,
        lastSyncedAt,
        syncNotice,
        syncError,
        clearSyncNotice,
        refreshUser,
        syncNow,
        signInWithCredentials,
        signUpWithCredentials,
        resetUserProgress,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
