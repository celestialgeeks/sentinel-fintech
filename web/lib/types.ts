/**
 * TypeScript mirrors of the portal's Pydantic responses.
 *
 * Field names are kept identical to `src/portal/schemas/*` on purpose — no
 * camelCase translation layer — so a response can be read straight off the wire
 * and a mismatch against the API is a type error rather than a runtime `undefined`
 * three screens away. When you change a schema in Python, change it here too.
 */

// ─── Auth (`src/portal/schemas/auth.py`) ──────────────────────────────────────

export interface MerchantRef {
  merchant_key: string;
  business_name: string;
  role: string;
  country: string;
  orders: number;
}

export interface UserInfo {
  user_id: number;
  email: string;
  name: string | null;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: UserInfo;
  merchants: MerchantRef[];
}

export interface MeResponse {
  user: UserInfo;
  merchants: MerchantRef[];
}

// ─── Pagination (`src/portal/schemas/common.py`) ──────────────────────────────

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

// ─── Ledger rows (`src/portal/schemas/ledger.py`) ─────────────────────────────

export interface OrderRow {
  order_id: string;
  merchant_id: string;
  decided_at: string | null;
  created_at: string;
  phase: string;
  asset: string;
  fiat: string;
  qty: number;
  price_inr: number;
  inr_value: number;
  buyer_user: string | null;
  buyer_name: string | null;
  buyer_country: string | null;
  verdict: string;
  action: string;
  risk_score: number;
  confidence: number;
  hard_rules: string[];
  reasons: string[];
  degraded: boolean;
  evidence_ref: string | null;
  voucher_ref: string | null;
  pool: string | null;
  voucher_status: string | null;
  utr: string | null;
  payer_name: string | null;
  account_no_masked: string | null;
  payment_method: string | null;
  spend_usd: number;
  latency_ms: number;
  rules_total: number;
}

export interface DecisionBlock {
  verdict: string;
  action: string;
  risk_score: number;
  confidence: number;
  hard_rules: string[];
  reasons: string[];
  evidence: string[];
  step_up: string[];
  behavioural_score: number;
  vendor_max_risk: number;
  composite: number;
  degraded: boolean;
  decided_at: string | null;
}

export interface BuyerBlock {
  binance_user: string | null;
  verified_name: string | null;
  country: string | null;
  trade_count: number;
  completion_rate: number;
  account_age_days: number | null;
  chat_snippet: string | null;
  chat_red_flags: string[];
  risk_flags: string[];
}

export interface PaymentBlock {
  method: string | null;
  utr: string | null;
  vpa: string | null;
  account_no_masked: string | null;
  ifsc: string | null;
  bank_name: string | null;
  payer_name_on_account: string | null;
  amount: number | null;
  credit_ts: string | null;
  confirmed: boolean;
}

export interface WalletBlock {
  chain: string | null;
  deposit_address: string | null;
  withdrawal_address: string | null;
  exchange: string | null;
}

export interface VendorCallRow {
  provider: string;
  category: string;
  status: string;
  risk: number;
  detail: string;
  matched_list: string;
  raw_ref: string;
  cost_usd: number;
  latency_ms: number;
}

export interface EvidenceMeta {
  reference: string;
  phase: string;
  verdict: string;
  created_at: string | null;
  formats: string[];
  download_path: string;
}

export interface OverrideRow {
  actor_email: string;
  action: string;
  from_verdict: string;
  reason: string;
  created_at: string;
}

export interface TimelineNode {
  name: string;
  at: string | null;
  detail: string;
}

/** `GET /portal/orders/{id}` — everything the order drawer shows, in one call. */
export interface OrderDetail {
  order: OrderRow;
  decision: DecisionBlock;
  buyer: BuyerBlock;
  payment: PaymentBlock | null;
  wallet: WalletBlock | null;
  vendor_calls: VendorCallRow[];
  evidence: EvidenceMeta | null;
  voucher: VoucherRow | null;
  compliance: ComplianceRow[];
  overrides: OverrideRow[];
  timeline: TimelineNode[];
  not_screened: boolean;
}

export interface CounterpartyRow {
  buyer_key: string;
  binance_user: string | null;
  verified_name: string | null;
  seen: number;
  flagged: number;
  clean_streak: number;
  allow: number;
  hold: number;
  block: number;
  inr_traded: number;
  inr_blocked: number;
  last_risk: number | null;
  last_verdict: string | null;
  last_seen_at: string | null;
  first_seen_at: string | null;
  watch: boolean;
}

export interface VoucherRow {
  voucher_ref: string;
  order_id: string;
  virtual_account: string | null;
  vpa: string | null;
  utr: string | null;
  amount: number | null;
  pool: string;
  status: string;
  credited_at: string | null;
  sweep_after: string | null;
  alerts: string[];
}

