/**
 * The access token lives here only -- a module-level variable, never localStorage, so
 * an XSS bug can't read it out (architecture doc §13, "Token storage"). It doesn't
 * survive a full page reload; refreshAccessToken() below re-derives it from the
 * httpOnly refresh cookie, which the browser already carries automatically.
 *
 * A module-level singleton instead of React context: auth state needs to be readable
 * from plain functions (the fetch wrapper) that aren't necessarily inside a component,
 * and it must survive route transitions without re-render churn.
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
  // A plain, non-httpOnly, frontend-origin-only cookie -- NOT a security boundary, just
  // a UX hint so proxy.ts can decide whether to redirect to /login without guessing.
  // The real check always happens at the API, via the httpOnly refresh cookie it owns.
  if (typeof document !== 'undefined') {
    if (token) {
      document.cookie = 'wp_logged_in=1; path=/; samesite=lax';
    } else {
      document.cookie = 'wp_logged_in=; path=/; max-age=0';
    }
  }
}
