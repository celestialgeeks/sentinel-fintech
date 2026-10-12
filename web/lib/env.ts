/**
 * Browser-visible deployment configuration.
 *
 * Three values, all public by design. `NEXT_PUBLIC_API_URL` is the Sentinel API
 * origin; the two Supabase values are the project URL and the *publishable* key,
 * which Supabase expects to be embedded in a client — it authorises calls to
 * GoTrue, it does not authenticate anyone. The service-role key never appears
 * here: it can mint and delete merchant accounts and stays on the API server.
 *
 * Defaults point at a local `src.scripts.dev_server` run so `npm run dev` works
 * with no `.env.local`. A production build with no value set would silently ship
 * a login form that posts to a developer's laptop, so {@link missingConfig} is
 * checked at render time and surfaced on the auth screens.
 */

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");

export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when Google sign-in can be offered at all. */
export const oauthConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Names of the variables that are unset, for the operator-facing warning. */
export function missingConfig(): string[] {
  const missing: string[] = [];
  if (!process.env.NEXT_PUBLIC_API_URL) missing.push("NEXT_PUBLIC_API_URL");
  if (!SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!SUPABASE_ANON_KEY) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  return missing;
}
