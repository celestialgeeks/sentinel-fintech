/**
 * Where a merchant's Supabase session lives in the browser.
 *
 * The API hands back `access_token` / `refresh_token` (see `AuthResponse` in
 * `src/portal/schemas/auth.py`) and authenticates every call with the access
 * token as a `Bearer` credential, so the frontend has to hold both somewhere
 * that survives a page load *and* is readable by the server component that
 * renders `/dashboard`. Cookies are the only storage that satisfies both, which
 * is also what `supabase-js` defaults to.
 *
 * They are deliberately **not** `httpOnly`. The portal's own JavaScript has to
 * attach the bearer token to cross-origin `fetch` calls against the API, and an
 * `httpOnly` cookie cannot be read to do that — the alternative is a proxy route
 * for every endpoint. The exposure is bounded: a Supabase access token expires
 * after an hour, `SameSite=Lax` keeps it from riding on cross-site POSTs, and
 * the service-role key that could actually damage an account is never sent to a
 * browser. Anything genuinely long-lived stays server-side.
 */

import type { AuthResponse } from "./types";

export const ACCESS_COOKIE = "sentinel_access";
export const REFRESH_COOKIE = "sentinel_refresh";
export const EXPIRES_COOKIE = "sentinel_expires_at";

/** Refresh tokens outlive the access token by design; Supabase rotates them on use. */
const REFRESH_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const isSecure = typeof window !== "undefined" && window.location.protocol === "https:";

function setCookie(name: string, value: string, maxAgeSeconds: number): void {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `path=/`,
    `max-age=${maxAgeSeconds}`,
    `samesite=lax`,
  ];
  if (isSecure) parts.push("secure");
  document.cookie = parts.join("; ");
}

function deleteCookie(name: string): void {
  document.cookie = `${name}=; path=/; max-age=0`;
}

/** Persist a fresh session. Called after login, signup, refresh, and Google return. */
export function saveSession(auth: AuthResponse): void {
  const accessAge = Math.max(30, auth.expires_in - 60);
  setCookie(ACCESS_COOKIE, auth.access_token, accessAge);
  setCookie(REFRESH_COOKIE, auth.refresh_token, REFRESH_MAX_AGE_SECONDS);
  setCookie(EXPIRES_COOKIE, String(Math.floor(Date.now() / 1000) + accessAge), accessAge);
}

export function clearSession(): void {
  deleteCookie(ACCESS_COOKIE);
  deleteCookie(REFRESH_COOKIE);
  deleteCookie(EXPIRES_COOKIE);
}

/** Read a session cookie from either side of the render boundary. */
export function readCookie(name: string, serverStore?: { get: (k: string) => string | undefined }): string | null {
  if (serverStore) return serverStore.get(name) ?? null;
  if (typeof document === "undefined") return null;
  const match = document.cookie.split("; ").find((pair) => pair.startsWith(`${name}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch {
    return null;
  }
}

export function accessToken(serverStore?: { get: (k: string) => string | undefined }): string | null {
  return readCookie(ACCESS_COOKIE, serverStore);
}

export function refreshToken(serverStore?: { get: (k: string) => string | undefined }): string | null {
  return readCookie(REFRESH_COOKIE, serverStore);
}

/**
 * True when the access token is gone or within 30s of expiry.
 *
 * Only a hint: the API is the authority and a clock-skewed browser that thinks
 * the token is still valid simply gets a `401`, which the fetch wrapper handles.
 */
export function sessionLooksExpired(): boolean {
  const raw = readCookie(EXPIRES_COOKIE);
  if (!raw) return true;
  const at = Number.parseInt(raw, 10);
  if (!Number.isFinite(at)) return true;
  return at - 30 < Math.floor(Date.now() / 1000);
}
