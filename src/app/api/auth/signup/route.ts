import { NextResponse } from 'next/server';
import { SignUpSchema } from '@/lib/auth-schemas';
import { generateSecureToken, hashPassword, hashToken } from '@/lib/server/crypto';
import { sendVerificationEmail } from '@/lib/server/email';
import {
  attachSessionCookie,
  signSessionToken,
  toPublicUser,
} from '@/lib/server/session';
import { getAuthStore } from '@/lib/server/store';
import { generateId } from '@/lib/utils';
import type { StoredUserRecord } from '@/types/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SignUpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration details' },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;
    const store = getAuthStore();

    const existing = await store.findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please log in instead.' },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const passwordHash = await hashPassword(password);
    const userRecord: StoredUserRecord = {
      id: generateId('usr'),
      email,
      name,
      emailVerified: false,
      providers: ['credentials'],
      passwordHash,
      createdAt: now,
      updatedAt: now,
      lastSyncedAt: null,
    };

    await store.createUser(userRecord);

    // Create 24-hour email verification token (stored hashed)
    const rawToken = generateSecureToken(32);
    await store.createToken({
      id: generateId('tok'),
      userId: userRecord.id,
      email: userRecord.email,
      purpose: 'email_verification',
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      createdAt: now,
      usedAt: null,
    });

    const emailResult = await sendVerificationEmail(userRecord.email, userRecord.name, rawToken);

    const sessionJwt = await signSessionToken({
      sub: userRecord.id,
      email: userRecord.email,
      name: userRecord.name,
      emailVerified: false,
    });

    const response = NextResponse.json(
      {
        user: toPublicUser(userRecord),
        message: 'Account created! Please check your email to verify your address.',
        devVerificationUrl: emailResult.devPreviewUrl,
      },
      { status: 201 }
    );
    attachSessionCookie(response, sessionJwt);
    return response;
  } catch (err) {
    console.error('[POST /api/auth/signup]', err);
    return NextResponse.json(
      { error: 'Unable to create account right now. Please try again.' },
      { status: 500 }
    );
  }
}
