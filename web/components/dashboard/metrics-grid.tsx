import { cn } from "@/lib/utils";
import { toPoints, linePath, areaPath } from "@/components/dashboard/chart-helpers";
import type { Sparkline, StatsSummary } from "@/lib/dashboard-data";
import { formatINR } from "@/lib/dashboard-data";

/**
 * The three-up metrics grid (Zenix "spending / usage / savings"). Sentinel maps
 * those slots onto the three verdict outcomes — the money the desk actually
 * triages: Blocked, On hold, Cleared. Colour always rides alongside a word and a
 * figure, never hue alone (Neural Noir rule).
 *
 * **Every number on these cards is computed from the summary it is showing.**
 * The version that shipped with the mock desk carried a hard-coded `delta`
 * ("12.5% vs prev") and three hard-coded sparkline arrays. Under live money those
 * became invented statistics — a percentage change against a previous window the
 * API does not compute, plotted from a series nobody measured. So:
 *
 * * the delta line is gone, replaced by a share of this window's decisions, which
 *   is arithmetic on numbers we actually have;
 * * a sparkline renders only where `sparklines` really carries that series, and
 *   says what it plots. The API publishes daily `inr_blocked`, `blocked`,
 *   `orders` and `latency` — there is no daily "rupees on hold" or "rupees
 *   cleared" series, so those two cards show no chart rather than a decorative one.
 */

const CW = 240;
const CH = 56;

interface Metric {
  key: string;
  label: string;
  value: string;
  sub: string;
  /** A computed share of the window, never a comparison we cannot make. */
  foot: string;
  accent: string;
  icon: "block" | "hold" | "allow";
  series?: number[];
  seriesCaption?: string;
}

function share(part: number, whole: number): string {
  if (!whole) return "no decisions in this window";
  return `${((part / whole) * 100).toFixed(1)}% of decisions in this window`;
}

export function MetricsGrid({
  summary,
  sparklines,
}: {
  summary: StatsSummary;
  sparklines?: Record<string, Sparkline>;
}) {
  const total = summary.verdicts.allow + summary.verdicts.hold + summary.verdicts.block;
  const blockedSeries = sparklines?.inr_blocked?.values ?? [];

  const metrics: Metric[] = [
    {
      key: "blocked",
      label: "Blocked",
      value: formatINR(summary.inr_blocked),
      sub: `${summary.verdicts.block} orders refused pre-escrow`,
      foot: share(summary.verdicts.block, total),
      accent: "var(--block)",
      icon: "block",
      // Real: daily rupees blocked over the last seven days.
      series: blockedSeries.length > 1 ? blockedSeries : undefined,
      seriesCaption: "₹ blocked per day · last 7 days",
    },
    {
      key: "hold",
      label: "On hold",
      value: formatINR(summary.inr_on_hold),
      sub: `${summary.holds_open} awaiting you · ${summary.holds_overdue} overdue`,
      foot: share(summary.verdicts.hold, total),
      accent: "var(--hold)",
      icon: "hold",
      // No daily "rupees held" series exists server-side; an invented line here
      // would be the most misleading chart on the page, so the card shows none.
    },
    {
      key: "cleared",
      label: "Cleared",
      value: formatINR(summary.inr_released),
      sub: `${summary.verdicts.allow} auto-released`,
      foot: `${summary.auto_cleared_pct.toFixed(1)}% cleared without a human`,
      accent: "var(--allow)",
      icon: "allow",
    },
  ];

  return (
    <div className="grid gap-5 md:grid-cols-3">
      {metrics.map((m, i) => (
        <MetricCard key={m.key} metric={m} stagger={i + 1} />
      ))}
    </div>
  );
}

function MetricCard({ metric, stagger }: { metric: Metric; stagger: number }) {
  const points = metric.series ? toPoints(metric.series, CW, CH, { min: 0 }) : [];
  const line = metric.series ? linePath(points) : "";
  const area = metric.series ? areaPath(points, CH) : "";
  const gradientId = `metric-area-${metric.key}`;

  return (
    <article
      className="liquid-glass glass-card fade-up group relative overflow-hidden rounded-2xl p-5"
      style={{ ["--stagger" as string]: stagger }}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-500">{metric.label}</p>
          <p className="mt-2 font-serif text-3xl font-semibold tracking-[-0.02em] text-ink-50 tabular">
            {metric.value}
          </p>
        </div>
        <span
          className="grid size-9 shrink-0 place-items-center rounded-xl"
          style={{ background: `color-mix(in oklab, ${metric.accent} 14%, transparent)`, color: metric.accent }}
          aria-hidden
        >
          <MetricGlyph kind={metric.icon} />
        </span>
      </div>

      <p className="mt-1 text-xs text-ink-300">{metric.sub}</p>
      <p className="mt-2 font-mono text-[11px] text-ink-500">{metric.foot}</p>

      {metric.series ? (
        <>
          <svg
            viewBox={`0 0 ${CW} ${CH}`}
            width="100%"
            height={CH}
            preserveAspectRatio="none"
            className="mt-4 overflow-visible"
            role="img"
            aria-label={metric.seriesCaption ?? metric.label}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={metric.accent} stopOpacity="0.35" />
                <stop offset="100%" stopColor={metric.accent} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${gradientId})`} />
            <path d={line} fill="none" stroke={metric.accent} strokeWidth={2} strokeLinecap="round" />
          </svg>
          {metric.seriesCaption ? (
            <p className="mt-1.5 font-mono text-[10px] text-ink-500">{metric.seriesCaption}</p>
          ) : null}
        </>
      ) : (
        <p
          className={cn(
            "mt-4 border-t border-dashed border-line pt-3 font-mono text-[10px] leading-relaxed text-ink-500",
          )}
        >
          No daily series published for this figure.
        </p>
      )}
    </article>
  );
}

function MetricGlyph({ kind }: { kind: Metric["icon"] }) {
  if (kind === "block")
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="8" cy="8" r="6" />
        <path d="M5 11 11 5" strokeLinecap="round" />
      </svg>
    );
  if (kind === "hold")
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="8" cy="8" r="6" />
        <path d="M6.5 6v4M9.5 6v4" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="8" cy="8" r="6" />
      <path d="M5.5 8.2 7 9.7l3.8-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default MetricsGrid;
