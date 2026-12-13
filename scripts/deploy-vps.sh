#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo "  RSSBar · Adaptive RSS Core VPS Deploy (HTTPS-Only Panel)"
echo "============================================================"

PROFILE="lite"
CLI_DOMAIN=""

usage() {
  cat <<EOF
Usage: $0 [--domain <your-domain>] [lite|standard|stealth]

Options:
  --domain <fqdn>   Required on VPS: your domain pointing to this server (e.g. rss.yourdomain.com)
                    Can also be supplied via RSSBAR_DOMAIN env var or entered interactively.
  lite              1C1G–1C2G VPS (default: Go Core + Python L1 Worker + Caddy Auto-HTTPS)
  standard          2C4G VPS (+Lightpanda L2 + Patchright L3a + Caddy Auto-HTTPS)
  stealth           4C8G+ VPS (+Camoufox L3b + Caddy Auto-HTTPS)
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --domain|-d)
      if [ $# -lt 2 ]; then
        echo "[!] Error: --domain requires a domain argument." >&2
        exit 1
      fi
      CLI_DOMAIN="$2"
      shift 2
      ;;
    --domain=*)
      CLI_DOMAIN="${1#*=}"
      shift
      ;;
    lite|standard|stealth)
      PROFILE="$1"
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "[!] Unknown argument: $1" >&2
      usage
      exit 1
      ;;
  esac
done

normalize_domain() {
  local raw="$1"
  raw=$(printf '%s' "$raw" | tr '[:upper:]' '[:lower:]' | sed -E 's/^[[:space:]]+|[[:space:]]+$//g')
  raw="${raw#https://}"
  raw="${raw#http://}"
  raw="${raw%%/*}"
  raw="${raw%%:*}"
  raw=$(printf '%s' "$raw" | sed -E 's/^\.+|\.+$//g')
  printf '%s' "$raw"
}

is_valid_domain() {
  local d="$1"
  if [ -z "$d" ] || [ "${#d}" -gt 253 ]; then
    return 1
  fi
  # Reject localhost, local domains, placeholder domains, and raw IPv4/IPv6 addresses
  case "$d" in
    localhost|*.localhost|*.local|example.com|*.example.com|rss.yourdomain.com|yourdomain.com|*.yourdomain.com)
      return 1
      ;;
  esac
  if printf '%s' "$d" | grep -Eq '^[0-9]+(\.[0-9]+){3}$' || printf '%s' "$d" | grep -q ':'; then
    return 1
  fi
  # Require valid FQDN with at least one dot and valid TLD (alpha or punycode)
  if ! printf '%s' "$d" | grep -Eq '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'; then
    return 1
  fi
  local tld="${d##*.}"
  if ! printf '%s' "$tld" | grep -Eq '^([a-z]{2,63}|xn--[a-z0-9-]{2,59})$'; then
    return 1
  fi
  return 0
}

get_env_var() {
  local key="$1"
  if [ -f .env ]; then
    grep -E "^${key}=" .env | tail -n 1 | cut -d'=' -f2- | sed -E 's/^[[:space:]]+|[[:space:]]+$//g' || true
  fi
}

set_env_var() {
  local key="$1"
  local val="$2"
  if grep -qE "^${key}=" .env; then
    K="$key" V="$val" awk 'BEGIN{OFS="="} $0 ~ "^"ENVIRON["K"]"=" {print ENVIRON["K"], ENVIRON["V"]; next} {print}' .env > .env.tmp
    chmod 600 .env.tmp
    mv .env.tmp .env
  else
    printf '%s=%s\n' "$key" "$val" >> .env
    chmod 600 .env
  fi
}

gen_hex() {
  local bytes="$1"
  openssl rand -hex "$bytes" 2>/dev/null || od -An -N "$bytes" -tx1 /dev/urandom | tr -d ' \n'
}

if [ ! -f .env ]; then
  echo "[*] Creating .env from .env.example..."
  cp .env.example .env
fi

# --- 1. Mandatory Domain Enforcement (Required for Automatic HTTPS Reverse Proxy) ---
EXISTING_DOMAIN=$(normalize_domain "$(get_env_var RSSBAR_DOMAIN)")
TARGET_DOMAIN=""

if [ -n "$CLI_DOMAIN" ]; then
  TARGET_DOMAIN=$(normalize_domain "$CLI_DOMAIN")
  if ! is_valid_domain "$TARGET_DOMAIN"; then
    echo "[!] Invalid domain '${CLI_DOMAIN}'. A real FQDN (e.g. rss.yourdomain.com, not IP/localhost) is required for HTTPS." >&2
    exit 1
  fi
elif [ -n "${RSSBAR_DOMAIN:-}" ]; then
  TARGET_DOMAIN=$(normalize_domain "${RSSBAR_DOMAIN}")
  if ! is_valid_domain "$TARGET_DOMAIN"; then
    echo "[!] Invalid RSSBAR_DOMAIN '${RSSBAR_DOMAIN}'. A real FQDN (not IP/localhost) is required for HTTPS." >&2
    exit 1
  fi
