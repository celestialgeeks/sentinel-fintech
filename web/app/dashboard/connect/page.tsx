"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Play, Zap } from "lucide-react";

import { PortalHeader } from "@/components/dashboard/portal-header";
import { ActionButton } from "@/components/dashboard/screen";
import { DegradedTag, PanelError, VerdictPill } from "@/components/dashboard/data-states";
import { ApiError, guard, integration } from "@/lib/api";
import { useDesk } from "@/lib/desk-context";
import { formatINR, formatPct } from "@/lib/dashboard-data";
import type { GuardDecision, GuardOrderPayload } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Screen an order — the guard, called live, on an order you choose.
 *
 * This posts to the same bot-facing endpoint a merchant's bot posts to
 * (`POST /api/v1/p2p/orders/pre-screen`), so the verdict on screen is the verdict
 * the bot would have received. Nothing here is a simulation: the pipeline runs the
 * rule engine, the behavioural model and the vendor fan-out, and the row lands in
 * the ledger and shows up on Orders seconds later.
 *
 * The "without saving" option uses `POST /api/v1/integration/test`, which runs the
 * identical pipeline with `persist=False` — that is the one to use on a shared
 * desk, and the reason the two buttons are labelled differently rather than being
 * collapsed into a checkbox.
 *
 * The presets are the four patterns the guard exists for. They are not arbitrary:
 * each one is a scenario in `src/scripts/seed_portal.py`, so a preset and the
 * seeded history produce comparable verdicts.
 */

type Phase = "pre_screen" | "release_gate";

interface Preset {
  id: string;
  label: string;
  blurb: string;
  tone: "allow" | "hold" | "block";
  build: (merchant: string, orderId: string) => GuardOrderPayload;
}

const PRESETS: Preset[] = [
  {
    id: "clean",
    label: "Known buyer, matching account",
    blurb: "128 trades, 900-day account, UPI from an account in the buyer's own name.",
    tone: "allow",
    build: (merchant, orderId) => ({
      order_id: orderId,
      merchant_id: merchant,
      qty: 24.5,
      price_inr: 907,
      buyer: {
        binance_user: "u_priya",
        verified_name: "Priya Nair",
        trade_count: 128,
        account_age_days: 900,
        completion_rate: 0.98,
        country: "IN",
      },
      payment: {
        method: "upi",
        vpa: "u_priya@okaxis",
        account_no_masked: "9041",
        ifsc: "HDFC0001234",
        bank_name: "HDFC Bank",
        payer_name_on_account: "Priya Nair",
        utr: "420000000777",
        amount: 24.5 * 907,
        confirmed: true,
      },
    }),
  },
  {
    id: "third-party",
    label: "Third-party payment",
    blurb: "A long-standing buyer, but the rupees came from someone else's account.",
    tone: "hold",
    build: (merchant, orderId) => ({
      order_id: orderId,
      merchant_id: merchant,
      qty: 40,
      price_inr: 910,
      buyer: {
        binance_user: "u_anjali",
        verified_name: "Anjali Desai",
        trade_count: 310,
        account_age_days: 1200,
        completion_rate: 0.98,
        country: "IN",
        chat_snippet: "payment done screenshot, urgent please release",
      },
      payment: {
        method: "upi",
        vpa: "sunil@okhdfcbank",
        account_no_masked: "4417",
        ifsc: "HDFC0001234",
        bank_name: "HDFC Bank",
        payer_name_on_account: "Sunil Verma",
        utr: "420000000101",
        amount: 40 * 910,
        confirmed: true,
      },
    }),
  },
  {
    id: "mule",
    label: "Mule account",
    blurb: "Fresh buyer, three lifetime trades, payer flagged in the complaint database.",
    tone: "block",
    build: (merchant, orderId) => ({
      order_id: orderId,
      merchant_id: merchant,
      qty: 55,
      price_inr: 902,
      buyer: {
        binance_user: "u_sunil",
        verified_name: "Sunil Verma",
        trade_count: 3,
        account_age_days: 12,
        completion_rate: 0.7,
        country: "IN",
      },
      payment: {
        method: "upi",
        vpa: "fraud-confirm@ybl",
        account_no_masked: "8899",
        ifsc: "ICIC0004321",
        bank_name: "ICICI Bank",
        payer_name_on_account: "Sunil Verma",
        utr: "420000000889",
        amount: 55 * 902,
        confirmed: true,
      },
    }),
  },
  {
    id: "wallet",
    label: "Exposed withdrawal address",
    blurb: "Otherwise clean, but the USDT leaves to an address with on-chain exposure.",
    tone: "block",
    build: (merchant, orderId) => ({
      order_id: orderId,
      merchant_id: merchant,
      qty: 25,
      price_inr: 900,
      buyer: {
        binance_user: "u_amesh",
        verified_name: "Ramesh Kumar",
        trade_count: 50,
        account_age_days: 400,
        completion_rate: 0.98,
        country: "IN",
      },
      payment: {
        method: "upi",
        vpa: "u_amesh@okaxis",
        account_no_masked: "1207",
        ifsc: "HDFC0001234",
        bank_name: "HDFC Bank",
        payer_name_on_account: "Ramesh Kumar",
        utr: "420000000912",
        amount: 25 * 900,
        confirmed: true,
      },
      wallet: { chain: "TRC20", withdrawal_address: "Tbad9f3c71q4mn" },
    }),
  },
];

