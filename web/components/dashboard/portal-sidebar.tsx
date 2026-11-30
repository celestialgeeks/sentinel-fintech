"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatUSD } from "@/lib/dashboard-data";
import { useDesk } from "@/lib/desk-context";
import { useStats } from "@/lib/queries";
import { NAV_GROUPS } from "@/components/dashboard/nav-items";

/**
 * Portal sidebar: navigation, the open workspace, and what the guard has done.
 *
 * The counts are read from `GET /api/v1/portal/stats/summary` for the selected
 * workspace rather than hard-coded. That is the difference between a badge that
 * means "one hold is waiting on you" and a badge that means "this screenshot was
 * built with a 1 in it" — the old one said `1` on Holds and Freeze cases
 * permanently, including on a desk with neither.
 *
 * A nav item whose screen is not built is still listed, marked. Hiding it would
 * make the desk look complete; showing it as a dead link would make it look
 * broken. Naming it as planned is the honest third option.
 */
export function PortalSidebar() {
  const pathname = usePathname();
  const { activeKey, merchants } = useDesk();
  const { data: stats, loading } = useStats();
  const active = merchants.find((m) => m.merchant_key === activeKey);

  const badges: Record<string, number> = {
    "/dashboard/holds": stats?.holds_open ?? 0,
    "/dashboard/freezes": stats?.lien_cases_open ?? 0,
    "/dashboard/quarantine": stats?.unmatched_credits ?? 0,
  };

  return (
    <aside className="glass-soft sticky top-0 z-20 hidden h-screen w-[280px] shrink-0 flex-col border-r border-line px-5 py-6 lg:flex">
      {/* Wordmark — 44px white box with the black Sentinel initial, per Zenix logo. */}
      <Link href="/dashboard" className="mb-8 flex items-center gap-3" aria-label="Sentinel dashboard">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white font-serif text-2xl font-bold italic text-black shadow-[0_10px_28px_-8px_rgba(255,255,255,0.35)]">
          S
        </span>
        <span className="leading-tight">
          <span className="block font-serif text-lg italic tracking-tight text-ink-50">Sentinel</span>
          <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-ink-500">Merchant desk</span>
        </span>
      </Link>

      {active ? (
        <div className="mb-6 rounded-xl border border-line bg-white/[0.03] px-3.5 py-3">
          <p className="truncate text-sm font-medium text-ink-50">{active.business_name}</p>
          <p className="mt-0.5 font-mono text-[10px] text-ink-500">
            {active.merchant_key} · {active.role}
          </p>
        </div>
      ) : null}

      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">{group.label}</p>
            <ul className="flex flex-col gap-1">
              {group.items.map((item) => {
                const activeLink =
                  item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);
                const Icon = item.icon;
                const count = badges[item.href] ?? 0;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={activeLink ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-300 ease-[var(--ease-glass)]",
                        activeLink
                          ? "bg-white/[0.06] text-ink-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]"
                          : "text-ink-300 hover:bg-white/[0.03] hover:text-ink-50",
                        !item.live && "opacity-70",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-[17px] shrink-0 transition-colors duration-300",
                          activeLink ? "text-gold" : "text-ink-500 group-hover:text-gold-light",
                        )}
                        strokeWidth={1.8}
                        aria-hidden
                      />
                      <span className="flex-1">{item.name}</span>
                      {count > 0 ? (
                        <span className="grid min-w-5 place-items-center rounded-full bg-hold/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-hold">
                          {count}
                        </span>
                      ) : !item.live ? (
                        <span className="rounded-full border border-line px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-ink-500">
                          soon
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Guard status: what this workspace has actually put through the pipeline. */}
      <div className="float mt-6">
        <GuardStatusCard
          orders={stats?.orders ?? 0}
          spendUsd={stats?.vendor_spend_usd ?? 0}
          window={stats?.window ?? "—"}
          loading={loading}
        />
      </div>
    </aside>
  );
}

function GuardStatusCard({
  orders,
  spendUsd,
  window,
  loading,
}: {
  orders: number;
  spendUsd: number;
  window: string;
  loading: boolean;
}) {
  return (
    <div className="liquid-glass glass-strong rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs font-medium text-ink-300">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-allow opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-allow" />
          </span>
          API reachable
        </span>
        {loading ? <Loader2 className="size-3 animate-spin text-ink-500" aria-hidden /> : null}
      </div>
      <p className="mt-3 font-mono text-2xl font-medium tabular text-ink-50">
        {orders} <span className="text-sm font-normal text-ink-500">decisions</span>
      </p>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[11px]">
        <span className="text-ink-500">Spend · {window}</span>
        <span className="font-mono tabular text-ink-300">{formatUSD(spendUsd)}</span>
      </div>
    </div>
  );
}

export default PortalSidebar;
