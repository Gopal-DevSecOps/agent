#!/usr/bin/env bash
# UniShield360 Agent Portal — auto deploy
# Place at /opt/Gopal/deploy-agent.sh (or run from anywhere).
# Usage:  sudo bash /opt/Gopal/deploy-agent.sh
#         BRANCH=main APP_PORT=3096 bash deploy-agent.sh
set -Eeuo pipefail

# ---------------- CONFIG ----------------
BASE_DIR="/opt/Gopal"
APP_DIR="/opt/agent"
REPO_URL="git@github.com:Gopal-DevSecOps/agent.git"   # SSH deploy key
BRANCH="${BRANCH:-main}"
PM2_APP="${PM2_APP:-unishield-agent-portal}"
APP_PORT="${APP_PORT:-3096}"
HEALTH_PATH="${HEALTH_PATH:-/health}"
ENV_SRC="$BASE_DIR/.env.agent"      # MANAGER_HOST/PORT/ENROLL/PROTOCOL/MB_INDEX/LS_HOST
LOG="$BASE_DIR/deploy-agent.log"
# ---------------------------------------

mkdir -p "$BASE_DIR"
log(){ printf '\n[%s] %s\n' "$(date '+%F %T')" "$*" | tee -a "$LOG"; }
die(){ log "ERROR: $*"; exit 1; }
trap 'die "failed at line $LINENO"' ERR

log "=== UniShield360 Agent Portal deploy -> $APP_DIR ==="

# 0) prerequisites
for c in git node npm curl; do
  command -v "$c" >/dev/null 2>&1 || die "$c not installed"
done
command -v pm2     >/dev/null 2>&1 || die "pm2 not installed (npm i -g pm2)"
command -v openssl >/dev/null 2>&1 || log "WARN: openssl missing — HTTPS cert auto-gen skip, HTTP chalega"
node -v; npm -v
git config --global --add safe.directory "$APP_DIR" 2>/dev/null || true

# 1) clone or update (downloads/ + certs/ untracked hain, safe rehte hain)
if [ ! -d "$APP_DIR/.git" ]; then
  if [ -d "$APP_DIR" ] && [ -n "$(ls -A "$APP_DIR" 2>/dev/null)" ]; then
    die "$APP_DIR khaali nahi hai aur git repo bhi nahi hai"
  fi
  log "[1/6] Fresh clone ($BRANCH) via SSH"
  git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
else
  cd "$APP_DIR"
  log "[1/6] Fetch origin/$BRANCH"
  git remote set-url origin "$REPO_URL"
  git fetch --prune origin "$BRANCH"
  log "Local  HEAD: $(git rev-parse --short HEAD)"
  log "Remote HEAD: $(git rev-parse --short origin/$BRANCH)"
  if ! git diff --quiet || ! git diff --cached --quiet; then
    P="$BASE_DIR/agent-local-changes-$(date +%s).patch"
    git diff HEAD > "$P" || true
    log "Local tracked changes backup: $P"
  fi
  log "[2/6] git reset --hard origin/$BRANCH"
  git reset --hard "origin/$BRANCH"   # untracked/ignored (downloads, certs) untouched
fi
cd "$APP_DIR"

# 2) env sync -> unishield360/.env, then regenerate env.config.js
# Accept the canonical source, or fall back to any .env already created.
ENV_CANDIDATE=""
if [ -f "$ENV_SRC" ]; then
  ENV_CANDIDATE="$ENV_SRC"
elif [ -f "$BASE_DIR/.env" ]; then
  ENV_CANDIDATE="$BASE_DIR/.env"
elif [ -f "$APP_DIR/unishield360/.env" ]; then
  ENV_CANDIDATE=""            # already in place, nothing to copy
else
  die "env nahi mila. $ENV_SRC banao ya $APP_DIR/unishield360/.env manually rakho"
fi

if [ -n "$ENV_CANDIDATE" ]; then
  if [ -f unishield360/.env ]; then
    cp -p unishield360/.env "$BASE_DIR/.env.agent.bak-$(date +%Y%m%d-%H%M%S)" || true
  fi
  cp -p "$ENV_CANDIDATE" unishield360/.env
  log "unishield360/.env <- $ENV_CANDIDATE"
else
  log "unishield360/.env already present — sync skip"
fi
log "[3/6] regenerate env.config.js"
node unishield360/generate-env-config.js

# 3) installers presence check (gitignored — manually copy karna hota hai)
log "[4/6] check downloads/"
for f in unishield-agent-4.14.7.exe unishield-agent-4.14.7-8104.exe \
         unishield-metric-agent-7.10.2.exe unishield-agent_4.14.7-1_amd64.deb; do
  [ -f "unishield360/downloads/$f" ] || log "WARN: missing unishield360/downloads/$f (download link 404 dega)"
done

# 4) exe builder prerequisites (NSIS) — the builder now runs IN-PROCESS with
#    the portal, so install NSIS BEFORE restarting the portal.
log "[5/7] Exe builder prerequisites (NSIS)"
if ! command -v makensis >/dev/null 2>&1; then
  log "Installing NSIS ..."
  (apt-get update -y >/dev/null 2>&1 && apt-get install -y nsis >/dev/null 2>&1) \
    || log "WARN: NSIS install failed — exe build will error until 'nsis' is installed"
fi
export DOWNLOADS_DIR="$APP_DIR/unishield360/downloads"

# 5) pm2 — one portal process serves the page, downloads AND builds the exe
log "[6/7] PM2 restart $PM2_APP on :$APP_PORT"
export PORT="$APP_PORT"
if pm2 describe "$PM2_APP" >/dev/null 2>&1; then
  pm2 restart "$PM2_APP" --update-env
else
  pm2 start "$APP_DIR/server.js" --name "$PM2_APP" --update-env
fi
# Drop the legacy standalone builder (port 8097) if it exists — no longer needed.
if pm2 describe unishield-exe-builder >/dev/null 2>&1; then
  pm2 delete unishield-exe-builder >/dev/null 2>&1 || true
  log "Removed legacy standalone exe builder (now in-process)"
fi
pm2 save

# 6) health + verify the in-process exe builder sees NSIS
log "[7/7] Health check on port :$APP_PORT$HEALTH_PATH"
OK=0
HEALTH_JSON=""
for i in $(seq 1 30); do
  HEALTH_JSON="$(curl -kfsS "https://127.0.0.1:${APP_PORT}${HEALTH_PATH}" 2>/dev/null \
    || curl -kfsS "http://127.0.0.1:${APP_PORT}${HEALTH_PATH}" 2>/dev/null || true)"
  if [ -n "$HEALTH_JSON" ]; then OK=1; log "Health OK"; break; fi
  sleep 2
done
[ "$OK" = "1" ] || die "Health check failed — 'pm2 logs $PM2_APP' dekho"

if printf '%s' "$HEALTH_JSON" | grep -q '"makensis":"'; then
  log "Exe builder OK (makensis ready, in-process)"
else
  log "WARN: makensis not detected — exe build will error until 'nsis' is installed"
fi

log "SUCCESS: $(git rev-parse --short HEAD) @ $(git rev-parse --abbrev-ref HEAD)"
log "Page: https://<server-ip>:$APP_PORT/deploy-agent.html"
