"use client";

import { RefreshCw } from "lucide-react";

import { ActionButton, Screen } from "@/components/dashboard/screen";
import { PanelEmpty } from "@/components/dashboard/data-states";
import { formatWhen } from "@/lib/adapt";
import { formatINR } from "@/lib/dashboard-data";
import { useVouchers } from "@/lib/queries";
import type { Page, VoucherRow } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Quarantine — settlement credits parked in a virtual account instead of being
 * swept to the merchant's own.
 *
 * This is the rupee-side counterpart to a BLOCK: the buyer paid, the money
 * arrived, and the guard would rather it sit somewhere traceable than let it move
 * while a case is open. `alerts` is the reason the pool flagged this particular
 * credit — a missing UTR or a name that does not match the buyer's — and an empty
 * list genuinely means "no anomaly", which is why the column says so rather than
 * rendering a blank cell.
 *
 * No time window is offered: `/portal/vouchers` returns the current state of each
 * pool, not a history.
 */

function statusTone(status: string): string {
  if (status === "swept") return "border-allow/30 bg-allow/10 text-allow";
  if (status === "stale") return "border-block/30 bg-block/10 text-block";
  if (status === "credited") return "border-gold/30 bg-gold/10 text-gold-light";
  return "border-line bg-white/[0.04] text-ink-300";
}

export default function QuarantinePage() {
  const resource = useVouchers();
  const page = resource.data as Page<VoucherRow> | null;
  const rows = page?.items ?? [];
  const held = rows.reduce((sum, row) => sum + (row.amount ?? 0), 0);

  return (
    <Screen
      title="Quarantine"
      description="Credits that landed against a flagged order. The money is received but not swept — this is where it waits until the case is resolved."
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
            <div className="liquid-glass glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <p className="text-sm text-ink-300">
                {rows.length} voucher{rows.length === 1 ? "" : "s"} in view
              </p>
              <p className="font-mono text-xl tabular text-ink-50">{formatINR(held)}</p>
            </div>

            <div className="liquid-glass glass-card overflow-hidden rounded-2xl">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-sm">
                  <caption className="sr-only">Quarantined settlement credits</caption>
                  <thead>
                    <tr className="border-b border-line text-left">
                      {["Voucher", "Order", "Virtual account", "UTR", "Amount", "Status"].map((label) => (
                        <th
                          key={label}
                          scope="col"
                          className={cn(
                            "px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-500",
                            label === "Amount" && "text-right",
                          )}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.voucher_ref} className="border-b border-line/60 align-top">
                        <td className="px-3 py-3">
                          <span className="block font-mono text-xs text-ink-50">{row.voucher_ref}</span>
                          <span className="mt-0.5 block text-[11px] text-ink-500">
                            {row.pool} pool
                            {row.sweep_after ? ` · sweep after ${formatWhen(row.sweep_after)}` : ""}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-ink-300">{row.order_id}</td>
                        <td className="px-3 py-3 font-mono text-xs text-ink-300">
                          {row.virtual_account ?? row.vpa ?? "—"}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-ink-300">
                          {row.utr ?? (
                            <span className="text-hold">missing — that is itself an alert</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular text-ink-50">
                          {row.amount === null ? "—" : formatINR(row.amount)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider",
                              statusTone(row.status),
                            )}
                          >
                            {row.status}
                          </span>
                          {row.alerts.length ? (
                            <ul className="mt-1.5 flex list-disc flex-col gap-0.5 pl-4 text-[11px] text-ink-500">
                              {row.alerts.map((alert) => (
                                <li key={alert}>{alert}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1.5 text-[11px] text-ink-500">no anomalies</p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <PanelEmpty
            title="Nothing in quarantine"
            body="No settlement credit is currently held against a flagged order on this desk."
          />
        )
      }
    </Screen>
  );
}
