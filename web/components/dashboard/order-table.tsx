"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { portal } from "@/lib/api";
import { formatWhen } from "@/lib/adapt";
import { useResource } from "@/lib/hooks";
import { formatINR, formatPct } from "@/lib/dashboard-data";
import type { OrderDetail, OrderRow } from "@/lib/types";
import { cn } from "@/lib/utils";

import { DegradedTag, PanelError, PanelSkeleton, VerdictPill } from "./data-states";

/**
 * The ledger table and its evidence drawer.
 *
 * The table is the row list every screen needs — Orders, Holds, and the Overview's
 * work queue all render it with different surrounding chrome. Selecting a row
 * opens the drawer, which is the only place the full decision appears: the buyer
 * profile, the payment rails, each vendor call with its own risk, and the evidence
 * reference that a bank or a compliance officer would be given.
 *
 * The detail is fetched when a row is opened rather than shipped with the list.
 * `OrderDetail` carries the whole evidence pack for one order; twelve of those per
 * page would dwarf the row payload for a table that mostly shows verdicts.
 */

interface Column {
  key: string;
  label: string;
  className?: string;
}

const COLUMNS: Column[] = [
  { key: "order", label: "Order" },
  { key: "when", label: "Decided", className: "hidden md:table-cell" },
  { key: "buyer", label: "Buyer" },
  { key: "amount", label: "Value", className: "text-right" },
  { key: "risk", label: "Risk", className: "text-right" },
  { key: "verdict", label: "Verdict", className: "text-right" },
];

export function OrderTable({
  rows,
  emptyHint,
}: {
  rows: OrderRow[];
  emptyHint?: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  if (!rows.length) {
    return (
      <p className="px-1 py-6 text-sm text-ink-500">
        {emptyHint ?? "No orders match this view yet."}
      </p>
    );
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <caption className="sr-only">Guarded orders with verdict and risk</caption>
          <thead>
            <tr className="border-b border-line text-left">
              {COLUMNS.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-500",
                    column.className,
                  )}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={`${row.order_id}-${row.phase}`}
                onClick={() => setSelected(row.order_id)}
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelected(row.order_id);
                  }
                }}
                className="cursor-pointer border-b border-line/60 transition-colors hover:bg-white/[0.03] focus-visible:bg-white/[0.05] focus-visible:outline-none"
              >
                <td className="px-3 py-3">
                  <span className="block font-mono text-xs text-ink-50">{row.order_id}</span>
                  <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-wider text-ink-500">
                    {row.phase === "pre_screen" ? "pre-screen" : "release gate"}
                  </span>
                </td>
                <td className="hidden px-3 py-3 text-xs text-ink-300 md:table-cell">
                  {formatWhen(row.decided_at ?? row.created_at)}
                </td>
                <td className="px-3 py-3">
                  <span className="block text-ink-50">{row.buyer_name ?? "—"}</span>
                  <span className="mt-0.5 block font-mono text-[10px] text-ink-500">
                    {row.buyer_user ?? "no id"}
                    {row.hard_rules.length ? ` · ${row.hard_rules.join(", ")}` : ""}
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-mono tabular text-ink-50">
                  {formatINR(row.inr_value)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular">
                  <span
                    className={cn(
                      row.risk_score >= 0.8 ? "text-block" : row.risk_score >= 0.5 ? "text-hold" : "text-ink-300",
                    )}
                  >
                    {formatPct(row.risk_score)}
                  </span>
                </td>
                <td className="px-3 py-3 text-right">
                  <span className="inline-flex items-center gap-1.5 justify-end">
                    {row.degraded ? <DegradedTag /> : null}
                    <VerdictPill verdict={row.verdict} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected ? <OrderDrawer orderId={selected} onClose={() => setSelected(null)} /> : null}
    </>
  );
}

/**
 * The evidence pack for one order.
 *
 * Escape closes it, and the body stops scrolling behind it — a drawer over a
 * scrolling table is otherwise two places to be at once.
 */
