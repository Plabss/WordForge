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
  clearSyncNotice: () => void;
  refreshUser: () => Promise<AuthUser | null>;
  syncNow: (options?: { silent?: boolean }) => Promise<SyncMergeStats | null>;
  signInWithCredentials: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signUpWithCredentials: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; devVerificationUrl?: string }>;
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

  const syncInFlight = useRef(false);
  const initialSyncedUserId = useRef<string | null>(null);

  const clearSyncNotice = useCallback(() => setSyncNotice(null), []);

  const syncNow = useCallback(
    async (options: { silent?: boolean } = {}): Promise<SyncMergeStats | null> => {
      if (syncInFlight.current) return null;
      syncInFlight.current = true;
      setSyncStatus('syncing');

      try {
        const localBundle = await exportAllData();
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bundle: localBundle }),
        });

        if (!res.ok) {
          throw new Error('Sync failed');
        }

        const data = (await res.json()) as {
          bundle: ExportBundle;
          updatedAt: string;
          stats: SyncMergeStats;
        };

        await importStudyBundle(data.bundle);
        setLastSyncedAt(data.updatedAt);
        setSyncStatus('synced');

        if (!options.silent && data.stats.hadGuestData) {
          setSyncNotice(
            `Synced ${data.stats.progressMerged} words and ${data.stats.reviewsMerged} reviews safely to your account.`
          );
        }

        return data.stats;
      } catch (err) {
        console.error('[AuthProvider.syncNow]', err);
        setSyncStatus('error');
        return null;
      } finally {
        syncInFlight.current = false;
      }
    },
    []
  );

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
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

  // Hydrate persistent session on app mount
  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // Automatically migrate/merge guest data + pull cloud data once per authenticated session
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

    void syncNow({ silent: !isGoogleReturn });
  }, [user, syncNow]);

  const signInWithCredentials = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json()) as { user?: AuthUser; error?: string };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error || 'Invalid email or password.' };
        }
        setUser(data.user);
        initialSyncedUserId.current = data.user.id;
        await syncNow({ silent: false });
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
        setUser(data.user);
        initialSyncedUserId.current = data.user.id;
        await syncNow({ silent: false });
        return { ok: true, devVerificationUrl: data.devVerificationUrl };
      } catch {
        return { ok: false, error: 'Network error. Please try again.' };
      }
    },
    [syncNow]
  );

  const logout = useCallback(async () => {
    try {
      // Flush latest progress to cloud before signing out so nothing is lost
      if (user) {
        await syncNow({ silent: true });
      }
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      // Clear local user-scoped data so another user on this browser never inherits it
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
        clearSyncNotice,
        refreshUser,
        syncNow,
        signInWithCredentials,
        signUpWithCredentials,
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
