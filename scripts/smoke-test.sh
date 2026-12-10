#!/usr/bin/env bash
set -euo pipefail

DEFAULT_BASE="http://127.0.0.1:8080"
if [ -f .env ]; then
  ENV_PUB=$(grep -E '^RSSBAR_PUBLIC_URL=' .env | tail -n 1 | cut -d'=' -f2- || true)
  if [ -n "${ENV_PUB}" ]; then
    DEFAULT_BASE="${ENV_PUB}"
  fi
fi

BASE_URL="${1:-${DEFAULT_BASE}}"
TOKEN="${RSSBAR_ADMIN_TOKEN:-}"
if [ -z "${TOKEN}" ] && [ -f .env ]; then
  TOKEN=$(grep -E '^RSSBAR_ADMIN_TOKEN=' .env | tail -n 1 | cut -d'=' -f2- || true)
fi

AUTH_HEADER=()
if [ -n "${TOKEN}" ]; then
  AUTH_HEADER=(-H "Authorization: Bearer ${TOKEN}")
fi

echo "[1/4] Checking ${BASE_URL}/health ..."
curl -fsS "${BASE_URL}/health"
echo ""

echo "[2/4] Checking ${BASE_URL}/api/v1/stats ..."
curl -fsS "${AUTH_HEADER[@]}" "${BASE_URL}/api/v1/stats"
echo ""

echo "[3/4] Checking ${BASE_URL}/api/v1/presets ..."
curl -fsS "${AUTH_HEADER[@]}" "${BASE_URL}/api/v1/presets" | head -c 300
echo ""

echo "[4/4] Checking ${BASE_URL}/opml.xml ..."
curl -fsS "${BASE_URL}/opml.xml" | head -n 10
echo ""
echo "[✓] Smoke check passed!"
