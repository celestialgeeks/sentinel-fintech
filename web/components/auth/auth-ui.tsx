"use client";

import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Shared chrome for the sign-in, sign-up, and callback screens.
 *
 * One file so the three screens cannot drift apart: the same field rhythm, the
 * same error voice, the same gold-on-noir focus ring the rest of the site uses.
 */

export const fieldClass =
  "w-full rounded-xl border border-line bg-glass px-4 py-3 font-mono text-sm text-ink-50 " +
  "placeholder:text-ink-500/70 transition-colors focus:border-gold/60 focus:bg-glass-strong " +
  "focus:outline-none focus:ring-2 focus:ring-gold/20 aria-[invalid=true]:border-block/60 " +
  "aria-[invalid=true]:focus:ring-block/20 disabled:opacity-60";

export const labelClass = "mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-ink-300";

export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{hint}</p> : null}
    </div>
  );
}

/**
 * A failure the merchant can act on.
 *
 * The API's `detail` strings are already written for humans — "email or password
 * is incorrect", "that password is not strong enough" — so they are shown as
 * given. Only the transport-level message is ours, and it says what to do rather
 * than naming an HTTP status.
 */
export function FormAlert({
  kind = "error",
  children,
}: {
  kind?: "error" | "info";
  children: React.ReactNode;
}) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm leading-relaxed",
        kind === "error"
          ? "border-block/25 bg-block/[0.07] text-ink-50"
          : "border-line bg-glass text-ink-300",
      )}
    >
      <AlertCircle
        className={cn("mt-0.5 size-4 shrink-0", kind === "error" ? "text-block" : "text-ink-500")}
        aria-hidden="true"
      />
      <span>{children}</span>
    </div>
  );
}

export function SubmitButton({
  pending,
  children,
  as = "button",
  href,
}: {
  pending: boolean;
  children: React.ReactNode;
  as?: "button" | "link";
  href?: string;
}) {
  if (as === "link" && href) {
    return (
      <Link
        href={href}
        className="inline-flex w-full items-center justify-center rounded-xl bg-gold px-4 py-3 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover"
      >
        {children}
      </Link>
    );
  }
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-4 py-3 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

/** Divider that names what it separates — a bare line reads as unfinished. */
export function OrDivider({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      <span className="text-[10px] uppercase tracking-[0.22em] text-ink-500">{children}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
