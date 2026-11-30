/**
 * The one place that talks to the Sentinel API.
 *
 * Three rules hold this together:
 *
 * 1. **A `401` is a refresh, not an error.** Supabase access tokens live an hour
 *    and a merchant leaves the desk open far longer than that, so the wrapper
 *    swaps the refresh token once and replays the original request. A second
 *    `401` after a successful refresh means the session really is gone.
 * 2. **Refresh is single-flight.** Twelve dashboard panels that all discover an
 *    expired token at once must produce one `POST /auth/refresh`, not twelve —
 *    GoTrue rotates a refresh token on first use, so the losers of that race
 *    would present an already-consumed token and get signed out.
 * 3. **Errors arrive as the portal's own shape.** FastAPI reports a failure as
 *    `{"detail": "..."}` and those strings are already written for a merchant
 *    ("email or password is incorrect"), so they are surfaced verbatim rather
 *    than replaced with a generic toast.
 */

import { API_URL } from "./env";
import { accessToken, clearSession, refreshToken, saveSession } from "./session";
import type {
  ApiKeyRow,
  AuthResponse,
  ComplianceRow,
  ConnectionTestResponse,
  CounterpartyRow,
  CreatedApiKey,
  GuardDecision,
  GuardOrderPayload,
  IntegrationStatus,
  LienCaseFile,
  LienRow,
  MeResponse,
  OrderDetail,
  OrderRow,
  OverviewResponse,
  Page,
  StatsSummary,
  VoucherRow,
} from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** True when the caller should stop retrying and send the merchant to `/login`. */
  get isAuthFailure(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

/** Endpoints that must never trigger a refresh, or the retry would recurse. */
const AUTH_ENDPOINTS = ["/api/v1/auth/login", "/api/v1/auth/signup", "/api/v1/auth/refresh", "/api/v1/auth/link"];

type Query = Record<string, string | number | boolean | undefined | null>;

function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

let inFlightRefresh: Promise<string | null> | null = null;

/**
 * Exchange the stored refresh token for a new session.
 *
 * Concurrent callers share one promise. Resolves to the new access token, or
 * `null` when there is no session left — at which point storage is already
 * cleared so nothing keeps presenting a dead token.
 */
async function refreshOnce(): Promise<string | null> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    const current = refreshToken();
    if (!current) {
      clearSession();
      return null;
    }
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: current }),
        cache: "no-store",
      });
      if (!response.ok) {
        clearSession();
        return null;
      }
      const auth = (await response.json()) as AuthResponse;
      saveSession(auth);
      return auth.access_token;
    } catch {
      // A dropped connection is not a revoked session: keep the tokens and let
      // the next request try again, rather than logging someone out over wifi.
      return accessToken();
    }
  })().finally(() => {
    inFlightRefresh = null;
  });

  return inFlightRefresh;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  /** Explicit token for server components, which have no cookie jar to read. */
  token?: string | null;
  /** Set for auth calls that carry their own credential and must not recurse. */
  skipRefresh?: boolean;
}

async function send<T>(path: string, token: string | null, options: RequestOptions): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${withQuery(path, options.query)}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail =
      (payload as { detail?: unknown } | null)?.detail ??
      (typeof payload === "string" && payload ? payload : null) ??
      `the server responded with ${response.status}`;
    throw new ApiError(response.status, String(detail));
  }

  return payload as T;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.token !== undefined ? options.token : accessToken();
  try {
    return await send<T>(path, token, options);
  } catch (error) {
    const isAuthPath = AUTH_ENDPOINTS.some((endpoint) => path.startsWith(endpoint));
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      !options.skipRefresh &&
      !isAuthPath &&
      token
    ) {
      const fresh = await refreshOnce();
      if (fresh) return send<T>(path, fresh, options);
      if (typeof window !== "undefined") {
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        // A hard navigation, not router.push(): the session is gone and every
        // in-memory cache of the previous merchant's ledger has to go with it.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/login?next=${next}&reason=expired`);
      }
      throw error;
    }
    throw error;
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface SignupPayload {
  email: string;
  password: string;
  name?: string;
  business_name?: string;
  country?: string;
  monthly_volume_inr?: number;
  runs_bot?: string;
  merchant_key?: string;
}

export const auth = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const result = await apiFetch<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: { email, password },
      skipRefresh: true,
    });
    saveSession(result);
    return result;
  },

  async signup(payload: SignupPayload): Promise<AuthResponse> {
    const result = await apiFetch<AuthResponse>("/api/v1/auth/signup", {
      method: "POST",
      body: payload,
      skipRefresh: true,
    });
    saveSession(result);
    return result;
  },

  /**
   * Map a Google-signed identity onto a workspace.
   *
   * Called with the token Supabase put in the URL fragment, before anything is
   * stored: `/auth/link` is the endpoint that decides whether this identity owns
   * a desk, and its response is the session the portal then keeps.
   */
  async linkGoogle(bearer: string, payload: { business_name?: string; country?: string; merchant_key?: string } = {}) {
    return apiFetch<MeResponse>("/api/v1/auth/link", {
      method: "POST",
      body: payload,
      token: bearer,
      skipRefresh: true,
    });
  },

  me(token?: string | null): Promise<MeResponse> {
    return apiFetch<MeResponse>("/api/v1/auth/me", { token });
  },

  async logout(): Promise<void> {
    try {
      await apiFetch<void>("/api/v1/auth/logout", { method: "POST" });
    } finally {
      // A failed revoke still ends the local session; leaving the tokens behind
      // would be worse than leaving a GoTrue session alive for its remaining hour.
      clearSession();
    }
  },
};

