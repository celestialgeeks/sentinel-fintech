import type { OrderRow, OverviewResponse, ProviderStat } from "./types";
import type { DashboardOverview, NeedsActionRow, ProviderHealth, TimeSeriesBucket } from "./dashboard-data";

/**
 * API response → the shapes the presentational components already take.
 *
 * The Overview was built against `lib/dashboard-data.ts`, whose types are a
 * narrowed view of `OverviewResponse`: a `phase` union instead of a string, a
 * `status` union instead of a string, and a chart bucket labelled "Mon 06:00"
 * instead of an ISO instant. Rather than rewrite eight chart components to
 * consume raw API types, the two or three places where the view is narrower than
 * the wire are resolved here, in one file that can be read in a minute.
 *
 * Everything not listed below is passed through untouched, so a field added to
 * the API is still available to a screen that asks for it.
 */

/**
 * Chart labels are rendered in IST because the desk is for Indian merchants and
 * the ledger stores UTC instants. The zone is pinned rather than local so the
 * server's prerender and the browser's hydration agree on the string — reading
 * the machine's timezone here would reproduce the exact mismatch that broke the
 * dashboard header.
 */
const LEDGER_ZONE = "Asia/Kolkata";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** `2026-10-09T04:30:00Z` → `Fri 10:00`, in IST. */
export function bucketLabel(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: LEDGER_ZONE,
    weekday: "short",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(at);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? DAY_NAMES[at.getUTCDay()];
  const hour = parts.find((p) => p.type === "hour")?.value ?? "--";
  return `${weekday} ${hour}:00`;
}

/**
 * A ledger instant as the merchant reads it: `Fri 9 Oct, 10:04`.
 *
 * Zone pinned for the same reason as `bucketLabel` — an unpinned `toLocaleString`
 * is the bug that made the dashboard header hydrate differently on the server and
 * in the browser.
 */
export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "—";
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: LEDGER_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(at);
}

function toNeedsAction(row: OrderRow): NeedsActionRow {
  return {
    order_id: row.order_id,
    buyer_name: row.buyer_name ?? "Unknown buyer",
    buyer_user: row.buyer_user ?? "—",
    // The API types `phase` as a string; the ledger only ever writes these two.
    phase: row.phase === "pre_screen" ? "pre_screen" : "release_gate",
    inr_value: row.inr_value,
    risk_score: row.risk_score,
    hard_rules: row.hard_rules,
    payment_method: row.payment_method ?? "—",
    decided_at: row.decided_at ?? row.created_at,
  };
}

function toProviderHealth(stat: ProviderStat): ProviderHealth {
  return {
    provider: stat.provider,
    category: stat.category,
    calls: stat.calls,
    ok: stat.ok,
    errored: stat.errored,
    unavailable: stat.unavailable,
    p95_latency_ms: stat.p95_latency_ms,
    cost_usd: stat.cost_usd,
    status: stat.status === "ok" ? "ok" : stat.status === "degraded" ? "degraded" : "down",
  };
}

const EMPTY_SPARKLINE = { values: [] as number[] };

export function toOverview(api: OverviewResponse): DashboardOverview {
  return {
    summary: api.summary,
    mix: api.mix,
    timeseries: api.timeseries.map((point): TimeSeriesBucket => ({ ...point, bucket: bucketLabel(point.bucket) })),
    risk_histogram: api.risk_histogram,
    top_rules: api.top_rules,
    providers: api.providers.map(toProviderHealth),
    needs_action: api.needs_action.map(toNeedsAction),
    sparklines: {
      orders: api.sparklines.orders ?? EMPTY_SPARKLINE,
      blocked: api.sparklines.blocked ?? EMPTY_SPARKLINE,
      inr_blocked: api.sparklines.inr_blocked ?? EMPTY_SPARKLINE,
      latency: api.sparklines.latency ?? EMPTY_SPARKLINE,
    },
  };
}
