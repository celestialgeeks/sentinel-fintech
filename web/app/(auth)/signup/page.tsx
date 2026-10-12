"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { GoogleButton } from "@/components/auth/google-button";
import { Field, fieldClass, FormAlert, OrDivider, SubmitButton } from "@/components/auth/auth-ui";
import { ApiError, auth } from "@/lib/api";
import { oauthConfigured } from "@/lib/env";

/**
 * Create an account and its first workspace.
 *
 * Signup is not just a credential: the API creates a GoTrue user, a `merchants`
 * row, and the owner membership that ties them together, and rolls the remote
 * half back if the local half fails. The two fields that carry that weight are
 * called out here rather than hidden in an advanced panel:
 *
 * - **Merchant key** is the `merchant_id` your bot already sends. Leave it blank
 *   and one is generated; set it and an existing bot keeps working unchanged.
 *   It is claimed once and for all, because two desks sharing a key would share
 *   a ledger.
 * - **Password** must be at least 12 characters. That is Supabase's policy, not
 *   this form's, so the counter says so before the server refuses it.
 */

const MIN_PASSWORD = 12;
const COUNTRIES = ["IN", "AE", "SG", "TH", "VN", "MY", "BD", "PK", "NP", "LK"];

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    business_name: "",
    country: "IN",
    merchant_key: "",
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((previous) => ({ ...previous, [key]: event.target.value }));

  const tooShort = form.password.length > 0 && form.password.length < MIN_PASSWORD;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (form.password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters — Supabase enforces this.`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await auth.signup({
        email: form.email,
        password: form.password,
        name: form.name.trim() || undefined,
        business_name: form.business_name.trim() || undefined,
        country: form.country.toUpperCase(),
        // Empty string means "generate one"; the API treats a blank as absent.
        merchant_key: form.merchant_key.trim() || undefined,
      });
      router.replace("/dashboard");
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
        <h2 className="font-serif text-2xl italic text-ink-50">Open a merchant desk</h2>
        <p className="mt-1.5 text-sm text-ink-300">
          One workspace per P2P account. Add the rest after you are in.
        </p>
      </div>

      {error ? <FormAlert>{error}</FormAlert> : null}

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4" noValidate>
        <Field id="name" label="Your name">
          <input
            id="name"
            type="text"
            autoComplete="name"
            value={form.name}
            onChange={set("name")}
            placeholder="Optional"
            className={fieldClass}
            disabled={pending}
          />
        </Field>

        <Field id="email" label="Work email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={set("email")}
            placeholder="desk@yourname.in"
            className={fieldClass}
            disabled={pending}
          />
        </Field>

        <Field
          id="password"
          label="Password"
          hint={
            <span className={tooShort ? "text-hold" : undefined}>
              {tooShort
                ? `${MIN_PASSWORD - form.password.length} more character${MIN_PASSWORD - form.password.length === 1 ? "" : "s"}.`
                : `At least ${MIN_PASSWORD} characters. Held by Supabase Auth — Sentinel never stores it.`}
            </span>
          }
        >
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            value={form.password}
            onChange={set("password")}
            placeholder="Choose one now"
            className={fieldClass}
            aria-invalid={tooShort || undefined}
            disabled={pending}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Field id="business_name" label="Desk name">
            <input
              id="business_name"
              type="text"
              value={form.business_name}
              onChange={set("business_name")}
              placeholder="My P2P desk"
              className={fieldClass}
              disabled={pending}
            />
          </Field>

          <Field id="country" label="Country">
            <select
              id="country"
              value={form.country}
              onChange={set("country")}
              className={`${fieldClass} sm:w-24`}
              disabled={pending}
            >
              {COUNTRIES.map((code) => (
                <option key={code} value={code} className="bg-canvas text-ink-50">
                  {code}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          id="merchant_key"
          label="Merchant key"
          hint="The merchant_id your bot already sends. Leave blank to get a generated one; set it to keep existing payloads working. It cannot be reused by another account."
        >
          <input
            id="merchant_key"
            type="text"
            spellCheck={false}
            value={form.merchant_key}
            onChange={set("merchant_key")}
            placeholder="auto-generated"
            className={fieldClass}
            disabled={pending}
          />
        </Field>

        <SubmitButton pending={pending}>Create workspace</SubmitButton>
      </form>

      {oauthConfigured ? (
        <div className="mt-5 flex flex-col gap-5">
          <OrDivider>or</OrDivider>
          <GoogleButton />
        </div>
      ) : null}

      <p className="mt-7 text-center text-sm text-ink-300">
        Already have a desk?{" "}
        <Link href="/login" className="text-gold underline-offset-4 hover:text-gold-hover hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
