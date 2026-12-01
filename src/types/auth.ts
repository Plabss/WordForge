import type { ExportBundle } from './vocab';

export type AuthProviderType = 'credentials' | 'google';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  emailVerified: boolean;
  providers: AuthProviderType[];
  createdAt: string;
  updatedAt: string;
  lastSyncedAt?: string | null;
}

export interface StoredUserRecord extends AuthUser {
  passwordHash?: string;
  googleId?: string;
}

export type AuthTokenPurpose = 'email_verification' | 'password_reset';

export interface AuthTokenRecord {
  id: string;
  userId: string;
  email: string;
  purpose: AuthTokenPurpose;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
  usedAt?: string | null;
}

export interface UserSyncDocument {
  userId: string;
  bundle: ExportBundle;
  updatedAt: string;
}

export interface SyncMergeStats {
  progressMerged: number;
  reviewsMerged: number;
  quizzesMerged: number;
  studyDaysMerged: number;
  hadGuestData: boolean;
}
