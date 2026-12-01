import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/server/session';

const PROTECTED_PAGES = ['/account'];
const AUTH_ONLY_GUEST_PAGES = ['/login', '/signup'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // Protect cloud sync API at the edge as defense-in-depth
  if (pathname.startsWith('/api/sync') && !session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  // Redirect unauthenticated users away from protected pages
  if (PROTECTED_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    if (!session) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Redirect authenticated users away from login/signup pages
  if (AUTH_ONLY_GUEST_PAGES.includes(pathname) && session) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/account/:path*', '/api/sync/:path*', '/login', '/signup'],
};