function OrderDrawer({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const { data, error, loading } = useResource<OrderDetail | null>(
    () => portal.order(orderId),
    [orderId],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close order details"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Order ${orderId}`}
        className="glass-soft relative flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-line px-6 py-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-ink-500">{orderId}</p>
            <h2 className="mt-1 font-serif text-xl italic text-ink-50">Decision &amp; evidence</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-line text-ink-50 hover:border-gold/50"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {loading ? <PanelSkeleton lines={6} /> : null}
        {error ? <PanelError message={error} /> : null}
        {data ? <OrderDetailBody detail={data} /> : null}
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-4">
      <h3 className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-gold">{title}</h3>
      <div className="flex flex-col gap-1.5 text-sm text-ink-300">{children}</div>
    </section>
  );
}

function Line({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-xs text-ink-500">{label}</span>
      <span className="text-right text-ink-50">{value}</span>
    </div>
  );
}

/**
 * The decision and its evidence, laid out for a panel or a full page.
 *
 * Exported because the HOLD queue deep-links to `/dashboard/orders/{id}`: the same
 * body renders inside the drawer there, so a link from the Overview and a click on
 * a table row cannot drift into showing different things.
 */
export function OrderDetailBody({ detail }: { detail: OrderDetail }) {
  const { order, decision, buyer, payment, vendor_calls: calls, evidence } = detail;

  return (
    <div className="flex flex-col pb-10">
      {detail.not_screened ? (
        <PanelError message="This order exists outside Sentinel, so there is no guard decision for it." />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <VerdictPill verdict={decision.verdict} />
        <span className="rounded-full border border-line bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-300">
          bot must {decision.action}
        </span>
        {decision.degraded ? <DegradedTag /> : null}
      </div>

      <Section title="Score">
        <Line label="Risk" value={formatPct(decision.risk_score)} />
        <Line label="Confidence" value={formatPct(decision.confidence)} />
        <Line label="Behavioural" value={formatPct(decision.behavioural_score)} />
        <Line label="Vendor max" value={formatPct(decision.vendor_max_risk)} />
        <Line label="Composite" value={formatPct(decision.composite)} />
        <Line label="Decided" value={formatWhen(decision.decided_at ?? order.created_at)} />
      </Section>

      {decision.reasons.length ? (
        <Section title="Why">
          <ul className="flex list-disc flex-col gap-1 pl-4 text-ink-50">
            {decision.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      {decision.hard_rules.length ? (
        <Section title="Hard rules">
          <div className="flex flex-wrap gap-1.5">
            {decision.hard_rules.map((rule) => (
              <span
                key={rule}
                className="rounded-md border border-block/25 bg-block/[0.07] px-2 py-0.5 font-mono text-[10px] text-ink-50"
              >
                {rule}
              </span>
            ))}
          </div>
        </Section>
      ) : null}

      {decision.step_up.length ? (
        <Section title="To clear this hold">
          <ul className="flex list-disc flex-col gap-1 pl-4 text-ink-50">
            {decision.step_up.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title="Buyer">
        <Line label="Name" value={buyer.verified_name ?? "—"} />
        <Line label="Binance id" value={buyer.binance_user ?? "—"} />
        <Line label="Trades" value={buyer.trade_count} />
        <Line label="Account age" value={`${buyer.account_age_days ?? "—"} days`} />
        <Line label="Completion" value={formatPct(buyer.completion_rate)} />
        {buyer.chat_snippet ? (
          <p className="mt-1 rounded-lg border border-line bg-white/[0.03] p-2.5 text-xs italic text-ink-300">
            “{buyer.chat_snippet}”
          </p>
        ) : null}
      </Section>

      {payment ? (
        <Section title="Payment">
          <Line label="Method" value={payment.method ?? "—"} />
          <Line label="Payer on account" value={payment.payer_name_on_account ?? "—"} />
          <Line label="Bank" value={payment.bank_name ?? "—"} />
          <Line label="Account" value={payment.account_no_masked ?? "—"} />
          <Line label="UTR" value={payment.utr ?? "not yet credited"} />
          <Line label="Confirmed" value={payment.confirmed ? "yes" : "no"} />
        </Section>
      ) : null}

      {calls.length ? (
        <Section title="Data sources">
          <ul className="flex flex-col gap-2">
            {calls.map((call) => (
              <li key={`${call.provider}-${call.category}`} className="rounded-lg border border-line bg-white/[0.02] p-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-ink-50">{call.provider}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ink-500">{call.status}</span>
                </div>
                <p className="mt-1 text-xs text-ink-300">{call.detail || call.category}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {evidence ? (
        <Section title="Evidence pack">
          <Line label="Reference" value={evidence.reference} />
          <Line label="Formats" value={evidence.formats.join(", ")} />
          <p className="mt-1 text-xs leading-relaxed text-ink-500">
            Quote this reference when writing to a bank. The pack itself is generated
            by the guard at decision time and stored against the order.
          </p>
        </Section>
      ) : null}
    </div>
  );
}
