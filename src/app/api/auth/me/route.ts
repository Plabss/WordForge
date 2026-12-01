import { NextResponse } from 'next/server';
import { getServerSession, toPublicUser } from '@/lib/server/session';
import { getAuthStore } from '@/lib/server/store';

export async function GET() {
  const googleConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );

  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ user: null, googleConfigured });
    }

    const store = getAuthStore();
    const record = await store.findUserById(session.sub);
    if (!record) {
      return NextResponse.json({ user: null, googleConfigured });
    }

    return NextResponse.json({
      user: toPublicUser(record),
      googleConfigured,
    });
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    return NextResponse.json({ user: null, googleConfigured });
  }
}
