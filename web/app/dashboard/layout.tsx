import type { Metadata } from "next";
import { cookies } from "next/headers";

import { DeskProvider, MERCHANT_COOKIE, WINDOW_COOKIE } from "@/lib/desk-context";
import { PortalShell } from "@/components/dashboard/portal-shell";
import { auth } from "@/lib/api";
import { ACCESS_COOKIE } from "@/lib/session";

export const metadata: Metadata = {
  title: "Merchant desk",
  description: "Sentinel merchant portal — pre-settlement AML guard overview.",
};

/**
 * Everything under `/dashboard` shares the portal shell: the fixed glass sidebar,
 * the ambient noir backdrop, and the mobile nav drawer. Individual screens fill
 * the main column only.
 *
 * The session is resolved here, on the server, from the access token cookie.
 * Two reasons not to let each screen do it in the browser: the header would
 * render "Loading, Ramesh" then swap to the merchant's real name on every
 * navigation, and reading the active workspace and time window out of a cookie
 * client-side is exactly how a hydration mismatch gets introduced — the server's
 * HTML and the first client render would disagree about which desk is open.
 *
 * A failed lookup is not an error state here. An expired access token is normal
 * after an hour; `DeskProvider` re-authenticates from the client, where the
 * refresh token can be rotated and the cookies rewritten.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const token = store.get(ACCESS_COOKIE)?.value ?? null;
  const me = token ? await auth.me(token).catch(() => null) : null;

  return (
    <DeskProvider
      initialMe={me}
      initialMerchant={store.get(MERCHANT_COOKIE)?.value ?? null}
      initialWindow={store.get(WINDOW_COOKIE)?.value ?? null}
    >
      <PortalShell>{children}</PortalShell>
    </DeskProvider>
  );
}
