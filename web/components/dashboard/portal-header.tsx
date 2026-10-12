"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, LogOut, Plus, Search } from "lucide-react";

import { useDesk, WINDOWS, type WindowKey } from "@/lib/desk-context";
import { useHydrated } from "@/lib/hooks";
import { cn } from "@/lib/utils";

/**
 * Dashboard header: greeting, workspace switcher, time window, search, account.
 *
 * **The date is computed after mount, on purpose.** `new Date().getHours()` and an
 * unpinned `toLocaleDateString` were evaluated during render, so the server's
 * prerendered HTML said "Good morning" with one date and the browser's hydration
 * said "Good evening" with another — React logged a hydration mismatch and then
 * kept the server's text, which is how the desk ended up showing a stale day
 * until a navigation. `clockReady` renders a neutral placeholder for the first
 * client paint instead.
 *
 * The window control is only rendered where the API can honour it. Holds,
 * quarantine and freeze cases are live queues with no time filter, so those
 * screens pass `showWindow={false}` rather than showing a selector that does
 * nothing.
 */

function initialsFor(name: string | null, email: string): string {
  const source = name?.trim() || email.split("@")[0] || "merchant";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "M").concat(parts[1]?.[0] ?? "").toUpperCase();
}

export function PortalHeader({ showWindow = true }: { showWindow?: boolean }) {
  const { user, merchants, activeKey, setActiveKey, timeWindow, setWindow, logout } = useDesk();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [term, setTerm] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const clockReady = useHydrated();

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  // Greeting and date, computed once the clock is known to be the browser's.
  const now = new Date();
  const hour = clockReady ? now.getHours() : 12;
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLabel = clockReady
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(now)
    : "";

  const firstName = user?.name?.split(" ")[0] ?? user?.email.split("@")[0] ?? "there";
  const active = merchants.find((m) => m.merchant_key === activeKey);

  function onSearch(event: React.FormEvent) {
    event.preventDefault();
    const q = term.trim();
    if (!q) return;
    router.push(`/dashboard/orders?q=${encodeURIComponent(q)}`);
  }

  return (
    <header className="flex flex-col gap-5 border-b border-line pb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[1.9rem] italic leading-tight tracking-[-0.01em] text-ink-50">
            {greeting}, {firstName}
          </h1>
          <p className="mt-0.5 text-sm text-ink-500">
            {clockReady ? dateLabel : "\u00A0"}
            {active ? ` · ${active.business_name}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Search routes into the order table's own filter, so the result set is
              the same one the merchant can keep working from. */}
          <form onSubmit={onSearch} className="glass-card hidden items-center gap-2 rounded-xl px-3 py-2 md:flex md:w-56">
            <Search className="size-4 shrink-0 text-ink-500" aria-hidden />
            <label htmlFor="desk-search" className="sr-only">
              Search orders by id, UTR, VPA or buyer
            </label>
            <input
              id="desk-search"
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Order, UTR, buyer…"
              className="w-full bg-transparent text-sm text-ink-50 placeholder:text-ink-500 focus:outline-none"
            />
          </form>

          {showWindow ? (
            <div className="glass-soft flex items-center gap-1 rounded-xl p-1" role="group" aria-label="Time window">
              {WINDOWS.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={timeWindow === w}
                  onClick={() => setWindow(w as WindowKey)}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors duration-300 ease-[var(--ease-glass)]",
                    timeWindow === w ? "bg-white/[0.08] text-ink-50" : "text-ink-500 hover:text-ink-300",
                  )}
                >
                  {w}
                </button>
              ))}
            </div>
          ) : null}

          <Link
            href="/dashboard/connect"
            className="inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-[#0a0a0a] shadow-[0_10px_28px_-8px_rgba(167,139,113,0.55)] transition-colors hover:bg-gold-hover"
          >
            <Plus className="size-4" aria-hidden />
            Screen an order
          </Link>

          {/* Account: workspace switcher and sign-out in one place. */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Account and workspaces"
              className="flex items-center gap-2 rounded-full border border-line bg-gradient-to-br from-[#3a3a3a] to-[#141414] py-1 pl-1 pr-2.5 transition-colors hover:border-gold/50"
            >
              <span className="grid size-8 place-items-center rounded-full bg-white/10 font-mono text-xs text-ink-50">
                {user ? initialsFor(user.name, user.email) : "··"}
              </span>
              <ChevronDown className="size-3.5 text-ink-500" aria-hidden />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="glass-soft absolute right-0 z-50 mt-2 w-72 rounded-xl border border-line bg-canvas/95 p-2 backdrop-blur-xl"
              >
                {user ? (
                  <p className="px-2.5 py-2 text-xs text-ink-500">
                    <span className="block truncate text-ink-50">{user.email}</span>
                    {user.name ?? "merchant"}
                  </p>
                ) : null}

                {merchants.length > 1 ? (
                  <div className="mt-1 border-t border-line pt-2">
                    <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">
                      Workspaces
                    </p>
                    {merchants.map((merchant) => (
                      <button
                        key={merchant.merchant_key}
                        type="button"
                        role="menuitemradio"
                        aria-checked={merchant.merchant_key === activeKey}
                        onClick={() => {
                          setActiveKey(merchant.merchant_key);
                          setMenuOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-white/[0.04]",
                          merchant.merchant_key === activeKey ? "text-ink-50" : "text-ink-300",
                        )}
                      >
                        <span className="flex-1 truncate">{merchant.business_name}</span>
                        <span className="font-mono text-[10px] text-ink-500">{merchant.orders}</span>
                        {merchant.merchant_key === activeKey ? <Check className="size-3.5 text-gold" aria-hidden /> : null}
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="mt-1 border-t border-line pt-2">
                  {pathname !== "/dashboard/settings" ? (
                    <Link
                      href="/dashboard/settings"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-lg px-2.5 py-2 text-sm text-ink-300 transition-colors hover:bg-white/[0.04] hover:text-ink-50"
                    >
                      Integration &amp; API key
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      void logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-ink-300 transition-colors hover:bg-white/[0.04] hover:text-ink-50"
                  >
                    <LogOut className="size-4" aria-hidden />
                    Sign out
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

export default PortalHeader;
