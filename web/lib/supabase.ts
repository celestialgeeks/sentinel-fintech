/**
 * Google sign-in, from the browser's side.
 *
 * Supabase is the identity provider and Sentinel is the resource server, which
 * splits the flow in two. The browser does the OAuth dance with Supabase —
 * `supabase-js` holds the PKCE verifier, so the code exchange happens where the
 * verifier was generated and the API never has to see Google's client secret.
 * Sentinel's job starts *after* the redirect: it verifies the access token
 * against the project's JWKS and decides which merchant desk that identity may
 * read. That second half is `POST /api/v1/auth/link`, and it is the only thing
 * that turns "a Google account" into "a portal session".
 *
 * The client is created lazily and returns `null` when the two public values are
 * unset. A deployment without them is a deployment without Google, and the login
 * screen hides the button rather than rendering one that throws on click.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { auth } from "./api";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./env";
import { saveSession } from "./session";
import type { MeResponse } from "./types";

let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client === undefined) {
    client = SUPABASE_URL && SUPABASE_ANON_KEY
      ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: {
            // PKCE keeps the OAuth code verifier and exchanger in the browser
            // that started the flow. Without this, Supabase can return an implicit
            // redirect containing no `code`, while the callback page correctly
            // expects PKCE code exchange.
            flowType: "pkce",
            // The portal keeps its own copy of the session in cookies (see
            // `lib/session.ts`) so server components can read it; letting
            // supabase-js also run its auto-refresh loop would race that copy
            // with a second, invisible rotation of the same refresh token.
            autoRefreshToken: false,
            persistSession: true,
            detectSessionInUrl: false,
          },
        })
      : null;
  }
  return client;
}

/** Where Supabase sends the browser back to. Must be in the project's allowlist. */
export function callbackUrl(): string {
  if (typeof window === "undefined") return "/auth/callback";
  return `${window.location.origin}/auth/callback`;
}

/**
 * Start the Google flow.
 *
 * `skipBrowserRedirect` is the point: supabase-js builds the authorisation URL
 * but leaves the navigation to us, so a failure while building it (a provider
 * that is switched off in the dashboard, say) surfaces as an error message on the
 * login screen instead of a dead redirect the merchant cannot read.
 */
export async function beginGoogleSignIn(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Google sign-in is not configured on this deployment");

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(), skipBrowserRedirect: true },
  });
  if (error) throw new Error(error.message);
  if (!data?.url) throw new Error("the auth server returned no sign-in URL");

  window.location.assign(data.url);
}

/**
 * Finish the Google flow on `/auth/callback`.
 *
 * Returns the portal's view of the merchant, having already stored the session.
 * A code that is missing or already spent is not an error worth a stack trace —
 * it means the merchant reloaded a callback URL or pasted one, so the message
 * points them back at the login screen.
 */
export async function completeGoogleSignIn(): Promise<MeResponse> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Google sign-in is not configured on this deployment");

  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const oauthError = params.get("error_description") ?? params.get("error");
  if (oauthError) throw new Error(oauthError);
  if (!code) throw new Error("this sign-in link is no longer valid — please try again");

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw new Error(error.message);
  const session = data.session;
  if (!session?.access_token) throw new Error("the auth server returned no session");

  // The identity is proven; the workspace is still Sentinel's decision. This call
  // either finds the merchant's existing account or opens a desk for a new one,
  // and it is safe to repeat — a second Google return must not create a second
  // workspace.
  const me = await auth.linkGoogle(session.access_token);

  saveSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    token_type: "bearer",
    expires_in: session.expires_in ?? 3600,
    user: me.user,
    merchants: me.merchants,
  });

  return me;
}
