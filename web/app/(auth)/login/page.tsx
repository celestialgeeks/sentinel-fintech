"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { GoogleButton } from "@/components/auth/google-button";
import { Field, fieldClass, FormAlert, OrDivider, SubmitButton } from "@/components/auth/auth-ui";
import { ApiError, auth } from "@/lib/api";
import { missingConfig, oauthConfigured } from "@/lib/env";

/**
 * Sign in with the credentials Supabase holds.
 *
 * The form deliberately does not guess whether an email is registered. GoTrue
 * answers a wrong password and an unknown account identically and the API keeps
 * that property, so the message here is the server's own — anything more specific
 * would turn the login screen into an account enumerator.
 *
 * `useSearchParams` needs a Suspense boundary above it or the build fails on a
 * statically rendered route, which is why this page is a thin wrapper.
 */

/** Only a path on this site, so `?next=` cannot be turned into an open redirect. */
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
  return raw;
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const reason = params.get("reason");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unset = missingConfig();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await auth.login(email, password);
      router.replace(next);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Sentinel could not be reached. Check your connection and try again.",
      );
      setPending(false);
    }
  }

  return (
    <>
      <div className="mb-7">
        <h2 className="font-serif text-2xl italic text-ink-50">Merchant sign-in</h2>
        <p className="mt-1.5 text-sm text-ink-300">
          One login, every desk you are a member of.
        </p>
      </div>

      {reason === "expired" ? (
        <FormAlert kind="info">Your session expired. Sign in again to reopen the desk.</FormAlert>
      ) : null}
      {reason === "required" ? (
        <FormAlert kind="info">Sign in to open your workspace.</FormAlert>
      ) : null}
      {unset.length ? (
        <FormAlert>
          This deployment is missing {unset.join(", ")}, so no request can reach the API.
        </FormAlert>
      ) : null}
      {error ? <FormAlert>{error}</FormAlert> : null}

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4" noValidate>
        <Field id="email" label="Email">
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="desk@yourname.in"
            className={fieldClass}
            disabled={pending}
          />
        </Field>

        <Field id="password" label="Password">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your Supabase password"
            className={fieldClass}
            disabled={pending}
          />
        </Field>

        <SubmitButton pending={pending}>Open the desk</SubmitButton>
      </form>

      {oauthConfigured ? (
        <div className="mt-5 flex flex-col gap-5">
          <OrDivider>or</OrDivider>
          <GoogleButton />
        </div>
      ) : null}

      <p className="mt-7 text-center text-sm text-ink-300">
        No workspace yet?{" "}
        <Link href="/signup" className="text-gold underline-offset-4 hover:text-gold-hover hover:underline">
          Create a merchant account
        </Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-glass" />}>
      <LoginForm />
    </Suspense>
  );
}
