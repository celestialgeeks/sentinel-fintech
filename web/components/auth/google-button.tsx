"use client";

import { useState } from "react";

import { FormAlert } from "@/components/auth/auth-ui";
import { oauthConfigured } from "@/lib/env";
import { beginGoogleSignIn } from "@/lib/supabase";

/**
 * The Google kickoff.
 *
 * Renders nothing when the two public Supabase values are absent — a button that
 * can only fail is worse than no button, and the password form already works.
 *
 * There is no success path here on purpose: `signInWithOAuth` hands the browser
 * to Google, and everything after that belongs to `/auth/callback`. The only
 * thing this screen can report is a flow that never started, which is almost
 * always the provider being switched off in the Supabase dashboard.
 */
export function GoogleButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!oauthConfigured) return null;

  async function onClick() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await beginGoogleSignIn();
      // No setState on success: the document is about to be Google's.
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Google sign-in could not start");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <FormAlert>{error}</FormAlert> : null}
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-line-strong bg-glass px-4 py-3 text-sm font-medium text-ink-50 transition-colors hover:border-gold/50 hover:bg-glass-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {/* Google's four-colour G, drawn inline: no third-party asset to fetch and
            no icon font to block first paint. */}
        <svg viewBox="0 0 18 18" className="size-4" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62Z"
          />
          <path
            fill="#34A853"
            d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.02-3.7H.96v2.34A9 9 0 0 0 9 18Z"
          />
          <path
            fill="#FBBC05"
            d="M3.98 10.72a5.4 5.4 0 0 1 0-3.44V4.94H.96a9 9 0 0 0 0 8.12l3.02-2.34Z"
          />
          <path
            fill="#EA4335"
            d="M9 3.58c1.32 0 2.5.46 3.44 1.35l2.58-2.59C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.94l3.02 2.34C4.68 5.16 6.66 3.58 9 3.58Z"
          />
        </svg>
        {pending ? "Redirecting to Google…" : "Continue with Google"}
      </button>
    </div>
  );
}

export default GoogleButton;