elif is_valid_domain "$EXISTING_DOMAIN"; then
  if [ -t 0 ]; then
    printf "检测到已绑定域名 [%s]，直接回车保持不变，或输入新域名: " "$EXISTING_DOMAIN"
    read -r INPUT_DOMAIN || true
    INPUT_DOMAIN=$(normalize_domain "${INPUT_DOMAIN:-}")
    if [ -z "$INPUT_DOMAIN" ]; then
      TARGET_DOMAIN="$EXISTING_DOMAIN"
    elif is_valid_domain "$INPUT_DOMAIN"; then
      TARGET_DOMAIN="$INPUT_DOMAIN"
    else
      echo "[!] 输入的域名无效，请使用有效公网域名（不可为 IP 或 localhost）。" >&2
      exit 1
    fi
  else
    TARGET_DOMAIN="$EXISTING_DOMAIN"
  fi
else
  if [ ! -t 0 ]; then
    echo "[!] VPS 部署强制要求配置专属域名（用于自动反向代理与 HTTPS 加密面板）。" >&2
    echo "    请以交互模式运行，或通过参数传入：./scripts/deploy-vps.sh --domain rss.yourdomain.com ${PROFILE}" >&2
    exit 1
  fi
  echo ""
  echo "[*] 安全要求：为确保管理面板全程 HTTPS 加密且不裸奔暴露 IP/端口，必须绑定您自己的域名。"
  echo "    请提前将域名的 DNS A/AAAA 记录指向本台 VPS，并放行 80 / 443 端口。"
  while true; do
    printf "请输入您的域名（必填，例如 rss.yourdomain.com）: "
    read -r INPUT_DOMAIN || true
    CANDIDATE=$(normalize_domain "${INPUT_DOMAIN:-}")
    if is_valid_domain "$CANDIDATE"; then
      TARGET_DOMAIN="$CANDIDATE"
      break
    fi
    echo "[!] 域名格式无效（禁止留空、IP 地址或 localhost），请重新输入。"
  done
fi

echo "[+] 已确认绑定域名: ${TARGET_DOMAIN}"

# Best-effort DNS pre-flight check (advisory only, never blocks behind Cloudflare / propagating DNS)
VPS_IP=$(curl -fsS --max-time 3 https://api.ipify.org 2>/dev/null || true)
RESOLVED_IPS=""
if command -v getent >/dev/null 2>&1; then
  RESOLVED_IPS=$(getent ahosts "$TARGET_DOMAIN" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ' || true)
elif command -v dig >/dev/null 2>&1; then
  RESOLVED_IPS=$(dig +short "$TARGET_DOMAIN" A "$TARGET_DOMAIN" AAAA 2>/dev/null | tr '\n' ' ' || true)
fi
if [ -n "$VPS_IP" ] && [ -n "$RESOLVED_IPS" ]; then
  if printf '%s' "$RESOLVED_IPS" | grep -Fq "$VPS_IP"; then
    echo "[✓] DNS 校验通过：${TARGET_DOMAIN} 已解析到本机公网 IP (${VPS_IP})"
  else
    echo "[!] 提示：${TARGET_DOMAIN} 当前解析为 [${RESOLVED_IPS% }]，与本机 IP (${VPS_IP}) 不同。"
    echo "    如使用了 CDN/代理或刚修改 DNS，请确保 Let's Encrypt 可访问本机 80/443 端口以签发 HTTPS 证书。"
  fi
elif [ -z "$RESOLVED_IPS" ]; then
  echo "[!] 提示：暂未检测到 ${TARGET_DOMAIN} 的 DNS 解析记录，请确保已添加 A/AAAA 记录指向本 VPS 并放行 80/443 端口。"
fi

# --- 2. Auto-generate all required secrets & enforce strict HTTPS-only settings ---
CUR_ADMIN=$(get_env_var RSSBAR_ADMIN_TOKEN)
CUR_SECRET=$(get_env_var RSSBAR_SECRET_KEY)
CUR_WORKER=$(get_env_var RSSBAR_WORKER_TOKEN)
CUR_PROXY=$(get_env_var RSSBAR_PROXY_SECRET)
CUR_SMTP_DOM=$(get_env_var RSSBAR_SMTP_DOMAIN)

NEW_ADMIN=""
if [ -z "$CUR_ADMIN" ] || [ "$CUR_ADMIN" = "change-me-to-a-strong-random-token" ]; then
  NEW_ADMIN=$(gen_hex 20)
  set_env_var "RSSBAR_ADMIN_TOKEN" "$NEW_ADMIN"
fi
if [ -z "$CUR_SECRET" ] || [ "$CUR_SECRET" = "change-me-to-a-32-char-random-secret-key" ]; then
  set_env_var "RSSBAR_SECRET_KEY" "$(gen_hex 32)"
fi
if [ -z "$CUR_WORKER" ] || [ "$CUR_WORKER" = "internal-worker-shared-secret" ]; then
  set_env_var "RSSBAR_WORKER_TOKEN" "$(gen_hex 20)"
fi
if [ -z "$CUR_PROXY" ]; then
  set_env_var "RSSBAR_PROXY_SECRET" "$(gen_hex 24)"
fi

set_env_var "RSSBAR_DOMAIN" "$TARGET_DOMAIN"
set_env_var "RSSBAR_PUBLIC_URL" "https://${TARGET_DOMAIN}"
set_env_var "RSSBAR_PANEL_HTTPS_ONLY" "true"
set_env_var "RSSBAR_TRUST_PROXY" "true"
if [ -z "$CUR_SMTP_DOM" ] || [ "$CUR_SMTP_DOM" = "in.rss.example.com" ] || [ "$CUR_SMTP_DOM" = "in.rss.local" ] || { [ -n "$EXISTING_DOMAIN" ] && [ "$CUR_SMTP_DOM" = "in.${EXISTING_DOMAIN}" ]; }; then
  set_env_var "RSSBAR_SMTP_DOMAIN" "in.${TARGET_DOMAIN}"
fi
chmod 600 .env

# --- 3. Install Docker if needed & launch stack WITH automatic Caddy HTTPS reverse proxy ---
if ! command -v docker >/dev/null 2>&1; then
  echo "[!] Docker not found. Installing via official get.docker.com..."
  curl -fsSL https://get.docker.com | sh
fi

mkdir -p data plugins

case "${PROFILE}" in
  lite)
    echo "[*] Starting RSSBar in LITE mode (1C1G–1C2G VPS + Caddy Automatic HTTPS)..."
    set_env_var "RSSBAR_PROFILE" "lite"
    set_env_var "RSSBAR_WORKER_URL" "http://worker:8001"
    docker compose up -d --build core worker caddy
    ;;
  standard)
    echo "[*] Starting RSSBar in STANDARD mode (2C4G VPS: +Lightpanda L2 + Patchright L3a + Caddy Automatic HTTPS)..."
    set_env_var "RSSBAR_PROFILE" "standard"
    set_env_var "RSSBAR_WORKER_URL" "http://worker-browser:8001"
    set_env_var "BROWSER_ENGINE" "patchright"
    docker compose --profile standard up -d --build core lightpanda worker-browser caddy
    ;;
  stealth)
    echo "[*] Starting RSSBar in STEALTH mode (4C8G+ VPS: +Camoufox L3b + Caddy Automatic HTTPS)..."
    set_env_var "RSSBAR_PROFILE" "stealth"
    set_env_var "RSSBAR_WORKER_URL" "http://worker-browser:8001"
    set_env_var "BROWSER_ENGINE" "camoufox"
    docker compose --profile stealth up -d --build core lightpanda worker-browser caddy
    ;;
