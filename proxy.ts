import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import createIntlMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

// Next.js 16 renamed `middleware.ts` to `proxy.ts` (same mechanism, new name/export --
// see the framework's own migration note). The auth check here is a UX-only gate: it
// only ever looks at a non-sensitive, frontend-origin hint cookie
// (lib/auth/token-store.ts), never the real access/refresh token -- the API is the
// actual security boundary regardless (architecture doc §13).
const APP_ROUTES = ['/todos', '/calendar', '/sections', '/settings'];
const AUTH_ROUTES = ['/login', '/signup'];

const intlMiddleware = createIntlMiddleware(routing);
const localePattern = new RegExp(`^/(${routing.locales.join('|')})(/.*)?$`);

export function proxy(request: NextRequest) {
  // Let next-intl resolve the locale segment first. If the URL is missing or has the
  // wrong locale prefix, it returns a redirect -- return that immediately and let the
  // auth check run on the follow-up request, once the pathname is locale-correct.
  const intlResponse = intlMiddleware(request);
  if (intlResponse.headers.get('location')) return intlResponse;

  const { pathname } = request.nextUrl;
  const match = pathname.match(localePattern);
  const locale = match?.[1] ?? routing.defaultLocale;
  const bare = match?.[2] || '/';
  const loggedIn = request.cookies.has('wp_logged_in');

  if (APP_ROUTES.some((route) => bare.startsWith(route)) && !loggedIn) {
    return NextResponse.redirect(new URL(`/${locale}/login`, request.url));
  }

  if (AUTH_ROUTES.some((route) => bare.startsWith(route)) && loggedIn) {
    return NextResponse.redirect(new URL(`/${locale}/todos`, request.url));
  }

  return intlResponse;
}

export const config = {
  // Broad on purpose -- next-intl needs to see every navigable path (prefixed or not)
  // to add/validate the locale segment, not just the previously auth-gated ones.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
