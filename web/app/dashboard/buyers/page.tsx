"use client";

import { RefreshCw } from "lucide-react";

import { ActionButton, Screen } from "@/components/dashboard/screen";
import { PanelEmpty, VerdictPill } from "@/components/dashboard/data-states";
import { formatWhen } from "@/lib/adapt";
import { formatINR, formatPct } from "@/lib/dashboard-data";
import { useCounterparties } from "@/lib/queries";
import type { CounterpartyRow, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Buyers — repeat counterparties, aggregated from this merchant's own orders.
 *
 * The scoping is the point of the screen. `CounterpartyRow` is built from the
 * ledger the caller's session can read, so `seen`, `flagged` and `clean_streak`
 * describe *your* experience of a buyer, not a global reputation score Sentinel
 * has no authority to publish. Two merchants who have never shared a word see
 * different rows for the same Binance id.
 *
 * `last_risk` is a 0–1 float and is rendered as a percentage, never rescaled —
 * the same rule every other risk figure on the desk follows.
 */
export default function BuyersPage() {
  const resource = useCounterparties();
  const page = resource.data as Page<CounterpartyRow> | null;
  const rows = page?.items ?? [];

  return (
    <Screen
      title="Buyers"
      description="Everyone you have traded with, counted from your own ledger. A buyer flagged on another merchant's desk is invisible here — this is your history, not a shared score."
      resource={resource}
      actions={
        <ActionButton onClick={resource.reload}>
          <RefreshCw className="size-3.5" aria-hidden />
          Refresh
        </ActionButton>
      }
    >
      {() =>
        rows.length ? (
          <div className="liquid-glass glass-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <caption className="sr-only">Repeat buyers with their verdict history on this desk</caption>
                <thead>
                  <tr className="border-b border-line text-left">
                    {["Buyer", "Seen", "Verdicts", "Traded", "Blocked", "Last risk", "Last seen"].map((label) => (
                      <th
                        key={label}
                        scope="col"
                        className={cn(
                          "px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-500",
                          ["Traded", "Blocked", "Last risk"].includes(label) && "text-right",
                        )}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.buyer_key} className="border-b border-line/60 align-top">
                      <td className="px-3 py-3">
                        <span className="block text-ink-50">
                          {row.verified_name ?? "Unnamed"}
                          {row.watch ? (
                            <span className="ml-2 rounded-full border border-hold/30 bg-hold/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-hold">
                              watch
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block font-mono text-[10px] text-ink-500">
                          {row.binance_user ?? row.buyer_key}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block font-mono tabular text-ink-50">{row.seen}</span>
                        <span className="mt-0.5 block text-[10px] text-ink-500">
                          {row.flagged ? `${row.flagged} flagged` : `${row.clean_streak} clean`}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="flex flex-wrap gap-1">
                          {row.allow ? <VerdictPill verdict="ALLOW" /> : null}
                          {row.hold ? <VerdictPill verdict="HOLD" /> : null}
                          {row.block ? <VerdictPill verdict="BLOCK" /> : null}
                          {!row.allow && !row.hold && !row.block ? (
                            <span className="text-xs text-ink-500">no verdicts</span>
                          ) : null}
                        </span>
                        <span className="mt-1 block font-mono text-[10px] text-ink-500">
                          {row.allow}/{row.hold}/{row.block}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular text-ink-50">{formatINR(row.inr_traded)}</td>
                      <td className="px-3 py-3 text-right font-mono tabular">
                        <span className={row.inr_blocked > 0 ? "text-block" : "text-ink-500"}>
                          {formatINR(row.inr_blocked)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular text-ink-50">
                        {row.last_risk === null ? "—" : formatPct(row.last_risk)}
                        {row.last_verdict ? (
                          <span className="mt-0.5 block font-mono text-[10px] text-ink-500">{row.last_verdict}</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-300">
                        {formatWhen(row.last_seen_at)}
                        <span className="mt-0.5 block text-[10px] text-ink-500">
                          since {formatWhen(row.first_seen_at)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <PanelEmpty
            title="No buyers yet"
            body="Counterparties appear here after their first order is screened on this desk."
          />
        )
      }
    </Screen>
  );
}
