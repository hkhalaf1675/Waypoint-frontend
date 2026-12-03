import { getAccessToken, setAccessToken } from './auth/token-store';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8121';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

async function parseErrorBody(res: Response): Promise<{ code: string; message: string; details?: unknown }> {
  try {
    const body = await res.json();
    return body.error ?? { code: 'UNKNOWN', message: res.statusText };
  } catch {
    return { code: 'UNKNOWN', message: res.statusText };
  }
}

let refreshPromise: Promise<boolean> | null = null;

/** Silent refresh via the httpOnly cookie the browser already sends. Deduplicated: a
 * burst of 401s from several in-flight requests triggers exactly one refresh call. */
async function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) {
          setAccessToken(null);
          return false;
        }
        const body = await res.json();
        setAccessToken(body.accessToken);
        return true;
      })
      .catch(() => {
        setAccessToken(null);
        return false;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Skip the 401-triggers-refresh-and-retry dance -- used by auth endpoints
   * themselves, where a 401 means "wrong password," not "token expired." */
  skipAuthRetry?: boolean;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { body, skipAuthRetry, headers, ...rest } = options;

  // Reads getAccessToken() fresh on every call -- not closed over once -- so the retry
  // after a refresh actually sends the NEW token, not the expired one that triggered it.
  const doFetch = () => {
    const accessToken = getAccessToken();
    return fetch(`${API_URL}${path}`, {
      // The browser's own HTTP cache can serve a stale GET via a 304 revalidation
      // after a mutation changes the same resource -- TanStack Query already owns
      // caching at the app layer, so the transport layer shouldn't also cache.
      cache: 'no-store',
      ...rest,
      credentials: 'include', // carries the httpOnly refresh cookie to /auth/refresh
      headers: {
        // A FormData body (file uploads) must NOT get an explicit Content-Type: the
        // browser sets its own `multipart/form-data; boundary=...` when it serializes
        // the body, and an explicit header here would override that with one missing
        // the boundary, which the server can't parse.
        ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  };

  let res = await doFetch();

  if (res.status === 401 && !skipAuthRetry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await doFetch();
    }
  }

  if (!res.ok) {
    const error = await parseErrorBody(res);
    throw new ApiError(res.status, error.code, error.message, error.details);
  }

  // Some 200s carry an empty body (a handler that resolves void), not just 204s.
  // res.json() on an empty body throws "Unexpected end of JSON input" -- read as text
  // first and only parse if there's content, rather than relying on every endpoint
  // remembering to use 204 for an empty response.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
