"use client";

import { useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";

import { ActionButton, Screen } from "@/components/dashboard/screen";
import { PanelEmpty } from "@/components/dashboard/data-states";
import { ApiError, integration } from "@/lib/api";
import { formatWhen } from "@/lib/adapt";
import { useDesk } from "@/lib/desk-context";
import { useApiKeys, useIntegrationStatus } from "@/lib/queries";
import type { ApiKeyRow, CreatedApiKey, IntegrationStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Settings — how a bot actually connects, and what it costs to get wrong.
 *
 * The merchant key is the whole integration: it is the `merchant_id` a bot sends,
 * and it is what every ledger row is partitioned by. It is shown here in full
 * because a merchant has to copy it into their bot, and it is not a secret — the
 * secret is the HMAC secret below, which the server stores only as a hash and
 * reveals exactly once.
 *
 * `hmac_enforced` is reported rather than assumed. When `GUARD_HMAC_SECRET` is unset
 * the guard accepts unsigned posts, which is the right default for a laptop demo
 * and the wrong one for anything else — so the screen says which mode it is in
 * instead of implying the signature is always required.
 */

function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        });
      }}
      className="group flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-white/[0.02] px-3.5 py-3 text-left transition-colors hover:border-gold/40"
    >
      <span>
        <span className="block text-[10px] uppercase tracking-[0.18em] text-ink-500">{label}</span>
        <span className="mt-0.5 block font-mono text-sm text-ink-50">{value}</span>
      </span>
      {copied ? (
        <Check className="size-4 shrink-0 text-allow" aria-label="Copied" />
      ) : (
        <Copy className="size-4 shrink-0 text-ink-500 group-hover:text-gold" aria-hidden />
      )}
    </button>
  );
}