// ─── Portal reads ─────────────────────────────────────────────────────────────

export const portal = {
  overview: (query?: Query, token?: string | null) =>
    apiFetch<OverviewResponse>("/api/v1/portal/overview", { query, token }),

  stats: (query?: Query, token?: string | null) =>
    apiFetch<StatsSummary>("/api/v1/portal/stats/summary", { query, token }),

  orders: (query?: Query, token?: string | null) =>
    apiFetch<Page<OrderRow>>("/api/v1/portal/orders", { query, token }),

  order: (id: string, token?: string | null) =>
    apiFetch<OrderDetail>(`/api/v1/portal/orders/${encodeURIComponent(id)}`, { token }),

  holds: (query?: Query, token?: string | null) => apiFetch<Page<OrderRow>>("/api/v1/portal/holds", { query, token }),

  counterparties: (query?: Query, token?: string | null) =>
    apiFetch<Page<CounterpartyRow>>("/api/v1/portal/counterparties", { query, token }),

  buyerOrders: (key: string, query?: Query, token?: string | null) =>
    apiFetch<Page<OrderRow>>(`/api/v1/portal/counterparties/${encodeURIComponent(key)}`, { query, token }),

  vouchers: (query?: Query, token?: string | null) =>
    apiFetch<Page<VoucherRow>>("/api/v1/portal/vouchers", { query, token }),

  liens: (query?: Query, token?: string | null) => apiFetch<Page<LienRow>>("/api/v1/portal/liens", { query, token }),

  compliance: (query?: Query, token?: string | null) =>
    apiFetch<Page<ComplianceRow>>("/api/v1/portal/compliance-events", { query, token }),

  /**
   * Release, hold or reject a decision as the merchant.
   *
   * A reason is mandatory server-side (10 characters minimum) and becomes an
   * `override_notes` row carrying the actor's email — this is the audit trail a
   * bank asks for, which is why the form cannot submit without one.
   */
  override: (orderId: string, body: { action: string; reason: string }, query?: Query) =>
    apiFetch<OrderDetail>(`/api/v1/portal/orders/${encodeURIComponent(orderId)}/override`, {
      method: "POST",
      body,
      query,
    }),

  createLien: (body: { order_id?: string; utr?: string; account_no_masked?: string; source?: string; notice_text?: string }, query?: Query) =>
    apiFetch<LienCaseFile>("/api/v1/portal/liens", { method: "POST", body, query }),

  updateLien: (caseRef: string, body: { status: string; note?: string }, query?: Query) =>
    apiFetch<LienRow>(`/api/v1/portal/liens/${encodeURIComponent(caseRef)}`, { method: "PATCH", body, query }),
};

// ─── Integration (`/api/v1/integration/*`) ────────────────────────────────────

export const integration = {
  status: (query?: Query, token?: string | null) =>
    apiFetch<IntegrationStatus>("/api/v1/integration/status", { query, token }),

  keys: (query?: Query, token?: string | null) =>
    apiFetch<ApiKeyRow[]>("/api/v1/integration/keys", { query, token }),

  createKey: (body: { name: string; scopes?: string[]; mode?: string }, query?: Query) =>
    apiFetch<CreatedApiKey>("/api/v1/integration/keys", { method: "POST", body, query }),

  revokeKey: (id: string, query?: Query) =>
    apiFetch<ApiKeyRow>(`/api/v1/integration/keys/${encodeURIComponent(id)}`, { method: "DELETE", query }),

  /** A real decision through the real pipeline, with nothing written. */
  test: (body: { order: GuardOrderPayload; phase: string }) =>
    apiFetch<ConnectionTestResponse>("/api/v1/integration/test", { method: "POST", body }),
};

// ─── Guard (`/api/v1/p2p/*`) — the bot-facing contract ────────────────────────

/**
 * Posted to the same endpoints a merchant's bot posts to.
 *
 * These routes are not session-authenticated: they belong to the bot, and their
 * credential is an optional HMAC signature over the body (`GUARD_HMAC_SECRET`),
 * which the portal itself does not hold. Calling them from the browser is a
 * demo convenience and a local-dev affordance — on a shared deployment the
 * "run a decision" screen should be a server-side call or the route should be
 * signed, and `IntegrationStatus.hmac_enforced` is what tells you which you are on.
 */
export const guard = {
  preScreen: (order: GuardOrderPayload) =>
    apiFetch<GuardDecision>("/api/v1/p2p/orders/pre-screen", {
      method: "POST",
      body: { order, phase: "pre_screen" },
      token: null,
    }),

  releaseGate: (order: GuardOrderPayload) =>
    apiFetch<GuardDecision>("/api/v1/p2p/orders/release-gate", {
      method: "POST",
      body: { order, phase: "release_gate" },
      token: null,
    }),
};

/**
 * Download the filtered CSV as the signed-in merchant.
 *
 * The export is a `Bearer`-protected route, so it cannot be a plain `<a href>`
 * download — a navigated URL carries no `Authorization` header, and putting the
 * token in the query string would leave it in browser history, server logs, and
 * any `Referer` along the way. Fetching it and handing the bytes to a temporary
 * object URL keeps the credential in the header where it belongs.
 */
export async function downloadOrdersCsv(query?: Query): Promise<void> {
  const token = accessToken();
  const response = await fetch(`${API_URL}${withQuery("/api/v1/portal/orders/export", query)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
  });
  if (!response.ok) {
    throw new ApiError(response.status, "the export could not be prepared");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "sentinel-orders.csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoke on the next tick so the navigation has already taken the blob.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
