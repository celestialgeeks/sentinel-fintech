"use client";

import Link from "next/link";
import { Compass } from "lucide-react";

import { PortalHeader } from "@/components/dashboard/portal-header";
import { PanelError, PanelSkeleton } from "@/components/dashboard/data-states";
import type { Resource } from "@/lib/hooks";

/**
 * The frame every desk screen shares: header, title, and the three non-data
 * states handled once instead of in eleven files.
 *
 * `showWindow={false}` is passed by the live queues (holds, quarantine, freeze
 * cases) because those endpoints take no time parameter — showing a range
 * selector there would offer a control that silently does nothing.
 */
export function Screen<T>({
  title,
  description,
  resource,
  showWindow = true,
  actions,
  children,
}: {
  title: string;
  description: string;
  resource: Resource<T>;
  showWindow?: boolean;
  actions?: React.ReactNode;
  children: (data: T | null) => React.ReactNode;
}) {
  const { error, loading, reload } = resource;

  return (
    <div className="flex flex-col gap-6">
      <PortalHeader showWindow={showWindow} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl italic text-ink-50">{title}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-300">{description}</p>
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>

      {error ? <PanelError message={error} onRetry={reload} /> : null}
      {loading && !error ? <PanelSkeleton lines={6} /> : null}
      {!loading && !error ? children(resource.data) : null}
    </div>
  );
}

/**
 * A nav item that exists but has no screen behind it.
 *
 * The alternative — a 404, or a page of invented rows — both cost more trust than
 * the few seconds it takes to say what is missing and which endpoint will fill it.
 */
export function PlannedScreen({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PortalHeader showWindow={false} />
      <div className="liquid-glass glass-card rounded-2xl p-8">
        <div className="flex items-start gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line text-gold">
            <Compass className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-serif text-xl italic text-ink-50">{title} is not built yet</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-300">
              {note ?? "This screen is on the desk's map but has no data behind it in this build."}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover"
              >
                Back to Overview
              </Link>
              <Link
                href="/dashboard/orders"
                className="inline-flex items-center rounded-xl border border-line px-4 py-2.5 text-sm text-ink-50 transition-colors hover:border-gold/50"
              >
                Orders instead
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Small glass button used for the per-screen actions (export, refresh, new case). */
export function ActionButton({
  children,
  onClick,
  href,
  disabled,
  tone = "ghost",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  tone?: "ghost" | "gold";
}) {
  const className =
    tone === "gold"
      ? "inline-flex items-center gap-2 rounded-xl bg-gold px-3.5 py-2 text-xs font-semibold text-[#141210] transition-colors hover:bg-gold-hover disabled:opacity-60"
      : "inline-flex items-center gap-2 rounded-xl border border-line px-3.5 py-2 text-xs text-ink-300 transition-colors hover:border-gold/50 hover:text-ink-50 disabled:opacity-60";

  if (href) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className}>
      {children}
    </button>
  );
}
