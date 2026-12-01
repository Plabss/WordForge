import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  attachSessionCookie,
  OAUTH_STATE_COOKIE_NAME,
  signSessionToken,
} from '@/lib/server/session';
import { getAuthStore } from '@/lib/server/store';
import { generateId } from '@/lib/utils';
import type { StoredUserRecord } from '@/types/auth';

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/$/, '');

  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  if (oauthError) {
    return NextResponse.redirect(`${baseUrl}/login?error=google_cancelled`);
  }

  const cookieStore = await cookies();
  const stateCookieRaw = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;

  let expectedState = '';
  let nextPath = '/';
  try {
    if (stateCookieRaw) {
      const parsed = JSON.parse(stateCookieRaw) as { state: string; next?: string };
      expectedState = parsed.state;
      if (parsed.next && parsed.next.startsWith('/') && !parsed.next.startsWith('//')) {
        nextPath = parsed.next;
      }
    }
  } catch {
    expectedState = '';
  }

  if (!code || !returnedState || !expectedState || returnedState !== expectedState) {
    return NextResponse.redirect(`${baseUrl}/login?error=google_state_mismatch`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${baseUrl}/login?error=google_not_configured`);
  }

  try {
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${baseUrl}/login?error=google_token_failed`);
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(`${baseUrl}/login?error=google_token_failed`);
    }

    const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      return NextResponse.redirect(`${baseUrl}/login?error=google_profile_failed`);
    }

    const profile = (await userInfoRes.json()) as GoogleUserInfo;
    if (!profile.sub || !profile.email) {
      return NextResponse.redirect(`${baseUrl}/login?error=google_profile_failed`);
    }

    const store = getAuthStore();
    const normalizedEmail = profile.email.toLowerCase();
    let user =
      (await store.findUserByGoogleId(profile.sub)) ??
      (await store.findUserByEmail(normalizedEmail));

    const now = new Date().toISOString();

    if (user) {
      const providers = user.providers.includes('google')
        ? user.providers
        : [...user.providers, 'google' as const];
      user =
        (await store.updateUser(user.id, {
          googleId: profile.sub,
          providers,
          emailVerified: true,
          avatarUrl: profile.picture ?? user.avatarUrl,
          name: user.name || profile.name || normalizedEmail.split('@')[0],
        })) ?? user;
    } else {
      const newRecord: StoredUserRecord = {
        id: generateId('usr'),
        email: normalizedEmail,
        name: profile.name || normalizedEmail.split('@')[0],
        avatarUrl: profile.picture,
        emailVerified: Boolean(profile.email_verified ?? true),
        providers: ['google'],
        googleId: profile.sub,
        createdAt: now,
        updatedAt: now,
        lastSyncedAt: null,
      };
      user = await store.createUser(newRecord);
    }

    const sessionJwt = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
    });

    const destination = new URL(nextPath, baseUrl);
    destination.searchParams.set('synced', 'google');

    const response = NextResponse.redirect(destination.toString());
    attachSessionCookie(response, sessionJwt);
    response.cookies.set(OAUTH_STATE_COOKIE_NAME, '', {
      httpOnly: true,
      path: '/',
      maxAge: 0,
    });
    return response;
  } catch (err) {
    console.error('[GET /api/auth/google/callback]', err);
    return NextResponse.redirect(`${baseUrl}/login?error=google_callback_error`);
  }
}
