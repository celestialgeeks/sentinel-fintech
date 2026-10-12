"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/auth-ui";
import { completeGoogleSignIn } from "@/lib/supabase";

/**
 * The landing half of the Google flow.
 *
 * Supabase returns here with `?code=`, which is single-use: exchanging it twice
 * burns the session. React StrictMode deliberately mounts effects twice in
 * development, so the work is guarded by a ref rather than left to run on every
 * mount — without that, the page would fail only in dev and look fine in
 * production, which is the worst possible way for an auth bug to hide.
 *
 * Nothing renders until the exchange resolves or rejects. A spinner is honest
 * here; a form would imply the merchant has a choice to make.
 */
export default function OAuthCallbackPage() {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    completeGoogleSignIn()
      .then(() => {
        router.replace("/dashboard");
        router.refresh();
      })
      .catch((caught) => {
        setError(caught instanceof Error ? caught.message : "Google sign-in could not be completed");
      });
  }, [router]);

  if (error) {
    return (
      <div className="flex flex-col gap-5">
        <h2 className="font-serif text-2xl italic text-ink-50">Google sign-in did not finish</h2>
        <FormAlert>{error}</FormAlert>
        <p className="text-sm leading-relaxed text-ink-300">
          If you already have an account with this email and a password, sign in that way first —
          linking Google to an existing desk happens from the password session.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className="inline-flex items-center rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover"
          >
            Back to sign-in
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center rounded-xl border border-line-strong px-4 py-2.5 text-sm text-ink-50 transition-colors hover:border-gold/50"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 py-10 text-center">
      <Loader2 className="size-5 animate-spin text-gold" aria-hidden="true" />
      <p className="text-sm text-ink-300">Opening your workspace…</p>
    </div>
  );
}
