import { NextResponse } from 'next/server';
import { ForgotPasswordSchema } from '@/lib/auth-schemas';
import { generateSecureToken, hashToken } from '@/lib/server/crypto';
import { sendPasswordResetEmail } from '@/lib/server/email';
import { getAuthStore } from '@/lib/server/store';
import { generateId } from '@/lib/utils';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ForgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const store = getAuthStore();
    const user = await store.findUserByEmail(parsed.data.email);

    let devResetUrl: string | undefined;

    if (user) {
      await store.invalidateUserTokens(user.id, 'password_reset');
      const rawToken = generateSecureToken(32);
      await store.createToken({
        id: generateId('tok'),
        userId: user.id,
        email: user.email,
        purpose: 'password_reset',
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1 hour
        createdAt: new Date().toISOString(),
        usedAt: null,
      });

      const emailResult = await sendPasswordResetEmail(user.email, user.name, rawToken);
      devResetUrl = emailResult.devPreviewUrl;
    }

    // Always return generic message to prevent email enumeration
    return NextResponse.json({
      message:
        'If an account exists for that email, we have sent password reset instructions.',
      devResetUrl,
    });
  } catch (err) {
    console.error('[POST /api/auth/forgot-password]', err);
    return NextResponse.json(
      { error: 'Unable to process password reset right now.' },
      { status: 500 }
    );
  }
}
