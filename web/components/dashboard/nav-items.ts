import type { LucideIcon } from "lucide-react";
import {
  LayoutGrid,
  Radio,
  List,
  Clock,
  Users,
  Landmark,
  ShieldAlert,
  ScrollText,
  ChartColumn,
  Settings,
  Zap,
} from "lucide-react";

/**
 * Single source of truth for the desk navigation, shared by the desktop sidebar
 * and the mobile drawer so the two can never drift. Mirrors the merchant portal
 * IA in docs/PORTAL_API.md §5.
 *
 * `live` is not decoration. A nav item that goes to a screen with no data behind
 * it is worse than no nav item at all, so every entry declares which of the two
 * it is: `live` renders, `planned` routes to a screen that says plainly what is
 * missing and which endpoint will fill it. Nothing in between.
 */
export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  live: boolean;
  /** Short reason shown on a planned screen, e.g. what it is waiting on. */
  note?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Monitor",
    items: [
      { name: "Overview", href: "/dashboard", icon: LayoutGrid, live: true },
      {
        name: "Live feed",
        href: "/dashboard/feed",
        icon: Radio,
        live: false,
        note: "The SSE endpoint exists (GET /api/v1/portal/feed) but the desk has no streaming client yet.",
      },
      { name: "Orders", href: "/dashboard/orders", icon: List, live: true },
      { name: "Holds", href: "/dashboard/holds", icon: Clock, live: true },
    ],
  },
  {
    label: "Operations",
    items: [
      { name: "Screen an order", href: "/dashboard/connect", icon: Zap, live: true },
      { name: "Buyers", href: "/dashboard/buyers", icon: Users, live: true },
      { name: "Quarantine", href: "/dashboard/quarantine", icon: Landmark, live: true },
      { name: "Freeze cases", href: "/dashboard/freezes", icon: ShieldAlert, live: true },
      { name: "Compliance", href: "/dashboard/compliance", icon: ScrollText, live: true },
      {
        name: "Insights",
        href: "/dashboard/insights",
        icon: ChartColumn,
        live: false,
        note: "GET /api/v1/portal/insights returns the same snapshot as the Overview. Its own tuning view — rule-by-rule precision and cost per signal — is not built, so the Overview carries those panels for now.",
      },
      { name: "Settings", href: "/dashboard/settings", icon: Settings, live: true },
    ],
  },
];

/** Every route the desk can actually render with live data behind it. */
export const LIVE_HREFS = new Set(NAV_GROUPS.flatMap((group) => group.items.filter((i) => i.live).map((i) => i.href)));

export function navItemFor(pathname: string): NavItem | undefined {
  const items = NAV_GROUPS.flatMap((group) => group.items);
  return items.find((item) =>
    item.href === "/dashboard" ? pathname === "/dashboard" : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
