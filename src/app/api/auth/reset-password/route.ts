import { NextResponse } from 'next/server';
import { ResetPasswordSchema } from '@/lib/auth-schemas';
import { hashPassword, hashToken } from '@/lib/server/crypto';
import { getAuthStore } from '@/lib/server/store';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ResetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid reset request' },
        { status: 400 }
      );
    }

    const store = getAuthStore();
    const tokenRecord = await store.findValidToken(
      hashToken(parsed.data.token),
      'password_reset'
    );

    if (!tokenRecord) {
      return NextResponse.json(
        { error: 'This password reset link is invalid or has expired.' },
        { status: 400 }
      );
    }

    const user = await store.findUserById(tokenRecord.userId);
    if (!user) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const providers = user.providers.includes('credentials')
      ? user.providers
      : [...user.providers, 'credentials' as const];

    await store.updateUser(user.id, {
      passwordHash,
      providers,
      emailVerified: true, // Controlling the email inbox proves ownership
    });
    await store.markTokenUsed(tokenRecord.id);

    return NextResponse.json({
      message: 'Your password has been updated. You can now sign in with your new password.',
    });
  } catch (err) {
    console.error('[POST /api/auth/reset-password]', err);
    return NextResponse.json(
      { error: 'Unable to reset password right now.' },
      { status: 500 }
    );
  }
}
