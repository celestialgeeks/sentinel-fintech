"use client";

import { RefreshCw } from "lucide-react";

import { ActionButton, Screen } from "@/components/dashboard/screen";
import { PanelEmpty } from "@/components/dashboard/data-states";
import { formatWhen } from "@/lib/adapt";
import { formatINR } from "@/lib/dashboard-data";
import { useCompliance } from "@/lib/queries";
import type { ComplianceRow, Page } from "@/lib/types";

/**
 * Compliance events — the append-only record of everything that would matter to
 * an examiner: overrides, lien notices, evidence bundles, step-up requests.
 *
 * `payload` is rendered as readable key/value pairs rather than a JSON blob
 * because this screen is the one a merchant screenshots when a bank asks what
 * happened. The raw reference is still shown so the row can be traced back to the
 * order it belongs to.
 */

function describePayload(payload: Record<string, unknown>): string {
  const parts = Object.entries(payload)
    .filter(([, value]) => value !== null && value !== "" && typeof value !== "object")
    .slice(0, 4)
    .map(([key, value]) => `${key.replace(/_/g, " ")} ${String(value)}`);
  return parts.length ? parts.join(" · ") : "no additional detail recorded";
}

export default function CompliancePage() {
  const resource = useCompliance();
  const page = resource.data as Page<ComplianceRow> | null;
  const rows = page?.items ?? [];

  return (
    <Screen
      title="Compliance"
      description="Every event a bank, a CA or an examiner would ask about, in the order it happened. Append-only: nothing here can be edited away."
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
          <ol className="flex flex-col gap-0">
            {rows.map((row, index) => (
              <li key={`${row.event_type}-${row.order_id}-${index}`} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span className="mt-2 size-2.5 shrink-0 rounded-full bg-gold/70" aria-hidden />
                  {index < rows.length - 1 ? <span className="w-px flex-1 bg-line" aria-hidden /> : null}
                </div>
                <div className="flex-1 pb-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-mono text-xs uppercase tracking-wider text-ink-50">
                      {row.event_type.replace(/_/g, " ")}
                    </p>
                    <p className="text-[11px] text-ink-500">{formatWhen(row.created_at)}</p>
                  </div>
                  <p className="mt-1 text-sm text-ink-300">{describePayload(row.payload)}</p>
                  <p className="mt-1 font-mono text-[10px] text-ink-500">
                    {row.order_id}
                    {row.amount !== null ? ` · ${formatINR(row.amount)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <PanelEmpty
            title="No compliance events"
            body="Nothing has been overridden, frozen or filed on this desk yet."
          />
        )
      }
    </Screen>
  );
}
