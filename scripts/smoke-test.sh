#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:8080}"
TOKEN="${RSSBAR_ADMIN_TOKEN:-}"

AUTH_HEADER=()
if [ -n "${TOKEN}" ]; then
  AUTH_HEADER=(-H "Authorization: Bearer ${TOKEN}")
fi

echo "[1/4] Checking /health ..."
curl -fsS "${BASE_URL}/health"
echo ""

echo "[2/4] Checking /api/v1/stats ..."
curl -fsS "${AUTH_HEADER[@]}" "${BASE_URL}/api/v1/stats"
echo ""

echo "[3/4] Checking /api/v1/presets ..."
curl -fsS "${AUTH_HEADER[@]}" "${BASE_URL}/api/v1/presets" | head -c 300
echo ""

echo "[4/4] Checking /opml.xml ..."
curl -fsS "${BASE_URL}/opml.xml" | head -n 10
echo ""
echo "[✓] Smoke check passed!"
