#!/usr/bin/env bash
#
# Sentinel — one-command localhost demo.
#
#   ./demo.sh              production build on :3001 (recommended for a demo)
#   ./demo.sh --dev        hot-reloading dev server on :3001
#   ./demo.sh --reseed     rebuild the demo ledger first, then serve
#   ./demo.sh --port 4000  serve the web app somewhere else
#
# Why a production build is the default: Next's dev server refuses to serve its
# own JS to a host it does not recognise, which leaves a page rendered but not
# hydrated — the login form then submits as a native GET instead of calling the
# API. `next start` has no such behaviour, no HMR socket to fail, and starts
# instantly, which is what you want five minutes before presenting.
#
# Ctrl-C stops both processes.

set -euo pipefail
cd "$(dirname "$0")"

API_PORT=8000
WEB_PORT=3001
MODE=prod
RESEED=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dev) MODE=dev; shift ;;
    --reseed) RESEED=1; shift ;;
    --port) WEB_PORT="$2"; shift 2 ;;
    --api-port) API_PORT="$2"; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

PY=".venv/bin/python"
CACHE=".tools-cache"
mkdir -p "$CACHE"

# ── Preflight ────────────────────────────────────────────────────────────────
[[ -x "$PY" ]] || { echo "✗ $PY not found. Create the venv: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt" >&2; exit 1; }
[[ -f .env ]] || { echo "✗ No .env. Copy .env.example and fill the SUPABASE_* keys." >&2; exit 1; }
command -v node >/dev/null || { echo "✗ node not on PATH." >&2; exit 1; }

SUPABASE_URL="$($PY -c "from dotenv import dotenv_values; print(dotenv_values('.env').get('SUPABASE_URL',''))")"
if [[ -z "$SUPABASE_URL" ]]; then
  echo "✗ SUPABASE_URL is empty in .env — every login would answer 503." >&2
  exit 1
fi

echo "→ Checking Supabase is reachable at ${SUPABASE_URL}"
if ! curl -s -o /dev/null --max-time 15 "${SUPABASE_URL}/auth/v1/.well-known/jwks.json"; then
  cat >&2 <<EOF
✗ Cannot reach ${SUPABASE_URL}.
  A free Supabase project is paused after a week of inactivity and deleted if
  left paused. Restore or recreate it at https://supabase.com/dashboard, then
  update SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY and
  DATABASE_URL in .env.
EOF
  exit 1
fi

# ── API ──────────────────────────────────────────────────────────────────────
if [[ "$RESEED" == "1" ]]; then
  echo "→ Re-seeding the demo desk (this runs the real guard pipeline, ~1 min)"
  "$PY" -m src.scripts.seed_portal --merchant default --orders 26 --reset --simulate-vendor-telemetry
fi

echo "→ Starting the portal API on :${API_PORT}"
"$PY" -m src.scripts.dev_server --port "$API_PORT" >"$CACHE/demo_api.log" 2>&1 &
API_PID=$!

cleanup() {
  echo
  echo "→ Stopping demo processes"
  kill "$API_PID" 2>/dev/null || true
  [[ -n "${WEB_PID:-}" ]] && kill "$WEB_PID" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

for _ in $(seq 1 40); do
  if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:${API_PORT}/health"; then break; fi
  sleep 1
done
if ! curl -s -o /dev/null --max-time 3 "http://127.0.0.1:${API_PORT}/health"; then
  echo "✗ API did not come up. Last lines of $CACHE/demo_api.log:" >&2
  tail -20 "$CACHE/demo_api.log" >&2
  exit 1
fi
echo "✓ API healthy"

# ── Web ──────────────────────────────────────────────────────────────────────
cd web
[[ -d node_modules ]] || npm install

# The demo must know which origin it is served from, or CORS will reject it.
ORIGIN="http://localhost:${WEB_PORT}"
echo "→ Expecting the browser at ${ORIGIN} (must be in CORS_ORIGINS in .env)"

if [[ "$MODE" == "dev" ]]; then
  echo "→ next dev on :${WEB_PORT}"
  npx next dev -p "$WEB_PORT" >"../$CACHE/demo_web.log" 2>&1 &
else
  echo "→ Building (once)…"
  npm run build >"../$CACHE/demo_build.log" 2>&1 || { tail -30 "../$CACHE/demo_build.log" >&2; exit 1; }
  echo "→ next start on :${WEB_PORT}"
  npx next start -p "$WEB_PORT" >"../$CACHE/demo_web.log" 2>&1 &
fi
WEB_PID=$!
cd ..

for _ in $(seq 1 40); do
  if curl -s -o /dev/null --max-time 2 "${ORIGIN}/login"; then break; fi
  sleep 1
done

cat <<EOF

────────────────────────────────────────────────────────────────────────
  Sentinel demo is up.

  Landing      ${ORIGIN}
  Sign in      ${ORIGIN}/login
  Desk         ${ORIGIN}/dashboard
  API + docs   http://127.0.0.1:${API_PORT}/docs

  Demo login   demo@sentinel.dev  /  demo-passw0rd-123
  merchant_id  default

  Suggested run order:
    1. ${ORIGIN}                    — the story
    2. Log in                       — Supabase holds the password, not us
    3. Overview                     — live aggregates, one snapshot
    4. Screen an order → Run        — a real verdict in ~1s, then "See it in Orders"
    5. Orders → open a row          — the evidence pack, and its deep link
    6. Holds                        — the step-up queue, and an audited override
    7. Freeze cases                 — the lien notice and the assembled case file
    8. Settings                     — the exact curl call a bot would send

  Logs: $CACHE/demo_api.log · $CACHE/demo_web.log
  Ctrl-C to stop both.
────────────────────────────────────────────────────────────────────────
EOF

wait "$WEB_PID"
