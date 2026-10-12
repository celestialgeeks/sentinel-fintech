"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, RefreshCw } from "lucide-react";

import { OrderTable } from "@/components/dashboard/order-table";
import { ActionButton, Screen } from "@/components/dashboard/screen";
import { PanelEmpty } from "@/components/dashboard/data-states";
import { downloadOrdersCsv } from "@/lib/api";
import { useDesk } from "@/lib/desk-context";
import { useOrders, windowSince } from "@/lib/queries";
import type { OrderRow, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Orders — the full guard ledger for the open workspace.
 *
 * Every filter is applied server-side rather than by trimming the page in the
 * browser. That matters here specifically: the API returns a page of rows and a
 * `total` for the whole result set, so filtering client-side would show
 * "12 of 50" while the merchant is looking at a subset of a subset.
 *
 * The verdict chips are single-select because FastAPI reads `verdict` as a
 * repeated query parameter, and a comma-joined `ALLOW,HOLD` would match nothing.
 */

const VERDICTS = ["ALL", "ALLOW", "HOLD", "BLOCK"] as const;
type VerdictFilter = (typeof VERDICTS)[number];

function OrdersScreen() {
  const params = useSearchParams();
  const { activeKey, timeWindow } = useDesk();
  const since = windowSince(timeWindow);
  const [verdict, setVerdict] = useState<VerdictFilter>("ALL");
  const search = params.get("q") ?? "";

  const query = useMemo(
    () => ({
      ...(verdict !== "ALL" ? { verdict } : {}),
      ...(search ? { search } : {}),
    }),
    [verdict, search],
  );

  const resource = useOrders(query);
  const page = resource.data as Page<OrderRow> | null;
  const rows = page?.items ?? [];

  const [exporting, setExporting] = useState(false);
  async function onExport() {
    setExporting(true);
    try {
      await downloadOrdersCsv({ merchant: activeKey ?? undefined, ...(since ? { since } : {}), ...(verdict !== "ALL" ? { verdict } : {}) });
    } finally {
      setExporting(false);
    }
  }

  return (
    <Screen
      title="Orders"
      description="Every decision the guard made for this workspace, newest first. Open a row to read the evidence pack behind the verdict."
      resource={resource}
      actions={
        <>
          <ActionButton onClick={resource.reload}>
            <RefreshCw className="size-3.5" aria-hidden />
            Refresh
          </ActionButton>
          <ActionButton onClick={onExport} disabled={exporting || !rows.length}>
            <Download className="size-3.5" aria-hidden />
            {exporting ? "Preparing…" : "CSV"}
          </ActionButton>
        </>
      }
    >
      {() => (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="glass-soft flex items-center gap-1 rounded-xl p-1" role="group" aria-label="Filter by verdict">
              {VERDICTS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={verdict === option}
                  onClick={() => setVerdict(option)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors",
                    verdict === option ? "bg-white/[0.08] text-ink-50" : "text-ink-500 hover:text-ink-300",
                  )}
                >
                  {option === "ALL" ? "All verdicts" : option}
                </button>
              ))}
            </div>
            <p className="font-mono text-[11px] text-ink-500">
              {page ? `${rows.length} shown · ${page.total} total · window ${timeWindow}` : ""}
              {search ? ` · matching “${search}”` : ""}
            </p>
          </div>

          {rows.length ? (
            <div className="liquid-glass glass-card overflow-hidden rounded-2xl">
              <OrderTable rows={rows} />
            </div>
          ) : (
            <PanelEmpty
              title="No orders match this view"
              body={
                search
                  ? `Nothing in this workspace has an id, UTR, VPA or buyer matching “${search}”.`
                  : "Clear the verdict filter, widen the time window, or screen an order to create the first row."
              }
            />
          )}
        </div>
      )}
    </Screen>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={null}>
      <OrdersScreen />
    </Suspense>
  );
}
