import { NextResponse } from 'next/server';
import { VerifyEmailSchema } from '@/lib/auth-schemas';
import { hashToken } from '@/lib/server/crypto';
import {
  attachSessionCookie,
  signSessionToken,
  toPublicUser,
} from '@/lib/server/session';
import { getAuthStore } from '@/lib/server/store';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = VerifyEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid verification token' },
        { status: 400 }
      );
    }

    const store = getAuthStore();
    const tokenRecord = await store.findValidToken(
      hashToken(parsed.data.token),
      'email_verification'
    );

    if (!tokenRecord) {
      return NextResponse.json(
        { error: 'This verification link is invalid or has expired.' },
        { status: 400 }
      );
    }

    const updatedUser = await store.updateUser(tokenRecord.userId, {
      emailVerified: true,
    });
    await store.markTokenUsed(tokenRecord.id);

    if (!updatedUser) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    const sessionJwt = await signSessionToken({
      sub: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      emailVerified: true,
    });

    const response = NextResponse.json({
      user: toPublicUser(updatedUser),
      message: 'Your email address has been verified.',
    });
    attachSessionCookie(response, sessionJwt);
    return response;
  } catch (err) {
    console.error('[POST /api/auth/verify-email]', err);
    return NextResponse.json(
      { error: 'Unable to verify email right now.' },
      { status: 500 }
    );
  }
}
