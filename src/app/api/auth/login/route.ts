import { NextResponse } from 'next/server';
import { LoginSchema } from '@/lib/auth-schemas';
import { verifyPassword } from '@/lib/server/crypto';
import {
  attachSessionCookie,
  signSessionToken,
  toPublicUser,
} from '@/lib/server/session';
import { getAuthStore } from '@/lib/server/store';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid login credentials' },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const store = getAuthStore();
    const user = await store.findUserByEmail(email);

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        {
          error:
            'This account was created with Google. Please use "Continue with Google" or reset your password to add password login.',
        },
        { status: 400 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const sessionJwt = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
    });

    const response = NextResponse.json({ user: toPublicUser(user) });
    attachSessionCookie(response, sessionJwt);
    return response;
  } catch (err) {
    console.error('[POST /api/auth/login]', err);
    return NextResponse.json(
      { error: 'Unable to sign in right now. Please try again.' },
      { status: 500 }
    );
  }
}
