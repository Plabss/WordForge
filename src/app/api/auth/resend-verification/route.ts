import { NextResponse } from 'next/server';
import { ResendVerificationSchema } from '@/lib/auth-schemas';
import { generateSecureToken, hashToken } from '@/lib/server/crypto';
import { sendVerificationEmail } from '@/lib/server/email';
import { getServerSession } from '@/lib/server/session';
import { getAuthStore } from '@/lib/server/store';
import { generateId } from '@/lib/utils';

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    const body = await request.json().catch(() => ({}));
    const emailInput = body?.email || session?.email;

    const parsed = ResendVerificationSchema.safeParse({ email: emailInput });
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    const store = getAuthStore();
    const user = await store.findUserByEmail(parsed.data.email);

    if (!user || user.emailVerified) {
      return NextResponse.json({
        message: 'If an unverified account exists for this email, a new verification link has been sent.',
      });
    }

    await store.invalidateUserTokens(user.id, 'email_verification');
    const rawToken = generateSecureToken(32);
    await store.createToken({
      id: generateId('tok'),
      userId: user.id,
      email: user.email,
      purpose: 'email_verification',
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
      usedAt: null,
    });

    const emailResult = await sendVerificationEmail(user.email, user.name, rawToken);

    return NextResponse.json({
      message: 'A new verification link has been sent to your email.',
      devVerificationUrl: emailResult.devPreviewUrl,
    });
  } catch (err) {
    console.error('[POST /api/auth/resend-verification]', err);
    return NextResponse.json(
      { error: 'Unable to resend verification email right now.' },
      { status: 500 }
    );
  }
}