esac

# --- 4. Auto-install global `rssbar` management CLI (rssbar update / status / logs / doctor) ---
if [ -f "./scripts/rssbar-cli.sh" ]; then
  chmod +x "./scripts/rssbar-cli.sh" 2>/dev/null || true
  ./scripts/rssbar-cli.sh install --quiet || true
fi

FINAL_ADMIN=$(get_env_var RSSBAR_ADMIN_TOKEN)
echo ""
echo "============================================================"
echo "[✓] RSSBar 已启动并完成自动 HTTPS 反向代理！"
echo "    管理面板（仅限 HTTPS）: https://${TARGET_DOMAIN}"
if [ -n "$NEW_ADMIN" ]; then
  echo "    管理员 API Token（已写入 .env）: ${NEW_ADMIN}"
else
  echo "    管理员 API Token: （沿用 .env 中的 RSSBAR_ADMIN_TOKEN，前 6 位: ${FINAL_ADMIN:0:6}…）"
fi
echo ""
echo "    安全加固状态："
echo "      • 8080 端口仅限容器内网通信，未暴露至公网 IP"
echo "      • Caddy 自动签发/续期 Let's Encrypt TLS 证书并强制 HSTS"
echo "      • 面板与管理 API 强制校验 HTTPS + 代理共享密钥，直接拒绝明文 HTTP"
echo ""
echo "    零 LLM 提示："
echo "      • 云端 LLM API 为可选项（非必填），当前默认零 LLM 确定性模式已可直接使用。"
echo "      • 如需 AI 增强合成/深度自愈，可按需在 .env 填写 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL 后重启。"
echo ""
echo "    日常快捷命令（全局可用）："
echo "      • rssbar update   一键拉取最新代码、自动按当前档位重建重启并健康校验"
echo "      • rssbar status   查看运行状态与实时健康诊断"
echo "      • rssbar logs     实时查看服务日志（支持 rssbar logs core / worker）"
echo "      • rssbar doctor   一键全面安全与连通性体检"
echo "      • rssbar backup   安全打包备份数据库与加密凭据"
echo "      • rssbar help     查看全部管理命令（domain / token / profile / restart）"
echo ""
echo "    健康检查："
echo "      curl -fsS https://${TARGET_DOMAIN}/health"
echo "============================================================"