function KeyRow({ row, onDone }: { row: ApiKeyRow; onDone: () => void }) {
  const { activeKey } = useDesk();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function revoke() {
    setPending(true);
    setError(null);
    try {
      await integration.revokeKey(row.id, { merchant: activeKey ?? undefined });
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "the key could not be revoked");
      setPending(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 py-3 last:border-0">
      <div>
        <p className="text-sm text-ink-50">
          {row.name}{" "}
          <span className="ml-1 font-mono text-xs text-ink-500">{row.key_prefix}…</span>
        </p>
        <p className="mt-0.5 text-[11px] text-ink-500">
          {row.scopes.join(" · ")} · {row.mode} · created {formatWhen(row.created_at)}
          {row.last_used_at ? ` · last used ${formatWhen(row.last_used_at)}` : " · never used"}
        </p>
        {error ? <p className="mt-1 text-[11px] text-block">{error}</p> : null}
      </div>
      {row.active ? (
        <button
          type="button"
          onClick={revoke}
          disabled={pending}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink-300 transition-colors hover:border-block/50 hover:text-ink-50 disabled:opacity-60"
        >
          {pending ? "Revoking…" : "Revoke"}
        </button>
      ) : (
        <span className="font-mono text-[10px] uppercase tracking-wider text-ink-500">revoked</span>
      )}
    </li>
  );
}

function NewKey({ onDone }: { onDone: () => void }) {
  const { activeKey } = useDesk();
  const [name, setName] = useState("my bot");
  const [mode, setMode] = useState<"observe" | "enforce">("enforce");
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);

  async function create() {
    setPending(true);
    try {
      const result = await integration.createKey({ name: name.trim() || "my bot", mode }, {
        merchant: activeKey ?? undefined,
      });
      setCreated(result);
      onDone();
    } finally {
      setPending(false);
    }
  }

  if (created) {
    return (
      <div className="rounded-xl border border-hold/30 bg-hold/[0.06] p-4">
        <p className="text-sm font-medium text-ink-50">Copy this secret now</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-300">{created.note}</p>
        <div className="mt-3">
          <CopyField label="HMAC secret" value={created.hmac_secret} />
        </div>
        <button
          type="button"
          onClick={() => setCreated(null)}
          className="mt-3 text-xs text-ink-500 underline-offset-4 hover:text-ink-300 hover:underline"
        >
          I have stored it
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-[200px] flex-1">
        <label htmlFor="key-name" className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-ink-500">
          Name
        </label>
        <input
          id="key-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="w-full rounded-xl border border-line bg-glass px-3 py-2 text-sm text-ink-50 focus:border-gold/60 focus:outline-none"
        />
      </div>
      <div>
        <span className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-ink-500">Mode</span>
        <div className="flex items-center gap-1 rounded-xl border border-line p-1">
          {(["observe", "enforce"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => setMode(option)}
              className={cn(
                "rounded-lg px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors",
                mode === option ? "bg-white/[0.08] text-ink-50" : "text-ink-500 hover:text-ink-300",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={create}
        disabled={pending}
        className="rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover disabled:opacity-60"
      >
        {pending ? "Creating…" : "Create key"}
      </button>
    </div>
  );
}

function curlSnippet(merchant: string, apiBase: string): string {
  return [
    `curl -X POST ${apiBase}/api/v1/p2p/orders/pre-screen \\`,
    `  -H 'content-type: application/json' \\`,
    "  -d '{",
    `    \"order\": {`,
    `      \"order_id\": \"ord_100001\",`,
    `      \"merchant_id\": \"${merchant}\",`,
    "      \"qty\": 25.0, \"price_inr\": 905.0,",
    "      \"buyer\": { \"binance_user\": \"u_amesh\", \"verified_name\": \"Ramesh Kumar\",",
    "                 \"trade_count\": 50, \"account_age_days\": 400, \"completion_rate\": 0.98 }",
    "    }",
    "  }'",
  ].join("\n");
}

function StatusTile({ status }: { status: IntegrationStatus }) {
  const items: Array<{ label: string; value: string; tone: "ok" | "warn" }> = [
    { label: "Transport", value: status.transport, tone: "ok" },
    {
      label: "Bot connected",
      value: status.connected ? `yes · ${status.orders_total} orders` : "no orders yet",
      tone: status.connected ? "ok" : "warn",
    },
    {
      label: "HMAC signing",
      value: status.hmac_enforced ? "enforced server-side" : "not enforced (dev)",
      tone: status.hmac_enforced ? "ok" : "warn",
    },
    {
      label: "API key",
      value: status.has_api_key ? "issued" : "none yet",
      tone: status.has_api_key ? "ok" : "warn",
    },
  ];

  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl border border-line bg-white/[0.02] px-3.5 py-3">
          <dt className="text-[10px] uppercase tracking-[0.18em] text-ink-500">{item.label}</dt>
          <dd className={cn("mt-1 font-mono text-sm", item.tone === "ok" ? "text-ink-50" : "text-hold")}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function SettingsPage() {
  const status = useIntegrationStatus();
  const keys = useApiKeys();
  const current = status.data;

  return (
    <Screen
      title="Settings"
      description="What your bot needs to send, and the credentials it signs with."
      resource={status}
      showWindow={false}
      actions={
        <ActionButton onClick={() => { status.reload(); keys.reload(); }}>
          <RefreshCw className="size-3.5" aria-hidden />
          Refresh
        </ActionButton>
      }
    >
      {() => (
        <div className="flex flex-col gap-5">
          {current ? (
            <>
              <div className="liquid-glass glass-card rounded-2xl p-5">
                <h3 className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Your integration</h3>
                <div className="flex flex-col gap-3">
                  <CopyField label="merchant_id — send this from your bot" value={current.merchant_key} />
                  <StatusTile status={current} />
                  {current.last_order_at ? (
                    <p className="text-[11px] text-ink-500">
                      Last decision received {formatWhen(current.last_order_at)}
                      {current.first_order_at ? ` · first ${formatWhen(current.first_order_at)}` : ""}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="liquid-glass glass-card rounded-2xl p-5">
                <h3 className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Call it yourself</h3>
                <p className="mb-3 text-xs leading-relaxed text-ink-500">
                  The guard is the same endpoint whether a bot or a person calls it. This one needs no
                  session token — it authenticates the workspace by{" "}
                  <code className="font-mono text-ink-300">merchant_id</code>
                  {current.hmac_enforced ? " and a required HMAC signature" : " and, in this deployment, no signature"}.
                </p>
                <pre className="overflow-x-auto rounded-xl border border-line bg-black/30 p-3.5 font-mono text-[11px] leading-relaxed text-ink-300">
                  {curlSnippet(current.merchant_key, typeof window === "undefined" ? "" : `http://${window.location.hostname}:8000`)}
                </pre>
              </div>
            </>
          ) : null}

          <div className="liquid-glass glass-card rounded-2xl p-5">
            <h3 className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-gold">API keys</h3>
            {keys.data && (keys.data as ApiKeyRow[]).length ? (
              <ul className="mb-4">
                {(keys.data as ApiKeyRow[]).map((row) => (
                  <KeyRow key={row.id} row={row} onDone={keys.reload} />
                ))}
              </ul>
            ) : (
              <PanelEmpty
                title="No API keys yet"
                body="A key is only needed for the HMAC signature path. The guard accepts unsigned posts while the server runs without GUARD_HMAC_SECRET."
              />
            )}
            <div className="border-t border-line pt-4">
              <NewKey onDone={keys.reload} />
            </div>
          </div>
        </div>
      )}
    </Screen>
  );
}
