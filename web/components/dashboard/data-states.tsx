"use client";

import { AlertTriangle, Inbox, Loader2, RotateCw } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The three non-happy states every panel can be in, in one place.
 *
 * A desk that only renders data teaches you nothing when the API is down, and
 * "no rows" is a different sentence from "could not load". Each screen gets these
 * for free rather than inventing its own spinner, which is also what makes a
 * loading flash identifiable when it happens.
 */

export function PanelSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)} aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-2 text-xs text-ink-500">
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
        Loading…
      </div>
      {Array.from({ length: lines }).map((_, index) => (
        <div key={index} className="h-8 animate-pulse rounded-lg bg-white/[0.04]" />
      ))}
    </div>
  );
}

export function PanelError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-block/25 bg-block/[0.06] p-4">
      <p className="flex items-start gap-2 text-sm leading-relaxed text-ink-50">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-block" aria-hidden />
        {message}
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-ink-300 transition-colors hover:border-gold/50 hover:text-ink-50"
        >
          <RotateCw className="size-3.5" aria-hidden />
          Try again
        </button>
      ) : null}
    </div>
  );
}

/**
 * A genuinely empty list, said plainly.
 *
 * Distinct from an error on purpose: a merchant with no holds has good news, and
 * rendering it as a failure would train them to distrust the screen.
 */
export function PanelEmpty({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-6 py-10 text-center">
      <Inbox className="size-5 text-ink-500" aria-hidden />
      <p className="text-sm font-medium text-ink-50">{title}</p>
      <p className="max-w-sm text-xs leading-relaxed text-ink-500">{body}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/** Verdict pill. Colour is always paired with the word — never hue alone. */
export function VerdictPill({ verdict, className }: { verdict: string; className?: string }) {
  const tone =
    verdict === "ALLOW"
      ? "border-allow/30 bg-allow/10 text-allow"
      : verdict === "HOLD"
        ? "border-hold/30 bg-hold/10 text-hold"
        : verdict === "BLOCK"
          ? "border-block/30 bg-block/10 text-block"
          : "border-line bg-white/[0.04] text-ink-300";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider",
        tone,
        className,
      )}
    >
      {verdict}
    </span>
  );
}

/** Degraded means a required vendor did not answer — the verdict is not complete. */
export function DegradedTag() {
  return (
    <span
      title="A required data source did not answer, so this verdict is missing a signal."
      className="inline-flex items-center rounded-full border border-degraded/30 bg-degraded/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-degraded"
    >
      degraded
    </span>
  );
}
