#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "  RSSBar · Next-Gen Adaptive RSS Core VPS Deploy"
echo "=================================================="

if ! command -v docker >/dev/null 2>&1; then
  echo "[!] Docker not found. Installing via official get.docker.com..."
  curl -fsSL https://get.docker.com | sh
fi

set_env_var() {
  local key="$1"
  local val="$2"
  if grep -q "^${key}=" .env; then
    sed -i.bak "s|^${key}=.*|${key}=${val}|g" .env && rm -f .env.bak
  else
    echo "${key}=${val}" >> .env
  fi
}

if [ ! -f .env ]; then
  echo "[*] Creating .env from .env.example with freshly generated secrets..."
  cp .env.example .env
  ADMIN_TOK=$(openssl rand -hex 20 2>/dev/null || head -c 20 /dev/urandom | xxd -p)
  SECRET_KEY=$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | xxd -p)
  WORKER_TOK=$(openssl rand -hex 20 2>/dev/null || head -c 20 /dev/urandom | xxd -p)

  set_env_var "RSSBAR_ADMIN_TOKEN" "${ADMIN_TOK}"
  set_env_var "RSSBAR_SECRET_KEY" "${SECRET_KEY}"
  set_env_var "RSSBAR_WORKER_TOKEN" "${WORKER_TOK}"

  echo ""
  echo "[+] Generated RSSBAR_ADMIN_TOKEN: ${ADMIN_TOK}"
  echo "    (Saved in .env — paste into Web UI 'API Token' to manage sources)"
  echo ""
  echo "[!] Tip: Edit .env to set LLM_API_KEY (DeepSeek / Gemini Flash / OpenAI)"
  echo "    and RSSBAR_PUBLIC_URL (e.g. https://rss.yourdomain.com)."
fi

PROFILE="${1:-lite}"
mkdir -p data plugins

case "${PROFILE}" in
  lite)
    echo "[*] Starting RSSBar in LITE mode (optimized for 1C1G–1C2G VPS)..."
    set_env_var "RSSBAR_WORKER_URL" "http://worker:8001"
    docker compose up -d --build core worker
    ;;
  standard)
    echo "[*] Starting RSSBar in STANDARD mode (2C4G VPS: +Lightpanda L2 + Patchright L3a)..."
    set_env_var "RSSBAR_WORKER_URL" "http://worker-browser:8001"
    set_env_var "BROWSER_ENGINE" "patchright"
    docker compose --profile standard up -d --build core lightpanda worker-browser
    ;;
  stealth)
    echo "[*] Starting RSSBar in STEALTH mode (4C8G+ VPS: +Camoufox L3b)..."
    set_env_var "RSSBAR_WORKER_URL" "http://worker-browser:8001"
    set_env_var "BROWSER_ENGINE" "camoufox"
    docker compose --profile stealth up -d --build core lightpanda worker-browser
    ;;
  *)
    echo "Usage: $0 [lite|standard|stealth]"
    exit 1
    ;;
esac

echo ""
echo "[✓] RSSBar is up! Check health:"
echo "    curl -s http://127.0.0.1:${RSSBAR_PORT:-8080}/health | head -c 400"
