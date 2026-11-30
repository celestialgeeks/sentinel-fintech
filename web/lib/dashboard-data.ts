/**
 * View shapes and formatters for the merchant desk.
 *
 * This file used to carry an illustrative payload so the Overview could be built
 * before the API was wired. That dataset is gone — every screen now reads the
 * portal API — and what remains is deliberately kept, because the presentational
 * components are typed against these narrower views rather than the raw wire
 * types. `lib/adapt.ts` is where an `OverviewResponse` becomes a
 * `DashboardOverview`.
 *
 * The shapes mirror `OverviewResponse` / `StatsSummary` from docs/PORTAL_API.md §5
 * exactly (same field names, same units: risk/confidence are 0–1 floats, money is
 * a raw number — INR for `inr_*`, USD for `*_usd`).
 */

export type Verdict = "ALLOW" | "HOLD" | "BLOCK";
export type ProviderStatus = "ok" | "degraded" | "down";

export interface Sparkline {
  /** 7 points, oldest → newest, today last. */
  values: number[];
}

export interface StatsSummary {
  merchant_keys: string[];
  window: string;
  orders: number;
  verdicts: { allow: number; hold: number; block: number; degraded: number };
  inr_blocked: number;
  inr_released: number;
  inr_on_hold: number;
  auto_cleared_pct: number;
  median_latency_ms: number;
  p95_latency_ms: number;
  vendor_spend_usd: number;
  spend_per_order_usd: number;
  holds_open: number;
  holds_overdue: number;
  quarantine_inr: number;
  awaiting_sweep_inr: number;
  unmatched_credits: number;
  lien_cases_open: number;
}

export interface TimeSeriesBucket {
  bucket: string;
  allow: number;
  hold: number;
  block: number;
  inr_blocked: number;
  decisions: number;
}

export interface RiskBucket {
  low: number;
  high: number;
  count: number;
}

export interface TopRule {
  name: string;
  triggers: number;
  led_to_block: number;
}

export interface ProviderHealth {
  provider: string;
  category: string;
  calls: number;
  ok: number;
  errored: number;
  unavailable: number;
  p95_latency_ms: number;
  cost_usd: number;
  status: ProviderStatus;
}

export interface NeedsActionRow {
  order_id: string;
  buyer_name: string;
  buyer_user: string;
  phase: "pre_screen" | "release_gate";
  inr_value: number;
  risk_score: number;
  hard_rules: string[];
  payment_method: string;
  decided_at: string;
}

export interface DashboardOverview {
  summary: StatsSummary;
  mix: { allow: number; hold: number; block: number; degraded: number };
  timeseries: TimeSeriesBucket[];
  risk_histogram: RiskBucket[];
  top_rules: TopRule[];
  providers: ProviderHealth[];
  needs_action: NeedsActionRow[];
  sparklines: {
    orders: Sparkline;
    blocked: Sparkline;
    inr_blocked: Sparkline;
    latency: Sparkline;
  };
}


// ─── Formatting helpers (single source of truth for the money/percent rules
//     documented in PORTAL_API.md §4). ──────────────────────────────────────────

/** Indian-grouped rupee, no decimals for big figures. */
export function formatINR(n: number, opts: { decimals?: number } = {}): string {
  const decimals = opts.decimals ?? (Math.abs(n) >= 1000 ? 0 : 2);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(n);
}

/** Compact rupee for axis labels and tight cards: ₹1.4L, ₹8.2L. */
export function formatINRCompact(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`;
  return `₹${n.toFixed(0)}`;
}

export function formatUSD(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: n < 1 ? 4 : 2,
  }).format(n);
}

/** risk/confidence arrive as 0–1 floats — render as percent, never rescaled. */
export function formatPct(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}