export interface LienRow {
  case_ref: string;
  merchant_id: string;
  order_id: string | null;
  utr: string | null;
  account_no_masked: string | null;
  source: string;
  status: string;
  notice_text: string | null;
  evidence_reference: string | null;
  evidence_available: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface LienCreateRequest {
  order_id?: string | null;
  utr?: string | null;
  account_no_masked?: string | null;
  source?: string;
  notice_text?: string;
}

/** `POST /portal/liens` — the case plus the evidence pack assembled around it. */
export interface LienCaseFile {
  case: LienRow;
  assembled: boolean;
  evidence_markdown: string | null;
  missing: string[];
}

export interface ComplianceRow {
  event_type: string;
  order_id: string;
  amount: number | null;
  created_at: string;
  payload: Record<string, unknown>;
}

// ─── Aggregates (`src/portal/schemas/insights.py`) ────────────────────────────

export interface VerdictCounts {
  allow: number;
  hold: number;
  block: number;
  degraded: number;
}

export interface StatsSummary {
  merchant_keys: string[];
  window: string;
  orders: number;
  verdicts: VerdictCounts;
  inr_blocked: number;
  inr_released: number;
  inr_on_hold: number;
  auto_cleared_pct: number;
  median_latency_ms: number;
  p95_latency_ms: number;
  vendor_spend_usd: number;
  spend_per_order_usd: number;
  holds_open: number;
  holds_overdue: number;
  quarantine_inr: number;
  awaiting_sweep_inr: number;
  unmatched_credits: number;
  lien_cases_open: number;
}

export interface TimeseriesPoint {
  bucket: string;
  allow: number;
  hold: number;
  block: number;
  inr_blocked: number;
  decisions: number;
}

export interface RiskBucket {
  low: number;
  high: number;
  count: number;
}

export interface RuleStat {
  name: string;
  triggers: number;
  led_to_block: number;
}

export interface ProviderStat {
  provider: string;
  category: string;
  calls: number;
  ok: number;
  errored: number;
  unavailable: number;
  skipped: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  cost_usd: number;
  status: string;
}

export interface OverviewResponse {
  summary: StatsSummary;
  mix: VerdictCounts;
  mix_by_phase: Record<string, VerdictCounts>;
  risk_histogram: RiskBucket[];
  timeseries: TimeseriesPoint[];
  top_rules: RuleStat[];
  top_buyers: CounterpartyRow[];
  providers: ProviderStat[];
  needs_action: OrderRow[];
  sparklines: Record<string, { values: number[] }>;
}

// ─── Integration (`src/portal/schemas/integration.py`) ────────────────────────

export interface EndpointInfo {
  method: string;
  path: string;
  purpose: string;
}

export interface IntegrationStatus {
  merchant_key: string;
  transport: string;
  connected: boolean;
  has_api_key: boolean;
  hmac_enforced: boolean;
  orders_total: number;
  first_order_at: string | null;
  last_order_at: string | null;
  endpoints: EndpointInfo[];
  kafka_topics: string[];
  signature_help: string;
  sandbox_available: boolean;
}

export interface ApiKeyRow {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  mode: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  active: boolean;
}

export interface CreatedApiKey {
  id: string;
  name: string;
  key_prefix: string;
  hmac_secret: string;
  display_once: boolean;
  note: string;
}

// ─── Guard (`src/p2p/schemas.py`) ─────────────────────────────────────────────

export interface ProviderVerdict {
  provider: string;
  category: string;
  status: string;
  risk: number;
  detail: string;
  matched_list: string;
  raw_ref: string;
  cost_usd: number;
  latency_ms: number;
}

/** What `POST /api/v1/p2p/orders/{pre-screen|release-gate}` answers with. */
export interface GuardDecision {
  order_id: string;
  merchant_id: string;
  phase: string;
  verdict: string;
  action: string;
  risk_score: number;
  confidence: number;
  reasons: string[];
  hard_rules: string[];
  evidence: string[];
  step_up: string[];
  provider_verdicts: ProviderVerdict[];
  behavioural_score: number;
  degraded: boolean;
  evidence_ref: string | null;
  decided_at: string;
}

/** `POST /api/v1/integration/test` — a real decision that is never persisted. */
export interface ConnectionTestResponse {
  decision: GuardDecision;
  persisted: boolean;
  published: boolean;
}

/** The bot-facing payload. Field-for-field `P2POrder` in `src/gateway/schemas.py`. */
export interface GuardOrderPayload {
  order_id: string;
  asset?: string;
  fiat?: string;
  qty: number;
  price_inr: number;
  side?: string;
  created_at?: string;
  merchant_id: string;
  buyer: {
    binance_user: string;
    verified_name?: string;
    trade_count?: number;
    account_age_days?: number;
    completion_rate?: number;
    country?: string;
    chat_snippet?: string;
  };
  payment?: {
    method?: string;
    utr?: string;
    vpa?: string;
    account_no_masked?: string;
    ifsc?: string;
    bank_name?: string;
    payer_name_on_account?: string;
    amount?: number;
    credit_ts?: string;
    confirmed?: boolean;
  };
  wallet?: { chain?: string; deposit_address?: string; withdrawal_address?: string; exchange?: string } | null;
}
