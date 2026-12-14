#!/usr/bin/env bash
# ============================================================================
# RSSBar Global Management CLI (`rssbar`)
# Install globally: ./scripts/rssbar-cli.sh install
# Everyday usage:   rssbar update | status | logs | restart | doctor | backup
# ============================================================================
set -euo pipefail

# --- Styling (auto-disabled when stdout is not a TTY) ---
if [ -t 1 ]; then
  C_BOLD=$'\033[1m'
  C_DIM=$'\033[2m'
  C_BLUE=$'\033[38;5;39m'
  C_CYAN=$'\033[38;5;45m'
  C_GREEN=$'\033[38;5;42m'
  C_YELLOW=$'\033[38;5;214m'
  C_RED=$'\033[38;5;203m'
  C_RESET=$'\033[0m'
else
  C_BOLD="" C_DIM="" C_BLUE="" C_CYAN="" C_GREEN="" C_YELLOW="" C_RED="" C_RESET=""
fi

info()  { printf '%s[*]%s %s\n' "$C_BLUE" "$C_RESET" "$*"; }
ok()    { printf '%s[✓]%s %s\n' "$C_GREEN" "$C_RESET" "$*"; }
warn()  { printf '%s[!]%s %s\n' "$C_YELLOW" "$C_RESET" "$*"; }
err()   { printf '%s[✗]%s %s\n' "$C_RED" "$C_RESET" "$*" >&2; }

