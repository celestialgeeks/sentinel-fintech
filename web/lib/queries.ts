"use client";

import { portal } from "./api";
import { useDesk, type WindowKey } from "./desk-context";
import { useResource } from "./hooks";
import { toOverview } from "./adapt";
import { integration } from "./api";

/**
 * Desk-scoped reads.
 *
 * Every screen asks for the same two things — the current workspace and the
 * current window — so the wiring lives here rather than being restated in each
 * page. A workspace switch then re-points the sidebar, the header and every panel
 * at once, and they cannot disagree about which desk is open.
 *
 * **The window is only sent where the endpoint can honour it.** `/portal/overview`
 * takes a named `window`. `/portal/orders` and `/portal/counterparties` take a
 * `since` instant instead, so the name is translated into one here.
 * `/portal/holds`, `/portal/vouchers` and `/portal/liens` take neither — they are
 * live queues (everything currently held, quarantined, frozen), so no time
 * parameter is sent at all. That matters because FastAPI silently ignores an
 * unknown query parameter: passing `window` to the holds worklist would have
 * produced a toggle that looks like it works and changes nothing, which is worse
 * than not offering it.
 */

/** IST is UTC+5:30 year-round, so a fixed offset is exact and needs no tz database. */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const WINDOW_HOURS: Record<string, number> = { "24h": 24, "7d": 24 * 7, "30d": 24 * 30 };

/** Start of the current trading day as the merchant experiences it, in IST. */
export function istDayStartIso(now: Date = new Date()): string {
  const localNow = now.getTime() + IST_OFFSET_MS;
  const localDayStart = Math.floor(localNow / 86_400_000) * 86_400_000;
  return new Date(localDayStart - IST_OFFSET_MS).toISOString();
}

/** The instant a named window begins at, or `undefined` for "all". */
export function windowSince(window: WindowKey, now: Date = new Date()): string | undefined {
  if (window === "all") return undefined;
  if (window === "today") return istDayStartIso(now);
  const hours = WINDOW_HOURS[window];
  return hours ? new Date(now.getTime() - hours * 3_600_000).toISOString() : undefined;
}

type Query = Record<string, string | number | boolean | undefined>;

interface DeskContextValue {
  merchant: string;
  timeWindow: WindowKey;
  /** `since` for the endpoints that filter history by instant. */
  since?: string;
}

const NO_WORKSPACE = "This login is not attached to a merchant workspace yet.";

function useDeskResource<T>(loader: (context: DeskContextValue) => Promise<T>, extra?: Query) {
  const { activeKey, timeWindow } = useDesk();
  const since = windowSince(timeWindow);
  const resource = useResource(
    async () => {
      if (!activeKey) throw new Error(NO_WORKSPACE);
      return loader({ merchant: activeKey, timeWindow, ...(since ? { since } : {}) });
    },
    [activeKey, timeWindow, JSON.stringify(extra ?? {})],
  );
  return { ...resource, activeKey, timeWindow, since };
}

/** The Overview snapshot, adapted to the shapes the chart components already take. */
export function useOverview() {
  const { activeKey, timeWindow } = useDesk();
  const resource = useResource(
    async () => {
      if (!activeKey) throw new Error(NO_WORKSPACE);
      return toOverview(await portal.overview({ merchant: activeKey, window: timeWindow }));
    },
    [activeKey, timeWindow],
  );
  return { ...resource, activeKey, timeWindow };
}

export function useOrders(extra?: Query) {
  return useDeskResource(
    ({ merchant, since }) => portal.orders({ merchant, limit: 100, ...(since ? { since } : {}), ...(extra ?? {}) }),
    extra,
  );
}

/** The step-up worklist. Live queue: no time filter is offered by the API. */
export function useHolds(extra?: Query) {
  return useDeskResource(({ merchant }) => portal.holds({ merchant, limit: 100, ...(extra ?? {}) }), extra);
}

export function useVouchers(extra?: Query) {
  return useDeskResource(({ merchant }) => portal.vouchers({ merchant, limit: 100, ...(extra ?? {}) }), extra);
}

export function useLiens(extra?: Query) {
  return useDeskResource(({ merchant }) => portal.liens({ merchant, limit: 100, ...(extra ?? {}) }), extra);
}

export function useCompliance(extra?: Query) {
  return useDeskResource(({ merchant }) => portal.compliance({ merchant, limit: 100, ...(extra ?? {}) }), extra);
}

export function useCounterparties(extra?: Query) {
  return useDeskResource(
    ({ merchant, since }) =>
      portal.counterparties({ merchant, limit: 100, ...(since ? { since } : {}), ...(extra ?? {}) }),
    extra,
  );
}

/** KPI strip only — cheaper than the whole snapshot when a panel needs one number. */
export function useStats() {
  return useDeskResource(({ merchant, timeWindow }) => portal.stats({ merchant, window: timeWindow }));
}

/** Whether the bot is actually wired up: transport, first/last order, HMAC posture. */
export function useIntegrationStatus() {
  return useDeskResource(({ merchant }) => integration.status({ merchant }));
}

export function useApiKeys() {
  return useDeskResource(({ merchant }) => integration.keys({ merchant }));
}
