"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";

import { ActionButton, Screen } from "@/components/dashboard/screen";
import { DegradedTag, PanelEmpty, VerdictPill } from "@/components/dashboard/data-states";
import { ApiError, portal } from "@/lib/api";
import { useDesk } from "@/lib/desk-context";
import { formatWhen } from "@/lib/adapt";
import { formatINR, formatPct } from "@/lib/dashboard-data";
import { useHolds } from "@/lib/queries";
import type { OrderRow, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Holds — the step-up worklist, and the only screen on the desk that changes a
 * decision.
 *
 * A HOLD is not a rejection; it is the guard saying "one more check and this is
 * clean", and `step_up` carries exactly which check. Overriding is deliberate and
 * audited: the API requires a reason of at least ten characters and records the
 * acting merchant's email against the order, so the row on this screen is the
 * same row a compliance officer reads back months later.
 *
 * The list is ordered by how close each hold is to expiring, which is why no time
 * window is offered — a hold that is open is open regardless of when it started.
 */

const ACTIONS = [
  { value: "release", label: "Release", tone: "allow" },
  { value: "hold", label: "Keep holding", tone: "hold" },
  { value: "reject", label: "Reject", tone: "block" },
] as const;

function OverrideRow({ order, onDone }: { order: OrderRow; onDone: () => void }) {
  const { activeKey } = useDesk();
  const [action, setAction] = useState<(typeof ACTIONS)[number]["value"]>("release");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tooShort = reason.trim().length > 0 && reason.trim().length < 10;

  async function submit() {
    setPending(true);
    setError(null);
    try {
      await portal.override(order.order_id, { action, reason: reason.trim() }, { merchant: activeKey ?? undefined });
      setReason("");
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "the override could not be recorded");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-2">
        {ACTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={action === option.value}
            onClick={() => setAction(option.value)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs transition-colors",
              action === option.value
                ? option.tone === "allow"
                  ? "border-allow/40 bg-allow/10 text-allow"
                  : option.tone === "hold"
                    ? "border-hold/40 bg-hold/10 text-hold"
                    : "border-block/40 bg-block/10 text-block"
                : "border-line text-ink-500 hover:text-ink-300",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-start gap-3">
        <div className="min-w-[260px] flex-1">
          <label htmlFor={`reason-${order.order_id}`} className="sr-only">
            Reason for overriding the guard on {order.order_id}
          </label>
          <input
            id={`reason-${order.order_id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Why — this is written to the audit trail with your email"
            className={cn(
              "w-full rounded-xl border bg-glass px-3.5 py-2.5 text-sm text-ink-50 placeholder:text-ink-500/70 focus:outline-none focus:ring-2 focus:ring-gold/20",
              tooShort ? "border-hold/50" : "border-line focus:border-gold/50",
            )}
          />
          {tooShort ? <p className="mt-1 text-[11px] text-hold">Ten characters minimum.</p> : null}
        </div>
        <button
          type="button"
          onClick={submit}
          disabled={pending || reason.trim().length < 10}
          className="rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Recording…" : "Record override"}
        </button>
      </div>

      {error ? <p className="mt-2 text-xs text-block">{error}</p> : null}
    </div>
  );
}

function HoldCard({ order, onDone }: { order: OrderRow; onDone: () => void }) {
  return (
    <article className="liquid-glass glass-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-ink-500">{order.order_id}</p>
          <h3 className="mt-1 text-base font-medium text-ink-50">
            {order.buyer_name ?? "Unknown buyer"}{" "}
            <span className="font-mono text-xs text-ink-500">· {order.buyer_user ?? "no id"}</span>
          </h3>
          <p className="mt-1 text-xs text-ink-500">
            {order.phase === "pre_screen" ? "Pre-screen" : "Release gate"} ·{" "}
            {formatWhen(order.decided_at ?? order.created_at)} · {order.payment_method ?? "method unknown"}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-lg tabular text-ink-50">{formatINR(order.inr_value)}</p>
          <div className="mt-1 flex items-center justify-end gap-2">
            {order.degraded ? <DegradedTag /> : null}
            <VerdictPill verdict={order.verdict} />
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Why it is held</p>
          <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-sm text-ink-300">
            {order.reasons.length ? (
              order.reasons.map((reason) => <li key={reason}>{reason}</li>)
            ) : (
              <li>No reason recorded — open the order to read the full decision.</li>
            )}
          </ul>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Risk</p>
          <p className="mt-1.5 font-mono text-2xl tabular text-ink-50">{formatPct(order.risk_score)}</p>
          <p className="mt-1 text-xs text-ink-500">
            Confidence {formatPct(order.confidence)}
            {order.hard_rules.length ? ` · hard rules: ${order.hard_rules.join(", ")}` : ""}
          </p>
        </div>
      </div>

      <OverrideRow order={order} onDone={onDone} />
    </article>
  );
}

export default function HoldsPage() {
  const resource = useHolds();
  const page = resource.data as Page<OrderRow> | null;
  const rows = page?.items ?? [];

  return (
    <Screen
      title="Holds"
      description="Orders waiting on a human. Each one carries what the guard could not resolve and, where it knows, the step that would clear it."
      resource={resource}
      showWindow={false}
      actions={
        <ActionButton onClick={resource.reload}>
          <RefreshCw className="size-3.5" aria-hidden />
          Refresh
        </ActionButton>
      }
    >
      {() =>
        rows.length ? (
          <div className="flex flex-col gap-5">
            {rows.map((order) => (
              <HoldCard key={`${order.order_id}-${order.phase}`} order={order} onDone={resource.reload} />
            ))}
          </div>
        ) : (
          <PanelEmpty
            title="Nothing is being held"
            body="Every decision on this desk resolved automatically. This is the state you want, and it is not the same as the screen failing to load."
          />
        )
      }
    </Screen>
  );
}
