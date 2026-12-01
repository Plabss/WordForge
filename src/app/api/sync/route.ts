import { NextResponse } from 'next/server';
import { SyncPushSchema } from '@/lib/auth-schemas';
import { ExportBundleSchema } from '@/lib/schemas';
import { getServerSession } from '@/lib/server/session';
import { getAuthStore } from '@/lib/server/store';
import { mergeStudyBundles } from '@/lib/sync-merge';

/**
 * GET /api/sync
 * Returns the authenticated user's cloud-synced WordForge data.
 * Strictly isolated by session.sub (userId).
 */
export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const store = getAuthStore();
    const doc = await store.getUserSyncData(session.sub);
    const normalizedCloud = doc?.bundle
      ? ExportBundleSchema.safeParse(doc.bundle)
      : null;

    return NextResponse.json({
      bundle: normalizedCloud?.success ? normalizedCloud.data : doc?.bundle ?? null,
      updatedAt: doc?.updatedAt ?? null,
    });
  } catch (err) {
    console.error('[GET /api/sync]', err);
    return NextResponse.json(
      { error: 'Unable to load cloud sync data.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/sync
 * Safely merges incoming local/guest IndexedDB study data with the user's cloud record
 * without duplication or data loss, persists it, and returns the unified canonical bundle.
 */
export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = SyncPushSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid sync payload: ' + (parsed.error.issues[0]?.message || 'malformed data') },
        { status: 400 }
      );
    }

    const store = getAuthStore();
    const existingCloud = await store.getUserSyncData(session.sub);
    const parsedCloud = existingCloud?.bundle
      ? ExportBundleSchema.safeParse(existingCloud.bundle)
      : null;
    const cleanCloudBundle = parsedCloud?.success
      ? parsedCloud.data
      : existingCloud?.bundle ?? null;

    const { merged, stats } = mergeStudyBundles(parsed.data.bundle, cleanCloudBundle);

    const saved = await store.saveUserSyncData(session.sub, merged);

    return NextResponse.json({
      bundle: saved.bundle,
      updatedAt: saved.updatedAt,
      stats,
    });
  } catch (err) {
    console.error('[POST /api/sync]', err);
    return NextResponse.json(
      { error: 'Unable to sync study data right now.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/sync
 * Permanently resets the authenticated user's cloud study progress in MongoDB.
 */
export async function DELETE() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const store = getAuthStore();
    await store.clearUserSyncData(session.sub);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/sync]', err);
    return NextResponse.json(
      { error: 'Unable to reset cloud progress right now.' },
      { status: 500 }
    );
  }
}
