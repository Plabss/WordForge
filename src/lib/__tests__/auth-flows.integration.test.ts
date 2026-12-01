// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateSecureToken, hashPassword, hashToken, verifyPassword } from '@/lib/server/crypto';
import { signSessionToken, verifySessionToken } from '@/lib/server/session';
import { getAuthStore } from '@/lib/server/store';
import { DEFAULT_SETTINGS } from '@/lib/db';
import { createInitialProgress } from '@/lib/sm2';
import { GET as googleAuthStart } from '@/app/api/auth/google/route';
import { POST as signupPost } from '@/app/api/auth/signup/route';
import { POST as loginPost } from '@/app/api/auth/login/route';
import { POST as verifyEmailPost } from '@/app/api/auth/verify-email/route';
import { POST as forgotPasswordPost } from '@/app/api/auth/forgot-password/route';
import { POST as resetPasswordPost } from '@/app/api/auth/reset-password/route';

describe('Authentication, Security & Multi-User Isolation Integration', () => {
  let tmpDbPath = '';

  beforeEach(() => {
    tmpDbPath = path.join(
      os.tmpdir(),
      `wordforge-test-db-${Date.now()}-${Math.random().toString(36).slice(2)}.json`
    );
    process.env.WORDFORGE_LOCAL_DB_PATH = tmpDbPath;
    delete process.env.MONGODB_URI;
  });

  afterEach(() => {
    if (tmpDbPath && fs.existsSync(tmpDbPath)) {
      fs.unlinkSync(tmpDbPath);
    }
    vi.restoreAllMocks();
  });

  it('completes full email/password signup -> verify email -> login -> forgot/reset password flow', async () => {
    // 1. Sign up
    const signupRes = await signupPost(
      new Request('http://localhost:3000/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Amina Rahman',
          email: 'amina@example.com',
          password: 'Password123',
        }),
      })
    );
    expect(signupRes.status).toBe(201);
    const signupData = (await signupRes.json()) as {
      user: { id: string; email: string; emailVerified: boolean };
      devVerificationUrl?: string;
    };
    expect(signupData.user.email).toBe('amina@example.com');
    expect(signupData.user.emailVerified).toBe(false);
    expect(signupData.devVerificationUrl).toContain('/verify-email?token=');

    // Duplicate email should fail with 409
    const dupRes = await signupPost(
      new Request('http://localhost:3000/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Amina 2',
          email: 'amina@example.com',
          password: 'Password123',
        }),
      })
    );
    expect(dupRes.status).toBe(409);

    // 2. Verify email using token from dev preview link
    const verifyToken = new URL(signupData.devVerificationUrl!).searchParams.get('token')!;
    const verifyRes = await verifyEmailPost(
      new Request('http://localhost:3000/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: verifyToken }),
      })
    );
    expect(verifyRes.status).toBe(200);
    const verifyData = (await verifyRes.json()) as { user: { emailVerified: boolean } };
    expect(verifyData.user.emailVerified).toBe(true);

    // Reusing the same verification token must fail
    const reuseRes = await verifyEmailPost(
      new Request('http://localhost:3000/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: verifyToken }),
      })
    );
    expect(reuseRes.status).toBe(400);

    // 3. Login with wrong password fails, right password succeeds
    const badLogin = await loginPost(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'amina@example.com', password: 'WrongPassword1' }),
      })
    );
    expect(badLogin.status).toBe(401);

    const goodLogin = await loginPost(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'amina@example.com', password: 'Password123' }),
      })
    );
    expect(goodLogin.status).toBe(200);

    // 4. Forgot password -> Reset password -> Login with new password
    const forgotRes = await forgotPasswordPost(
      new Request('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'amina@example.com' }),
      })
    );
    expect(forgotRes.status).toBe(200);
    const forgotData = (await forgotRes.json()) as { devResetUrl?: string };
    expect(forgotData.devResetUrl).toContain('/reset-password?token=');

    const resetToken = new URL(forgotData.devResetUrl!).searchParams.get('token')!;
    const resetRes = await resetPasswordPost(
      new Request('http://localhost:3000/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password: 'NewPassword456' }),
      })
    );
    expect(resetRes.status).toBe(200);

    const loginWithNew = await loginPost(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'amina@example.com', password: 'NewPassword456' }),
      })
    );
    expect(loginWithNew.status).toBe(200);
  });

  it('initiates Google OAuth with CSRF state cookie when configured and falls back gracefully when unconfigured', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;

    const unconfigured = await googleAuthStart(
      new Request('http://localhost:3000/api/auth/google?next=/account')
    );
    expect(unconfigured.status).toBe(307);
    expect(unconfigured.headers.get('location')).toContain('/login?error=google_not_configured');

    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';

    const configured = await googleAuthStart(
      new Request('http://localhost:3000/api/auth/google?next=/account')
    );
    expect(configured.status).toBe(307);
    const location = configured.headers.get('location') || '';
    expect(location).toContain('https://accounts.google.com/o/oauth2/v2/auth');
    expect(location).toContain('client_id=test-google-client-id');
    expect(location).toContain('state=');
    expect(configured.headers.get('set-cookie')).toContain('wf_google_state=');
  });

  it('isolates synced user data strictly per userId and verifies JWT sessions', async () => {
    const store = getAuthStore();
    const hash = await hashPassword('Secret123');
    expect(await verifyPassword('Secret123', hash)).toBe(true);
    expect(await verifyPassword('Wrong123', hash)).toBe(false);

    const rawTok = generateSecureToken();
    expect(hashToken(rawTok)).not.toBe(rawTok);

    const jwt = await signSessionToken({
      sub: 'usr_a',
      email: 'a@example.com',
      name: 'User A',
      emailVerified: true,
    });
    const decoded = await verifySessionToken(jwt);
    expect(decoded?.sub).toBe('usr_a');

    await store.saveUserSyncData('usr_a', {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      app: 'WordForge',
      settings: DEFAULT_SETTINGS,
      progress: [{ ...createInitialProgress('b333-001-abate'), bookmarked: true }],
      reviewEvents: [],
      quizAttempts: [],
      studyLogs: [],
    });

    const dataA = await store.getUserSyncData('usr_a');
    const dataB = await store.getUserSyncData('usr_b');
    expect(dataA?.bundle.progress).toHaveLength(1);
    expect(dataB).toBeNull();

    // Clearing User A's cloud progress removes it completely without affecting others
    await store.clearUserSyncData('usr_a');
    expect(await store.getUserSyncData('usr_a')).toBeNull();
  });
});
