"use client";

import { useState } from "react";
import { FileText, Plus, RefreshCw } from "lucide-react";

import { ActionButton, Screen } from "@/components/dashboard/screen";
import { PanelEmpty, PanelError } from "@/components/dashboard/data-states";
import { ApiError, portal } from "@/lib/api";
import { formatWhen } from "@/lib/adapt";
import { useDesk } from "@/lib/desk-context";
import { useLiens } from "@/lib/queries";
import type { LienRow, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Freeze cases — the bank's lien notice and the evidence pack that answers it.
 *
 * A lien is the moment this product stops being advisory: an account is frozen by
 * a bank acting on a complaint, and the merchant has days, not weeks, to produce
 * a coherent account of the trade. `GET /portal/liens/{case_ref}` assembles that
 * pack from the order, the decision, the vendor calls and the compliance events;
 * `missing` lists what could not be found, which is the part that decides whether
 * the letter is answerable at all.
 *
 * Status moves are recorded with a note, so the case file shows the sequence a
 * compliance officer would expect rather than only the latest state.
 */

const STATUSES = ["open", "awaiting_bank", "submitted", "lifted", "rejected"] as const;

function statusTone(status: string): string {
  if (status === "lifted") return "border-allow/30 bg-allow/10 text-allow";
  if (status === "rejected") return "border-block/30 bg-block/10 text-block";
  if (status === "submitted" || status === "awaiting_bank") return "border-gold/30 bg-gold/10 text-gold-light";
  return "border-hold/40 bg-hold/10 text-hold";
}

function CaseCard({ lien, onDone }: { lien: LienRow; onDone: () => void }) {
  const { activeKey } = useDesk();
  const [status, setStatus] = useState(lien.status);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = status !== lien.status;

  async function save() {
    setPending(true);
    setError(null);
    try {
      await portal.updateLien(lien.case_ref, { status, ...(note.trim() ? { note: note.trim() } : {}) }, {
        merchant: activeKey ?? undefined,
      });
      setNote("");
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "the status could not be moved");
      setStatus(lien.status);
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="liquid-glass glass-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-ink-500">{lien.case_ref}</p>
          <h3 className="mt-1 text-base font-medium text-ink-50">
            {lien.order_id ? `Order ${lien.order_id}` : "Notice without a matched order"}
          </h3>
          <p className="mt-1 text-xs text-ink-500">
            {lien.source} · opened {formatWhen(lien.created_at)}
            {lien.account_no_masked ? ` · a/c ••${lien.account_no_masked}` : ""}
            {lien.utr ? ` · UTR ${lien.utr}` : ""}
          </p>
        </div>
        <span
          className={cn(
            "rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider",
            statusTone(lien.status),
          )}
        >
          {lien.status.replace("_", " ")}
        </span>
      </div>

      {lien.notice_text ? (
        <blockquote className="mt-4 rounded-xl border border-line bg-white/[0.02] p-3.5 text-sm italic leading-relaxed text-ink-300">
          “{lien.notice_text}”
        </blockquote>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px]",
            lien.evidence_available ? "border-allow/30 bg-allow/[0.07] text-allow" : "border-line text-ink-500",
          )}
        >
          <FileText className="size-3.5" aria-hidden />
          {lien.evidence_available ? "Evidence pack assembled" : "No evidence pack yet"}
        </span>
        {lien.evidence_reference ? (
          <span className="font-mono text-[11px] text-ink-500">ref {lien.evidence_reference}</span>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <div>
          <label htmlFor={`status-${lien.case_ref}`} className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-ink-500">
            Move status
          </label>
          <select
            id={`status-${lien.case_ref}`}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-xl border border-line bg-glass px-3 py-2 font-mono text-xs text-ink-50 focus:border-gold/60 focus:outline-none"
          >
            {STATUSES.map((option) => (
              <option key={option} value={option} className="bg-canvas text-ink-50">
                {option.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[220px] flex-1">
          <label htmlFor={`note-${lien.case_ref}`} className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-ink-500">
            Note for the file
          </label>
          <input
            id={`note-${lien.case_ref}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Called the branch, reference quoted…"
            className="w-full rounded-xl border border-line bg-glass px-3 py-2 text-sm text-ink-50 placeholder:text-ink-500/70 focus:border-gold/60 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={save}
          disabled={!dirty || pending}
          className="rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      {error ? <p className="mt-2 text-xs text-block">{error}</p> : null}
    </article>
  );
}

function ReportNotice({ onDone }: { onDone: () => void }) {
  const { activeKey } = useDesk();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ order_id: "", utr: "", account_no_masked: "", notice_text: "" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <ActionButton onClick={() => setOpen(true)} tone="gold">
        <Plus className="size-3.5" aria-hidden />
        Report a freeze notice
      </ActionButton>
    );
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      await portal.createLien(
        {
          order_id: form.order_id.trim() || undefined,
          utr: form.utr.trim() || undefined,
          account_no_masked: form.account_no_masked.trim() || undefined,
          source: "manual",
          notice_text: form.notice_text.trim(),
        },
        { merchant: activeKey ?? undefined },
      );
      setForm({ order_id: "", utr: "", account_no_masked: "", notice_text: "" });
      setOpen(false);
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "the notice could not be filed");
    } finally {
      setPending(false);
    }
  }

  const fields: Array<{ key: keyof typeof form; label: string; placeholder: string }> = [
    { key: "order_id", label: "Order id", placeholder: "ord_00021" },
    { key: "utr", label: "UTR", placeholder: "420000000101" },
    { key: "account_no_masked", label: "Account (last 4)", placeholder: "4417" },
  ];

  return (
    <div className="liquid-glass glass-card rounded-2xl p-5">
      <h3 className="font-serif text-lg italic text-ink-50">Report a freeze notice</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-500">
        Paste what the bank sent. Sentinel matches it to an order and assembles the case file — the
        identifiers are optional, but at least one of order id, UTR or account is needed to link it.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {fields.map((field) => (
          <div key={field.key}>
            <label htmlFor={`lien-${field.key}`} className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-ink-500">
              {field.label}
            </label>
            <input
              id={`lien-${field.key}`}
              value={form[field.key]}
              onChange={(event) => setForm((previous) => ({ ...previous, [field.key]: event.target.value }))}
              placeholder={field.placeholder}
              className="w-full rounded-xl border border-line bg-glass px-3 py-2 font-mono text-xs text-ink-50 placeholder:text-ink-500/60 focus:border-gold/60 focus:outline-none"
            />
          </div>
        ))}
      </div>
      <div className="mt-3">
        <label htmlFor="lien-notice" className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-ink-500">
          Notice text
        </label>
        <textarea
          id="lien-notice"
          rows={3}
          value={form.notice_text}
          onChange={(event) => setForm((previous) => ({ ...previous, notice_text: event.target.value }))}
          placeholder="Dear customer, your account has been marked Lien-mark as per direction received from the Cyber Crime Cell…"
          className="w-full rounded-xl border border-line bg-glass px-3 py-2.5 text-sm text-ink-50 placeholder:text-ink-500/60 focus:border-gold/60 focus:outline-none"
        />
      </div>
      {error ? (
        <div className="mt-3">
          <PanelError message={error} />
        </div>
      ) : null}
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={submit}
          disabled={pending || (!form.order_id.trim() && !form.utr.trim() && !form.account_no_masked.trim())}
          className="rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Filing…" : "File case"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-xl border border-line px-4 py-2 text-sm text-ink-300 transition-colors hover:border-gold/50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function FreezesPage() {
  const resource = useLiens();
  const page = resource.data as Page<LienRow> | null;
  const rows = page?.items ?? [];

  return (
    <Screen
      title="Freeze cases"
      description="Lien notices from a bank or an investigating agency, each with the evidence pack assembled around it."
      resource={resource}
      showWindow={false}
      actions={
        <>
          <ActionButton onClick={resource.reload}>
            <RefreshCw className="size-3.5" aria-hidden />
            Refresh
          </ActionButton>
          <ReportNotice onDone={resource.reload} />
        </>
      }
    >
      {() =>
        rows.length ? (
          <div className="flex flex-col gap-5">
            {rows.map((lien) => (
              <CaseCard key={lien.case_ref} lien={lien} onDone={resource.reload} />
            ))}
          </div>
        ) : (
          <PanelEmpty
            title="No freeze cases on this desk"
            body="Nothing has been reported from a bank or an agency. If a notice arrives, file it here and the case pack is assembled automatically."
          />
        )
      }
    </Screen>
  );
}
