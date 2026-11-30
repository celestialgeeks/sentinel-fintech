"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { ApiError, auth } from "./api";
import { clearSession } from "./session";
import type { MeResponse, MerchantRef, UserInfo } from "./types";

/**
 * The desk's identity and display context, in one place.
 *
 * Everything under `/dashboard` needs the same three facts — who is signed in,
 * which of their workspaces they are looking at, and over what window. Holding
 * them in a context instead of per-screen means a workspace switch re-points
 * every panel at once, and the sidebar, header and data calls can never disagree
 * about which desk is open.
 *
 * The active workspace and window are persisted to cookies and hydrated on the
 * server (see `app/dashboard/layout.tsx`) rather than in `localStorage`. Two
 * reasons: a value that differs between the server render and the first client
 * render is a hydration mismatch by definition, and `localStorage` would make the
 * choice per-browser instead of per-merchant-session.
 *
 * Note the state is called `timeWindow`, not `window`. Shadowing the global here
 * turns `window.location` into a type error on the range selector — which is
 * exactly what it looked like when this file first failed to compile.
 */

export const WINDOWS = ["today", "24h", "7d", "30d", "all"] as const;
export type WindowKey = (typeof WINDOWS)[number];

export const MERCHANT_COOKIE = "sentinel_active_merchant";
export const WINDOW_COOKIE = "sentinel_window";

interface DeskValue {
  user: UserInfo | null;
  merchants: MerchantRef[];
  /** The workspace every read is scoped to. `null` until `/auth/me` resolves. */
  activeKey: string | null;
  setActiveKey: (key: string) => void;
  timeWindow: WindowKey;
  setWindow: (window: WindowKey) => void;
  /** True while there is no session and no failure yet — the "signing in" skeleton. */
  booting: boolean;
  error: string | null;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const DeskContext = createContext<DeskValue | null>(null);

/**
 * Stable empty list. `me?.merchants ?? []` would allocate a new array on every
 * render while the session is still loading, which invalidates the context memo
 * and re-renders every consumer of the desk.
 */
const NO_MERCHANTS: MerchantRef[] = [];

function clampWindow(raw: string | null | undefined): WindowKey {
  return WINDOWS.includes(raw as WindowKey) ? (raw as WindowKey) : "7d";
}

export function DeskProvider({
  children,
  initialMe,
  initialMerchant,
  initialWindow,
}: {
  children: React.ReactNode;
  initialMe: MeResponse | null;
  initialMerchant: string | null;
  initialWindow: string | null;
}) {
  const [me, setMe] = useState<MeResponse | null>(initialMe);
  const [requestedKey, setRequestedKey] = useState<string | null>(initialMerchant);
  const [timeWindow, setWindow] = useState<WindowKey>(clampWindow(initialWindow));
  const [error, setError] = useState<string | null>(null);

  // Which desk is open is *derived*, not stored. A workspace can disappear under
  // the merchant — membership revoked, desk deleted — and the old effect that
  // re-pointed the state after `/auth/me` arrived caused a second render and a
  // flash of the wrong desk. Falling back during render means the value a screen
  // reads is always one the caller can actually see.
  const merchants = me?.merchants ?? NO_MERCHANTS;
  const activeKey = merchants.some((m) => m.merchant_key === requestedKey)
    ? requestedKey
    : (merchants[0]?.merchant_key ?? null);

  // The server render had no usable token (an expired access token is the common
  // case). Ask once from the client, where `apiFetch` can rotate the refresh token
  // and rewrite the cookies — a server component cannot set cookies.
  //
  // A failure here must surface. `booting` is `!me && !error`, so swallowing the
  // rejection left the desk on a loading skeleton forever: the access token
  // expires an hour into a session, which means a laptop that slept between two
  // parts of a demo would show a spinner and nothing else. Recording the error
  // lets each screen offer a retry, and dropping the cookies sends the next
  // navigation to /login instead of back into this loop.
  useEffect(() => {
    if (me) return;
    let cancelled = false;
    auth
      .me()
      .then((result) => !cancelled && setMe(result))
      .catch((caught: unknown) => {
        if (cancelled) return;
        if (caught instanceof ApiError && caught.isAuthFailure) clearSession();
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Your session could not be restored. Sign in again.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [me]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.cookie = `${WINDOW_COOKIE}=${timeWindow}; path=/; max-age=31536000; samesite=lax`;
  }, [timeWindow]);

  useEffect(() => {
    if (typeof document === "undefined" || !activeKey) return;
    document.cookie = `${MERCHANT_COOKIE}=${activeKey}; path=/; max-age=31536000; samesite=lax`;
  }, [activeKey]);

  const refreshMe = useCallback(async () => {
    try {
      setMe(await auth.me());
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "could not reload your account");
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } finally {
      // Revocation is best-effort; the local session ends either way.
      clearSession();
      document.cookie = `${MERCHANT_COOKIE}=; path=/; max-age=0`;
    }
    // A full navigation rather than router.refresh(): every cached response and
    // every in-memory panel belongs to the merchant who just left.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }, []);

  const value = useMemo<DeskValue>(
    () => ({
      user: me?.user ?? null,
      merchants,
      activeKey,
      setActiveKey: setRequestedKey,
      timeWindow,
      setWindow,
      booting: !me && !error,
      error,
      logout,
      refreshMe,
    }),
    [me, merchants, activeKey, timeWindow, error, logout, refreshMe],
  );

  return <DeskContext.Provider value={value}>{children}</DeskContext.Provider>;
}

export function useDesk(): DeskValue {
  const value = useContext(DeskContext);
  if (!value) throw new Error("useDesk must be used inside <DeskProvider>");
  return value;
}
