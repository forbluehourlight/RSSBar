#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "  RSSBar · Next-Gen Adaptive RSS Core VPS Deploy"
echo "=================================================="

if ! command -v docker >/dev/null 2>&1; then
  echo "[!] Docker not found. Installing via official get.docker.com..."
  curl -fsSL https://get.docker.com | sh
fi

if [ ! -f .env ]; then
  echo "[*] Creating .env from .env.example with freshly generated secrets..."
  cp .env.example .env
  ADMIN_TOK=$(openssl rand -hex 20 2>/dev/null || head -c 20 /dev/urandom | xxd -p)
  SECRET_KEY=$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | xxd -p)
  WORKER_TOK=$(openssl rand -hex 20 2>/dev/null || head -c 20 /dev/urandom | xxd -p)

  sed -i.bak "s|change-me-to-a-strong-random-token|${ADMIN_TOK}|g" .env
  sed -i.bak "s|change-me-to-a-32-char-random-secret-key|${SECRET_KEY}|g" .env
  sed -i.bak "s|internal-worker-shared-secret|${WORKER_TOK}|g" .env
  rm -f .env.bak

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
    docker compose up -d --build core worker
    ;;
  standard)
    echo "[*] Starting RSSBar in STANDARD mode (2C4G VPS: +Lightpanda L2 + Patchright L3a)..."
    RSSBAR_WORKER_URL=http://worker-browser:8001 docker compose --profile standard up -d --build core lightpanda worker-browser
    ;;
  stealth)
    echo "[*] Starting RSSBar in STEALTH mode (4C8G+ VPS: +Camoufox L3b)..."
    BROWSER_ENGINE=camoufox RSSBAR_WORKER_URL=http://worker-browser:8001 docker compose --profile stealth up -d --build core lightpanda worker-browser
    ;;
  *)
    echo "Usage: $0 [lite|standard|stealth]"
    exit 1
    ;;
esac

echo ""
echo "[✓] RSSBar is up! Check health:"
echo "    curl -s http://127.0.0.1:${RSSBAR_PORT:-8080}/health | head -c 400"