# --- Portable symlink resolution (works on Linux & macOS without GNU readlink) ---
resolve_script_path() {
  local src="$1"
  while [ -L "$src" ]; do
    local dir
    dir=$(cd -P "$(dirname "$src")" >/dev/null 2>&1 && pwd)
    src=$(readlink "$src")
    case "$src" in
      /*) ;;
      *) src="${dir}/${src}" ;;
    esac
  done
  local dir
  dir=$(cd -P "$(dirname "$src")" >/dev/null 2>&1 && pwd)
  printf '%s/%s' "$dir" "$(basename "$src")"
}

SCRIPT_REAL=$(resolve_script_path "$0")
SCRIPT_DIR=$(dirname "$SCRIPT_REAL")

resolve_install_dir() {
  local cand
  # 1. Parent of scripts/ where this CLI lives (symlinked from /usr/local/bin/rssbar)
  cand=$(cd -P "${SCRIPT_DIR}/.." >/dev/null 2>&1 && pwd)
  if [ -f "${cand}/docker-compose.yml" ]; then
    printf '%s' "$cand"
    return 0
  fi
  # 2. Explicit RSSBAR_HOME environment variable
  if [ -n "${RSSBAR_HOME:-}" ] && [ -f "${RSSBAR_HOME}/docker-compose.yml" ]; then
    printf '%s' "$RSSBAR_HOME"
    return 0
  fi
  # 3. Recorded install path file
  for cfg in /etc/rssbar/home "${HOME:-/root}/.config/rssbar/home"; do
    if [ -f "$cfg" ]; then
      cand=$(head -n 1 "$cfg" | tr -d '\r\n')
      if [ -n "$cand" ] && [ -f "${cand}/docker-compose.yml" ]; then
        printf '%s' "$cand"
        return 0
      fi
    fi
  done
  # 4. Current directory fallback
  if [ -f "./docker-compose.yml" ]; then
    pwd
    return 0
  fi
  return 1
}

RSSBAR_DIR=$(resolve_install_dir || true)
if [ -z "$RSSBAR_DIR" ]; then
  err "无法定位 RSSBar 安装目录。请设置 RSSBAR_HOME=/path/to/RSSBar 或在仓库目录执行 ./scripts/rssbar-cli.sh install"
  exit 1
fi

# --- Docker Compose Wrapper ---
dcompose() {
  if docker compose version >/dev/null 2>&1; then
    docker compose "$@"
  elif command -v docker-compose >/dev/null 2>&1; then
    docker-compose "$@"
  else
    err "未检测到 docker compose，请先安装 Docker Compose 插件。"
    exit 1
  fi
}

# --- Safe .env Helpers (atomic 0600 writes) ---
get_env_var() {
  local key="$1"
  local env_file="${RSSBAR_DIR}/.env"
  if [ -f "$env_file" ]; then
    grep -E "^${key}=" "$env_file" | tail -n 1 | cut -d'=' -f2- | sed -E 's/^[[:space:]]+|[[:space:]]+$//g' || true
  fi
}

set_env_var() {
  local key="$1"
  local val="$2"
  local env_file="${RSSBAR_DIR}/.env"
  if [ ! -f "$env_file" ]; then
    cp "${RSSBAR_DIR}/.env.example" "$env_file"
    chmod 600 "$env_file"
  fi
  if grep -qE "^${key}=" "$env_file"; then
    K="$key" V="$val" awk 'BEGIN{OFS="="} $0 ~ "^"ENVIRON["K"]"=" {print ENVIRON["K"], ENVIRON["V"]; next} {print}' "$env_file" > "${env_file}.tmp"
    chmod 600 "${env_file}.tmp"
    mv "${env_file}.tmp" "$env_file"
  else
    printf '%s=%s\n' "$key" "$val" >> "$env_file"
    chmod 600 "$env_file"
  fi
}

gen_hex() {
  local bytes="$1"
  openssl rand -hex "$bytes" 2>/dev/null || od -An -N "$bytes" -tx1 /dev/urandom | tr -d ' \n'
}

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
  case "$d" in
    localhost|*.localhost|*.local|example.com|*.example.com|rss.yourdomain.com|yourdomain.com|*.yourdomain.com)
      return 1
      ;;
  esac
  if printf '%s' "$d" | grep -Eq '^[0-9]+(\.[0-9]+){3}$' || printf '%s' "$d" | grep -q ':'; then
    return 1
  fi
  if ! printf '%s' "$d" | grep -Eq '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'; then
    return 1
  fi
  local tld="${d##*.}"
  if ! printf '%s' "$tld" | grep -Eq '^([a-z]{2,63}|xn--[a-z0-9-]{2,59})$'; then
    return 1
  fi
  return 0
}

detect_profile() {
  local explicit="${1:-}"
  case "$explicit" in
    lite|standard|stealth) printf '%s' "$explicit"; return 0 ;;
  esac
  local p
  p=$(get_env_var RSSBAR_PROFILE)
  case "$p" in
    lite|standard|stealth) printf '%s' "$p"; return 0 ;;
  esac
  local wurl eng
  wurl=$(get_env_var RSSBAR_WORKER_URL)
  eng=$(get_env_var BROWSER_ENGINE)
  case "$wurl" in
    *worker-browser*)
      if [ "$eng" = "camoufox" ]; then
        printf 'stealth'
      else
        printf 'standard'
      fi
      return 0
      ;;
  esac
  printf 'lite'
}

has_running_tailscale() {
  local names
  names=$(docker ps --format '{{.Names}}' 2>/dev/null || true)
  printf '%s\n' "$names" | grep -qx 'rssbar-tailscale'
}

compose_up_profile() {
  local prof="$1"
  local build_flag="$2"   # "" | "--build" | "--build-nocache"
  local include_ts="$3"   # "true" | "false"

  cd "$RSSBAR_DIR"
  case "$prof" in
    lite)
      set_env_var "RSSBAR_PROFILE" "lite"
      set_env_var "RSSBAR_WORKER_URL" "http://worker:8001"
      if [ "$build_flag" = "--build-nocache" ]; then
        dcompose build --no-cache core worker
        dcompose up -d core worker caddy
      elif [ "$build_flag" = "--build" ]; then
        dcompose up -d --build core worker caddy
      else
        dcompose up -d core worker caddy
      fi
      ;;
    standard)
      set_env_var "RSSBAR_PROFILE" "standard"
      set_env_var "RSSBAR_WORKER_URL" "http://worker-browser:8001"
      set_env_var "BROWSER_ENGINE" "patchright"
      if [ "$build_flag" = "--build-nocache" ]; then
        dcompose --profile standard build --no-cache core worker-browser
        dcompose --profile standard up -d core lightpanda worker-browser caddy
      elif [ "$build_flag" = "--build" ]; then
        dcompose --profile standard up -d --build core lightpanda worker-browser caddy
      else
        dcompose --profile standard up -d core lightpanda worker-browser caddy
      fi
      ;;
    stealth)
      set_env_var "RSSBAR_PROFILE" "stealth"
      set_env_var "RSSBAR_WORKER_URL" "http://worker-browser:8001"
      set_env_var "BROWSER_ENGINE" "camoufox"
      if [ "$build_flag" = "--build-nocache" ]; then
        dcompose --profile stealth build --no-cache core worker-browser
        dcompose --profile stealth up -d core lightpanda worker-browser caddy
      elif [ "$build_flag" = "--build" ]; then
        dcompose --profile stealth up -d --build core lightpanda worker-browser caddy
      else
        dcompose --profile stealth up -d core lightpanda worker-browser caddy
      fi
      ;;
    *)
      err "不支持的档位: ${prof}（可选: lite | standard | stealth）"
      exit 1
      ;;
  esac

  if [ "$include_ts" = "true" ]; then
    info "同步保持 Tailscale 住宅出口容器运行..."
    dcompose --profile tailscale up -d tailscale
  fi
}

# --- Subcommands ---

cmd_help() {
  cat <<EOF
${C_BOLD}${C_CYAN}RSSBar 快捷管理工具 (rssbar)${C_RESET}
${C_DIM}安装目录: ${RSSBAR_DIR}${C_RESET}

${C_BOLD}常用命令：${C_RESET}
  ${C_GREEN}rssbar update${C_RESET} [lite|standard|stealth] [--no-cache] [--keep-images]
                    一键同步最新代码、自动按当前档位重建并重启、清理旧镜像与健康检查
  ${C_GREEN}rssbar status${C_RESET}     查看容器运行状态、HTTPS 面板地址、内存占用与实时健康状态
  ${C_GREEN}rssbar logs${C_RESET} [服务] [-n 行数]
                    实时查看日志（服务可选: core / worker / worker-browser / caddy / tailscale）
  ${C_GREEN}rssbar restart${C_RESET} [服务]
                    重启全部服务或指定单个服务
  ${C_GREEN}rssbar start${C_RESET} [档位] / ${C_GREEN}rssbar stop${C_RESET}
                    启动或停止 RSSBar 全部容器

${C_BOLD}运维与安全：${C_RESET}
  ${C_GREEN}rssbar doctor${C_RESET}     一键全面体检（.env 权限、DNS 解析、HTTPS 强制校验、容器健康、磁盘空间）
  ${C_GREEN}rssbar backup${C_RESET} [目录]
                    在线安全备份数据库、加密凭据、.env 与自定义 Recipe（自动 0600 权限）
  ${C_GREEN}rssbar domain${C_RESET} [新域名]
                    查看当前绑定域名，或无缝迁移至新域名并自动重签 HTTPS 证书
  ${C_GREEN}rssbar token${C_RESET} [--reset]
                    查看管理员 API Token，或传入 --reset 立即轮换新密钥
  ${C_GREEN}rssbar profile${C_RESET} <lite|standard|stealth>
                    平滑切换 VPS 运行档位（1C1G lite / 2C4G standard / 4C8G stealth）
  ${C_GREEN}rssbar version${C_RESET}    查看当前 Git 版本、分支与运行档位
  ${C_GREEN}rssbar install${C_RESET}    将 rssbar 注册为系统全局命令（/usr/local/bin/rssbar）
  ${C_GREEN}rssbar uninstall${C_RESET}  移除全局快捷命令（不删除任何数据或容器）
EOF
}

cmd_install() {
  local quiet="false"
  if [ "${1:-}" = "--quiet" ]; then
    quiet="true"
  fi
  local target_bin="${RSSBAR_INSTALL_BIN:-/usr/local/bin/rssbar}"
  local target_dir
  target_dir=$(dirname "$target_bin")
  local script_target="${RSSBAR_DIR}/scripts/rssbar-cli.sh"
  chmod +x "$script_target" 2>/dev/null || true

  local installed_path=""
  if [ -w "$target_dir" ] || [ "$(id -u)" -eq 0 ]; then
    mkdir -p "$target_dir"
    ln -sf "$script_target" "$target_bin"
    installed_path="$target_bin"
  elif command -v sudo >/dev/null 2>&1 && sudo -n true 2>/dev/null; then
    sudo mkdir -p "$target_dir"
    sudo ln -sf "$script_target" "$target_bin"
    installed_path="$target_bin"
  elif command -v sudo >/dev/null 2>&1 && [ "$quiet" != "true" ] && [ -t 0 ]; then
    info "需要管理员权限写入 ${target_bin}..."
    sudo mkdir -p "$target_dir"
    sudo ln -sf "$script_target" "$target_bin"
    installed_path="$target_bin"
  else
    local fallback_dir="${HOME:-/root}/.local/bin"
    mkdir -p "$fallback_dir"
    ln -sf "$script_target" "${fallback_dir}/rssbar"
    installed_path="${fallback_dir}/rssbar"
    if [ "$quiet" != "true" ]; then
      case ":${PATH}:" in
        *":${fallback_dir}:"*) ;;
        *) warn "请将 ${fallback_dir} 加入 PATH（例如执行: export PATH=\"${fallback_dir}:\$PATH\"）" ;;
      esac
    fi
  fi

  mkdir -p "${HOME:-/root}/.config/rssbar" 2>/dev/null || true
  printf '%s\n' "$RSSBAR_DIR" > "${HOME:-/root}/.config/rssbar/home" 2>/dev/null || true

  if [ "$quiet" != "true" ]; then
    ok "全局快捷命令已安装: ${installed_path} -> ${script_target}"
    printf '   现在可在 VPS 任意目录直接运行: %srssbar update%s / %srssbar status%s / %srssbar doctor%s\n' \
      "$C_GREEN" "$C_RESET" "$C_GREEN" "$C_RESET" "$C_GREEN" "$C_RESET"
  fi
}

cmd_uninstall() {
  local target_bin="${RSSBAR_INSTALL_BIN:-/usr/local/bin/rssbar}"
  local removed=0
  for p in "$target_bin" "${HOME:-/root}/.local/bin/rssbar"; do
    if [ -L "$p" ] || [ -f "$p" ]; then
      if [ -w "$(dirname "$p")" ] || [ "$(id -u)" -eq 0 ]; then
        rm -f "$p" && removed=1
      elif command -v sudo >/dev/null 2>&1; then
        sudo rm -f "$p" && removed=1
      fi
    fi
  done
  if [ "$removed" -eq 1 ]; then
    ok "已移除全局 rssbar 快捷命令（项目目录与订阅数据未受影响）。"
  else
    warn "未找到已安装的全局 rssbar 命令。"
  fi
}

cmd_version() {
  cd "$RSSBAR_DIR"
  local sha branch date_str prof domain
  sha=$(git rev-parse --short HEAD 2>/dev/null || printf 'unknown')
  branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || printf 'unknown')
  date_str=$(git show -s --format='%ci' HEAD 2>/dev/null || printf '')
  prof=$(detect_profile)
  domain=$(get_env_var RSSBAR_DOMAIN)
  printf '%sRSSBar%s  commit=%s (%s)  %s\n' "$C_BOLD" "$C_RESET" "$sha" "$branch" "$date_str"
  printf '档位: %s  |  域名: %s  |  目录: %s\n' "$prof" "${domain:-未配置}" "$RSSBAR_DIR"
}

cmd_update() {
  local override_prof=""
  local build_flag="--build"
  local keep_images="false"

  while [ $# -gt 0 ]; do
    case "$1" in
      lite|standard|stealth) override_prof="$1"; shift ;;
      --no-cache) build_flag="--build-nocache"; shift ;;
      --keep-images) keep_images="true"; shift ;;
      -h|--help)
        echo "用法: rssbar update [lite|standard|stealth] [--no-cache] [--keep-images]"
        return 0
        ;;
      *) err "未知参数: $1"; exit 1 ;;
    esac
  done

  cd "$RSSBAR_DIR"
  if [ ! -f .env ]; then
    err "未检测到 .env 配置，请先执行首次部署：./scripts/deploy-vps.sh lite"
    exit 1
  fi

  local prof ts_running old_sha new_sha branch
  prof=$(detect_profile "$override_prof")
  ts_running="false"
  if has_running_tailscale; then
    ts_running="true"
  fi
  old_sha=$(git rev-parse --short HEAD 2>/dev/null || printf 'unknown')
  branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || printf 'main')

  printf '%s============================================================%s\n' "$C_CYAN" "$C_RESET"
  printf '%s  RSSBar 一键同步更新（当前档位: %s）%s\n' "$C_BOLD" "$prof" "$C_RESET"
  printf '%s============================================================%s\n' "$C_CYAN" "$C_RESET"

  # 1. Pull latest code safely (never touching .env, data/, plugins/, backups/)
  local old_caddy_hash="" new_caddy_hash=""
  if [ -f deploy/Caddyfile ]; then
    old_caddy_hash=$(cksum deploy/Caddyfile 2>/dev/null | awk '{print $1}' || true)
  fi

  if [ -d .git ]; then
    if ! git diff --quiet 2>/dev/null || ! git diff --cached --quiet 2>/dev/null; then
      warn "检测到本地存在未提交的代码改动，尝试安全拉取..."
    fi
    info "正在从远端拉取最新代码 (origin/${branch})..."
    if ! git fetch origin "$branch" --quiet 2>/dev/null; then
      warn "HTTP/2 拉取受阻，自动切换至 HTTP/1.1 重试..."
      git -c http.version=HTTP/1.1 fetch origin "$branch" --quiet
    fi
    if ! git pull --ff-only origin "$branch" 2>/dev/null; then
      if ! git -c http.version=HTTP/1.1 pull --ff-only origin "$branch"; then
        err "无法快进合并（本地代码与远端有冲突）。请先在 ${RSSBAR_DIR} 检查 git status。"
        exit 1
      fi
    fi
    new_sha=$(git rev-parse --short HEAD)
    if [ "$old_sha" = "$new_sha" ]; then
      ok "代码已是最新版本 (${new_sha})，继续校验并刷新服务..."
    else
      ok "代码已更新: ${old_sha} → ${new_sha}"
      git log --oneline "${old_sha}..${new_sha}" | sed 's/^/    • /'
    fi
  else
    warn "当前目录不是 Git 仓库，跳过 git pull，直接重建容器。"
  fi

  # 1.5 Smoothly migrate legacy uncustomized scheduler defaults in .env
  local cur_tick cur_min cur_max migrated_env="false"
  cur_tick=$(get_env_var RSSBAR_SCHEDULER_TICK_SECONDS)
  cur_min=$(get_env_var RSSBAR_MIN_POLL_MINUTES)
  cur_max=$(get_env_var RSSBAR_MAX_POLL_MINUTES)
  if [ "$cur_tick" = "30" ]; then
    set_env_var "RSSBAR_SCHEDULER_TICK_SECONDS" "10"
    migrated_env="true"
  fi
  if [ "$cur_min" = "5" ]; then
    set_env_var "RSSBAR_MIN_POLL_MINUTES" "1"
    migrated_env="true"
  fi
  if [ "$cur_max" = "360" ]; then
    set_env_var "RSSBAR_MAX_POLL_MINUTES" "1440"
    migrated_env="true"
  fi
  if [ "$migrated_env" = "true" ]; then
    ok "已平滑升级 .env 中的旧刷新频率默认值（心跳 10s，周期范围 1~1440 分钟）"
  fi

  chmod 600 .env
  chmod +x "${RSSBAR_DIR}/scripts/rssbar-cli.sh" "${RSSBAR_DIR}/scripts/deploy-vps.sh" 2>/dev/null || true

  # 2. Rebuild & restart containers for active profile
  info "正在增量构建并平滑重启容器（profile=${prof}）..."
  compose_up_profile "$prof" "$build_flag" "$ts_running"

  # 2.5 Auto-reload Caddy if deploy/Caddyfile changed
  if [ -f deploy/Caddyfile ]; then
    new_caddy_hash=$(cksum deploy/Caddyfile 2>/dev/null | awk '{print $1}' || true)
  fi
  if [ -n "$new_caddy_hash" ] && [ "$old_caddy_hash" != "$new_caddy_hash" ]; then
    info "检测到 deploy/Caddyfile 变更，正在平滑重载 Caddy 反代配置..."
    dcompose exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 || dcompose restart caddy >/dev/null 2>&1 || true
    ok "Caddy 配置已热重载"
  fi

  # 3. Clean up dangling images to protect small VPS disk
  if [ "$keep_images" != "true" ]; then
    info "正在清理旧版本悬空镜像释放磁盘空间..."
    docker image prune -f >/dev/null 2>&1 || true
  fi

  # 4. Health check verification
  local domain
  domain=$(get_env_var RSSBAR_DOMAIN)
  info "等待服务就绪并执行健康检查..."
  local healthy="false"
  local attempt
  for attempt in 1 2 3 4 5 6; do
    if [ -n "$domain" ] && curl -fsS --max-time 4 "https://${domain}/health" >/dev/null 2>&1; then
      healthy="true"
      break
    fi
    if dcompose exec -T core wget -qO- "http://127.0.0.1:8080/health" >/dev/null 2>&1; then
      healthy="true"
      break
    fi
    sleep 2
  done

  echo ""
  if [ "$healthy" = "true" ]; then
    ok "RSSBar 更新完成并健康运行！"
  else
    warn "容器已重启，但暂未收到 /health 响应；可执行 'rssbar logs core' 查看启动日志。"
  fi
  if [ -n "$domain" ]; then
    printf '   管理面板（仅限 HTTPS）: %shttps://%s%s\n' "$C_CYAN" "$domain" "$C_RESET"
    printf '   提示: 打开面板后可按 Cmd/Ctrl + Shift + R 强制刷新界面缓存。\n'
  fi
}

cmd_status() {
  cd "$RSSBAR_DIR"
  local prof domain sha
  prof=$(detect_profile)
  domain=$(get_env_var RSSBAR_DOMAIN)
  sha=$(git rev-parse --short HEAD 2>/dev/null || printf 'unknown')

  printf '%sRSSBar 运行状态%s  (commit=%s | 档位=%s | 域名=%s)\n\n' "$C_BOLD" "$C_RESET" "$sha" "$prof" "${domain:-未配置}"
  dcompose ps
  echo ""
  local health_json=""
  if [ -n "$domain" ]; then
    health_json=$(curl -fsS --max-time 4 "https://${domain}/health" 2>/dev/null || true)
  fi
  if [ -z "$health_json" ]; then
    health_json=$(dcompose exec -T core wget -qO- "http://127.0.0.1:8080/health" 2>/dev/null || true)
  fi
  if [ -n "$health_json" ]; then
    ok "实时健康检查通过："
    printf '   %s\n' "$health_json" | head -c 500
    echo ""
  else
    warn "无法获取 /health 响应，请检查容器是否已启动（rssbar start）。"
  fi
}

cmd_logs() {
  cd "$RSSBAR_DIR"
  local svc=""
  local lines="100"
  while [ $# -gt 0 ]; do
    case "$1" in
      -n|--tail) lines="${2:-100}"; shift 2 ;;
      -*) shift ;;
      *) svc="$1"; shift ;;
    esac
  done
  if [ -n "$svc" ]; then
    dcompose logs -f --tail="$lines" "$svc"
  else
    dcompose logs -f --tail="$lines"
  fi
}

cmd_start() {
  local prof ts_running
  prof=$(detect_profile "${1:-}")
  ts_running="false"
  local all_names
  all_names=$(docker ps -a --format '{{.Names}}' 2>/dev/null || true)
  if [ -n "$(get_env_var TS_AUTHKEY)" ] && printf '%s\n' "$all_names" | grep -qx 'rssbar-tailscale'; then
    ts_running="true"
  fi
  info "正在启动 RSSBar（档位: ${prof}）..."
  compose_up_profile "$prof" "" "$ts_running"
  ok "RSSBar 已启动。"
}

cmd_stop() {
  cd "$RSSBAR_DIR"
  info "正在停止 RSSBar 全部服务..."
  dcompose --profile standard --profile stealth --profile tailscale stop 2>/dev/null || dcompose stop
  ok "RSSBar 已停止（数据与配置均已安全保留）。"
}

cmd_restart() {
  cd "$RSSBAR_DIR"
  local svc="${1:-}"
  if [ -n "$svc" ]; then
    info "正在重启服务 ${svc}..."
    dcompose restart "$svc"
    ok "服务 ${svc} 已重启。"
  else
    local prof ts_running
    prof=$(detect_profile)
    ts_running="false"
    if has_running_tailscale; then
      ts_running="true"
    fi
    info "正在重启 RSSBar（档位: ${prof}）..."
    compose_up_profile "$prof" "" "$ts_running"
    ok "RSSBar 已重启。"
  fi
}

cmd_profile() {
  local target="${1:-}"
  if [ -z "$target" ]; then
    info "当前运行档位: $(detect_profile)"
    echo "切换用法: rssbar profile <lite|standard|stealth>"
    return 0
  fi
  case "$target" in
    lite|standard|stealth) ;;
    *) err "无效档位: ${target}（仅支持 lite | standard | stealth）"; exit 1 ;;
  esac
  cd "$RSSBAR_DIR"
  local ts_running="false"
  if has_running_tailscale; then
    ts_running="true"
  fi
  info "正在切换档位为 ${target}..."
  if [ "$target" = "lite" ]; then
    dcompose --profile standard --profile stealth stop worker-browser lightpanda 2>/dev/null || true
  else
    dcompose stop worker 2>/dev/null || true
  fi
  compose_up_profile "$target" "--build" "$ts_running"
  ok "已成功切换至 ${target} 档位！"
}

cmd_domain() {
  local cur new_dom cur_smtp
  cur=$(get_env_var RSSBAR_DOMAIN)
  if [ $# -eq 0 ]; then
    if [ -n "$cur" ]; then
      ok "当前绑定域名: ${cur}"
      printf '   HTTPS 面板地址: https://%s\n' "$cur"
      printf '   如需更换域名，请运行: rssbar domain new.yourdomain.com\n'
    else
      warn "尚未配置域名，请运行: rssbar domain rss.yourdomain.com"
    fi
    return 0
  fi

  new_dom=$(normalize_domain "$1")
  if ! is_valid_domain "$new_dom"; then
    err "域名格式无效: '${1}'（必须为有效公网域名，禁止 IP 或 localhost）"
    exit 1
  fi
  cd "$RSSBAR_DIR"
  cur_smtp=$(get_env_var RSSBAR_SMTP_DOMAIN)
  set_env_var "RSSBAR_DOMAIN" "$new_dom"
  set_env_var "RSSBAR_PUBLIC_URL" "https://${new_dom}"
  set_env_var "RSSBAR_PANEL_HTTPS_ONLY" "true"
  set_env_var "RSSBAR_TRUST_PROXY" "true"
  if [ -z "$cur_smtp" ] || [ -n "$cur" -a "$cur_smtp" = "in.${cur}" ]; then
    set_env_var "RSSBAR_SMTP_DOMAIN" "in.${new_dom}"
  fi
  info "正在重新应用配置并触发 Caddy 为 ${new_dom} 自动签发 HTTPS 证书..."
  dcompose up -d --force-recreate core caddy
  ok "域名已更新为: https://${new_dom}"
}

cmd_token() {
  local cur domain
  domain=$(get_env_var RSSBAR_DOMAIN)
  if [ "${1:-}" = "--reset" ]; then
    local fresh
    fresh=$(gen_hex 20)
    set_env_var "RSSBAR_ADMIN_TOKEN" "$fresh"
    cd "$RSSBAR_DIR"
    info "已生成新密钥并更新 .env (0600)，正在重载 core..."
    dcompose up -d --force-recreate core
    ok "管理员 API Token 已轮换成功！"
    printf '   新 Token: %s%s%s\n' "$C_GREEN" "$fresh" "$C_RESET"
    [ -n "$domain" ] && printf '   请访问 https://%s 并在右上角「管理密钥」更新此 Token。\n' "$domain"
    return 0
  fi
  cur=$(get_env_var RSSBAR_ADMIN_TOKEN)
  if [ -n "$cur" ]; then
    ok "当前管理员 API Token:"
    printf '   %s%s%s\n' "$C_GREEN" "$cur" "$C_RESET"
    [ -n "$domain" ] && printf '   HTTPS 面板: https://%s\n' "$domain"
    printf '   如需轮换新密钥，请运行: rssbar token --reset\n'
  else
    warn ".env 中未设置 RSSBAR_ADMIN_TOKEN（可使用 rssbar token --reset 生成高强度密钥）"
  fi
}

cmd_backup() {
  cd "$RSSBAR_DIR"
  local out_dir="${1:-${RSSBAR_DIR}/backups}"
  mkdir -p "$out_dir"
  local ts archive tmp_stage
  ts=$(date +"%Y%m%d-%H%M%S")
  archive="${out_dir}/rssbar-backup-${ts}.tar.gz"
  tmp_stage=$(mktemp -d)
  trap "rm -rf -- '${tmp_stage}'" EXIT

  info "正在安全打包 RSSBar 数据与配置..."
  [ -f .env ] && cp .env "${tmp_stage}/.env"
  mkdir -p "${tmp_stage}/data"
  if [ -f data/rssbar.db ]; then
    if command -v sqlite3 >/dev/null 2>&1; then
      sqlite3 data/rssbar.db ".backup '${tmp_stage}/data/rssbar.db'" 2>/dev/null || cp data/rssbar.db* "${tmp_stage}/data/" 2>/dev/null || true
    else
      cp data/rssbar.db* "${tmp_stage}/data/" 2>/dev/null || true
    fi
  fi
  [ -d recipes ] && cp -R recipes "${tmp_stage}/recipes"
  [ -d plugins ] && cp -R plugins "${tmp_stage}/plugins"

  tar -czf "$archive" -C "$tmp_stage" .
  chmod 600 "$archive"
  rm -rf -- "$tmp_stage"
  trap - EXIT
  local sz
  sz=$(du -h "$archive" | awk '{print $1}')
  ok "备份完成（权限已加固为 0600）: ${archive} (${sz})"
  printf '   恢复提示: 解压至 %s 后执行 rssbar restart 即可还原。\n' "$RSSBAR_DIR"
}

cmd_doctor() {
  cd "$RSSBAR_DIR"
  printf '%s============================================================%s\n' "$C_CYAN" "$C_RESET"
  printf '%s  RSSBar 一键全面体检 (rssbar doctor)%s\n' "$C_BOLD" "$C_RESET"
  printf '%s============================================================%s\n' "$C_CYAN" "$C_RESET"

  local domain prof
  domain=$(get_env_var RSSBAR_DOMAIN)
  prof=$(detect_profile)

  # 1. .env & permissions
  if [ -f .env ]; then
    local mode
    mode=$(stat -c '%a' .env 2>/dev/null || stat -f '%Lp' .env 2>/dev/null || printf 'unknown')
    if [ "$mode" = "600" ]; then
      ok ".env 存在且权限安全 (0600)"
    else
      warn ".env 当前权限为 ${mode}，建议执行 chmod 600 ${RSSBAR_DIR}/.env"
    fi
  else
    err "缺少 .env 文件"
  fi

  # 2. Domain & DNS
  if is_valid_domain "$domain"; then
    ok "绑定域名有效: ${domain}（档位: ${prof}）"
    local vps_ip resolved
    vps_ip=$(curl -fsS --max-time 3 https://api.ipify.org 2>/dev/null || true)
    resolved=$(getent ahosts "$domain" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ' || true)
    if [ -n "$vps_ip" ] && [ -n "$resolved" ]; then
      if printf '%s' "$resolved" | grep -Fq "$vps_ip"; then
        ok "DNS 解析匹配本机公网 IP (${vps_ip})"
      else
        warn "DNS 当前解析为 [${resolved% }]，本机 IP 为 ${vps_ip}（如使用 CDN 可忽略）"
      fi
    fi
  else
    err "未配置有效域名（RSSBAR_DOMAIN=${domain:-空}）"
  fi

  # 3. Docker & containers
  if docker info >/dev/null 2>&1; then
    ok "Docker 服务运行正常"
    local running
    running=$(docker ps --filter 'name=rssbar-' --format '{{.Names}} ({{.Status}})' 2>/dev/null || true)
    if [ -n "$running" ]; then
      printf '%s\n' "$running" | sed 's/^/    • /'
    else
      warn "当前没有正在运行的 rssbar-* 容器"
    fi
  else
    err "Docker 守护进程未运行或无权限访问"
  fi

  # 4. HTTPS & 426 security check
  if [ -n "$domain" ]; then
    if curl -fsS --max-time 5 "https://${domain}/health" >/dev/null 2>&1; then
      ok "HTTPS 面板健康检查通过: https://${domain}/health"
    else
      warn "无法通过 HTTPS 访问 https://${domain}/health（检查 443 端口与证书）"
    fi
    local http_code
    http_code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 4 "http://${domain}/api/v1/stats" 2>/dev/null || printf '000')
    if [ "$http_code" = "426" ]; then
      ok "安全加固验证通过：明文 HTTP 访问管理 API 已返回 426 Upgrade Required"
    elif [ "$http_code" != "000" ]; then
      warn "明文 HTTP /api/v1/stats 返回 HTTP ${http_code}（预期为 426）"
    fi
  fi

  # 5. Disk usage
  local free_disk
  free_disk=$(df -h "$RSSBAR_DIR" 2>/dev/null | awk 'NR==2{print $4 " 可用 (已用 " $5 ")"}' || true)
  [ -n "$free_disk" ] && ok "磁盘空间: ${free_disk}"
}

# --- Main Dispatch ---
SUBCMD="${1:-help}"
shift || true

case "$SUBCMD" in
  update|upgrade|u)     cmd_update "$@" ;;
  status|ps|info|s)     cmd_status "$@" ;;
  logs|log|l)           cmd_logs "$@" ;;
  start)                cmd_start "$@" ;;
  stop)                 cmd_stop "$@" ;;
  restart|r)            cmd_restart "$@" ;;
  profile)              cmd_profile "$@" ;;
  domain)               cmd_domain "$@" ;;
  token)                cmd_token "$@" ;;
  backup)               cmd_backup "$@" ;;
  doctor|check|diag)    cmd_doctor "$@" ;;
  install)              cmd_install "$@" ;;
  uninstall)            cmd_uninstall "$@" ;;
  version|-v|--version) cmd_version "$@" ;;
  help|-h|--help)       cmd_help ;;
  *)
    err "未知命令: ${SUBCMD}"
    echo ""
    cmd_help
    exit 1
    ;;
esac
