"use client";

import Link from "next/link";

import { PortalHeader } from "@/components/dashboard/portal-header";
import { VolumeHero } from "@/components/dashboard/volume-hero";
import { MetricsGrid } from "@/components/dashboard/metrics-grid";
import { VerdictRing } from "@/components/dashboard/verdict-ring";
import { RiskHistogram } from "@/components/dashboard/risk-histogram";
import { QuarantineCard } from "@/components/dashboard/quarantine-card";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { ProviderHealth, TopRules } from "@/components/dashboard/signal-panels";
import { PanelEmpty, PanelError, PanelSkeleton } from "@/components/dashboard/data-states";
import { useDesk } from "@/lib/desk-context";
import { useOverview } from "@/lib/queries";

/**
 * Overview — the first screen after login, reading `GET /api/v1/portal/overview`.
 *
 * The layout is unchanged from the design pass; what changed is where the numbers
 * come from. The snapshot endpoint returns the summary, mix, histogram,
 * timeseries, rules, providers and work queue from one ledger read, so the cards
 * cannot disagree with each other the way six separate queries would.
 *
 * An empty desk is rendered as an empty desk. That is the state every new
 * merchant is actually in, and papering over it with demo rows would hide the one
 * thing they need to do next: send an order through the guard.
 */
export default function DashboardOverviewPage() {
  const { booting } = useDesk();
  const { data: d, error, loading, reload } = useOverview();

  if (booting) {
    return (
      <div className="flex flex-col gap-6">
        <PortalHeader />
        <PanelSkeleton lines={4} />
        <PanelSkeleton lines={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <PortalHeader />
        <PanelError message={error} onRetry={reload} />
      </div>
    );
  }

  if (loading && !d) {
    return (
      <div className="flex flex-col gap-6">
        <PortalHeader />
        <PanelSkeleton lines={5} />
        <PanelSkeleton lines={5} />
      </div>
    );
  }

  const empty = d ? d.summary.orders === 0 : true;
  if (empty) {
    return (
      <div className="flex flex-col gap-6">
        <PortalHeader />
        <PanelEmpty
          title="Nothing has been screened on this desk yet"
          body="Sentinel answers the moment your bot posts an order to /api/v1/p2p/orders/pre-screen. Until then this page is legitimately empty — there is no history to show."
          action={
            <Link
              href="/dashboard/connect"
              className="inline-flex items-center rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-[#141210] transition-colors hover:bg-gold-hover"
            >
              Run a decision now
            </Link>
          }
        />
      </div>
    );
  }

  if (!d) return null;

  return (
    <div className="flex flex-col gap-6">
      <PortalHeader />

      <VolumeHero summary={d.summary} timeseries={d.timeseries} />

      <MetricsGrid summary={d.summary} sparklines={d.sparklines} />

      {/* Signals row — three equal tiles. */}
      <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Panel stagger={4}>
          <VerdictRing mix={d.mix} />
        </Panel>
        <Panel stagger={5}>
          <RiskHistogram buckets={d.risk_histogram} />
        </Panel>
        <Panel stagger={6} className="md:col-span-2 lg:col-span-1">
          <QuarantineCard summary={d.summary} />
        </Panel>
      </section>

      {/* Work + context — the HOLD queue carries, health and rules support. */}
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ActivityFeed rows={d.needs_action} />
        </div>
        <div className="flex flex-col gap-5">
          <Panel stagger={7}>
            <ProviderHealth providers={d.providers} />
          </Panel>
          <Panel stagger={8}>
            <TopRules rules={d.top_rules} />
          </Panel>
        </div>
      </section>

      <p className="pt-2 text-center font-mono text-[11px] text-ink-500">
        Live from GET /api/v1/portal/overview · window {d.summary.window} · desk{" "}
        {d.summary.merchant_keys.join(", ") || "—"} · advisory tooling, files nothing.
      </p>
    </div>
  );
}

/** Shared glass tile wrapper so the bento cards keep identical depth + entrance. */
function Panel({
  children,
  stagger,
  className = "",
}: {
  children: React.ReactNode;
  stagger: number;
  className?: string;
}) {
  return (
    <div
      className={`liquid-glass glass-card fade-up rounded-2xl p-6 ${className}`}
      style={{ ["--stagger" as string]: stagger }}
    >
      {children}
    </div>
  );
}