function orderStamp(): string {
  return `ord_demo_${Date.now().toString().slice(-6)}`;
}

export default function ConnectPage() {
  const { activeKey } = useDesk();
  const [phase, setPhase] = useState<Phase>("pre_screen");
  const [presetId, setPresetId] = useState<string>("third-party");
  const [persist, setPersist] = useState(true);
  const [pending, setPending] = useState(false);
  const [decision, setDecision] = useState<GuardDecision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ranOrderId, setRanOrderId] = useState<string | null>(null);

  const merchant = activeKey ?? "default";
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];

  async function run() {
    setPending(true);
    setError(null);
    setDecision(null);
    const order = preset.build(merchant, orderStamp());
    setRanOrderId(order.order_id);
    try {
      if (persist) {
        setDecision(phase === "pre_screen" ? await guard.preScreen(order) : await guard.releaseGate(order));
      } else {
        const result = await integration.test({ order, phase });
        setDecision(result.decision);
      }
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Sentinel could not be reached. Is the API running on port 8000?",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PortalHeader showWindow={false} />

      <div>
        <h2 className="font-serif text-2xl italic text-ink-50">Screen an order</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-300">
          Pick a scenario and send it through the same endpoint your bot sends to. The verdict, the
          reasons and the evidence pack are the real pipeline’s output — not a mock.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Scenario picker */}
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {PRESETS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setPresetId(option.id)}
                aria-pressed={presetId === option.id}
                className={cn(
                  "liquid-glass glass-card rounded-2xl p-4 text-left transition-all duration-300",
                  presetId === option.id
                    ? "ring-1 ring-gold/50"
                    : "opacity-80 hover:opacity-100",
                )}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      option.tone === "allow" ? "bg-allow" : option.tone === "hold" ? "bg-hold" : "bg-block",
                    )}
                    aria-hidden
                  />
                  <span className="text-sm font-medium text-ink-50">{option.label}</span>
                </span>
                <span className="mt-1.5 block text-xs leading-relaxed text-ink-500">{option.blurb}</span>
              </button>
            ))}
          </div>

          <div className="liquid-glass glass-card flex flex-wrap items-center gap-4 rounded-2xl p-4">
            <div className="flex items-center gap-1 rounded-xl border border-line p-1" role="group" aria-label="Guard phase">
              {(["pre_screen", "release_gate"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={phase === option}
                  onClick={() => setPhase(option)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors",
                    phase === option ? "bg-white/[0.08] text-ink-50" : "text-ink-500 hover:text-ink-300",
                  )}
                >
                  {option === "pre_screen" ? "pre-screen" : "release gate"}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs text-ink-300">
              <input
                type="checkbox"
                checked={persist}
                onChange={(event) => setPersist(event.target.checked)}
                className="size-3.5 rounded border-line bg-glass"
              />
              {persist ? "Save to the ledger" : "Run without saving"}
            </label>

            <button
              type="button"
              onClick={run}
              disabled={pending || !activeKey}
              className="ml-auto inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Play className="size-4" aria-hidden />}
              {pending ? "Screening…" : "Run the guard"}
            </button>
          </div>

          {!activeKey ? (
            <PanelError message="No workspace is open, so there is no merchant_id to send. Sign in to a desk first." />
          ) : null}
          {error ? <PanelError message={error} /> : null}

          {/* The payload, shown rather than hidden: the demo is about the contract. */}
          <div className="liquid-glass glass-card rounded-2xl p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
              POST /api/v1/p2p/orders/{phase === "pre_screen" ? "pre-screen" : "release-gate"}
            </p>
            <pre className="mt-3 overflow-x-auto font-mono text-[11px] leading-relaxed text-ink-300">
              {JSON.stringify({ order: preset.build(merchant, "ord_demo_######") }, null, 2)}
            </pre>
          </div>
        </div>

        {/* Result */}
        <div className="flex flex-col gap-4">
          {pending ? (
            <div className="liquid-glass glass-card flex items-center gap-3 rounded-2xl p-5 text-sm text-ink-300">
              <Loader2 className="size-4 animate-spin text-gold" aria-hidden />
              Rules, behavioural model and vendor fan-out…
            </div>
          ) : null}

          {!pending && !decision ? (
            <div className="liquid-glass glass-card rounded-2xl p-5">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
                <Zap className="size-3.5" aria-hidden />
                Verdict
              </p>
              <p className="mt-3 text-sm leading-relaxed text-ink-500">
                Nothing has run yet. Choose a scenario and press{" "}
                <span className="text-ink-300">Run the guard</span> — the answer comes back in
                about a second with the reasons and the evidence reference.
              </p>
            </div>
          ) : null}

          {!pending && decision ? (
            <div className="liquid-glass glass-card flex flex-col gap-4 rounded-2xl p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Verdict</p>

              <div className="flex flex-wrap items-center gap-2">
                <VerdictPill verdict={decision.verdict} />
                {decision.degraded ? <DegradedTag /> : null}
              </div>
              <p className="text-sm text-ink-300">
                The bot must <span className="font-mono text-ink-50">{decision.action}</span>
              </p>

              <dl className="grid grid-cols-2 gap-3">
                {[
                  ["Risk", formatPct(decision.risk_score)],
                  ["Confidence", formatPct(decision.confidence)],
                  ["Behavioural", formatPct(decision.behavioural_score)],
                  ["Order", formatINR(preset.build(merchant, "x").qty * preset.build(merchant, "x").price_inr)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[10px] uppercase tracking-wider text-ink-500">{label}</dt>
                    <dd className="mt-0.5 font-mono text-base tabular text-ink-50">{value}</dd>
                  </div>
                ))}
              </dl>

              {decision.hard_rules.length ? (
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Hard rules</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {decision.hard_rules.map((rule) => (
                      <li
                        key={rule}
                        className="rounded-md border border-block/25 bg-block/[0.07] px-2 py-0.5 font-mono text-[10px] text-ink-50"
                      >
                        {rule}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {decision.reasons.length ? (
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Why</p>
                  <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-xs leading-relaxed text-ink-300">
                    {decision.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {decision.step_up.length ? (
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">To clear it</p>
                  <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-xs text-ink-300">
                    {decision.step_up.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Data sources</p>
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {decision.provider_verdicts.map((call) => (
                    <li key={`${call.provider}-${call.category}`} className="flex items-baseline justify-between gap-3 text-xs">
                      <span className="font-mono text-ink-300">{call.provider}</span>
                      <span className="text-right text-ink-500">
                        {call.status}
                        {call.risk ? ` · ${formatPct(call.risk)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {decision.evidence_ref ? (
                <p className="border-t border-line pt-3 font-mono text-[10px] text-ink-500">
                  evidence {decision.evidence_ref}
                </p>
              ) : null}

              {persist ? (
                <ActionButton href="/dashboard/orders" tone="gold">
                  See it in Orders
                </ActionButton>
              ) : (
                <p className="text-[11px] leading-relaxed text-ink-500">
                  Not saved — this ran through <code className="font-mono">/integration/test</code>, so
                  the ledger is unchanged. Order id was{" "}
                  <span className="font-mono text-ink-300">{ranOrderId}</span>.
                </p>
              )}
            </div>
          ) : null}

          <Link
            href="/dashboard/settings"
            className="text-center text-xs text-ink-500 underline-offset-4 hover:text-gold hover:underline"
          >
            How a real bot signs up to this endpoint
          </Link>
        </div>
      </div>
    </div>
  );
}
