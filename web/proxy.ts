import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, EXPIRES_COOKIE, REFRESH_COOKIE } from "@/lib/session";

/**
 * Route guard for the merchant desk.
 *
 * This is a *presence* check, not a verification. The portal's API verifies every
 * request's signature against Supabase's JWKS, and this layer cannot do that
 * cheaply — it runs on the edge for every matched request, and fetching a JWKS
 * per navigation would make the first paint depend on another party's
 * availability. What it can do is the part that belongs to it: stop rendering an
 * authenticated shell's layout for someone who has no session at all, so an
 * unauthenticated visitor never sees a skeleton dashboard that then fills with
 * errors.
 *
 * An expired access token with a live refresh token is deliberately let through.
 * The desk then refreshes on its first data call rather than throwing a working
 * session out to the login screen every hour.
 *
 * (Next 16 renamed this convention from `middleware.ts` to `proxy.ts`; the
 * behaviour is unchanged.)
 */

const PROTECTED = /^\/dashboard(\/|$)/;
const AUTH_PAGES = /^\/(login|signup)(\/|$)/;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  const expiresAt = Number(request.cookies.get(EXPIRES_COOKIE)?.value ?? 0);
  const accessLooksLive =
    Boolean(access) && Number.isFinite(expiresAt) && expiresAt > Math.floor(Date.now() / 1000);
  const signedIn = accessLooksLive || Boolean(refresh);

  if (PROTECTED.test(pathname) && !signedIn) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}&reason=required`;
    return NextResponse.redirect(url);
  }

  // Someone with a session has no reason to see the sign-in form again.
  if (AUTH_PAGES.test(pathname) && signedIn) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  // The callback page is deliberately not matched: establishing a session is its
  // entire job, so it has to stay reachable without one.
  matcher: ["/dashboard/:path*", "/login", "/signup"],
};
