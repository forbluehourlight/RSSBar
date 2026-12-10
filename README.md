# RSSBar · 下一代自适应混合 RSS 核心引擎

> **超越 RSSHub 的自研 RSS 生成与聚合核心**：**Go 轻量控制面 + Python L1–L3 抓取与 AI 自愈 Worker**，面向任意 VPS（默认优先深度优化 **1C1G–1C2G `lite` 档位**）一键部署。

[![Go](https://img.shields.io/badge/Core-Go%201.26%20(SQLite%20WAL)-00ADD8?logo=go)](core/)
[![Python](https://img.shields.io/badge/Worker-Python%203.12%20FastAPI-3776AB?logo=python)](worker/)
[![VPS Ready](https://img.shields.io/badge/VPS-1C1G%20Lite%20Ready-22C55E)](docker-compose.yml)

---

## 为什么做 RSSBar？（相比 RSSHub 的代差级升级）

| 能力维度 | 传统 RSSHub 范式 | **RSSBar 自研核心** |
| :--- | :--- | :--- |
| **抓取策略** | 单一 HTTP / 重度 Chromium 路由 | **多通道非对称摄入**：L0 协议/News Sitemap 嗅探 + 内置 Newsletter SMTP 收信 + L1 TLS/HTTP2 指纹模拟（`curl_cffi`）+ 水合 JSON（`__NEXT_DATA__`/`ld+json`）+ 可选 L2 Lightpanda / L3 XHR 拦截 |
| **站点维护成本** | 手写数千条 JS 路由，网站一改版就报错 | **AI 规则合成 + 确定性自适应提取 + 自动自愈**：一次合成声明式 YAML Recipe，日常 95%+ 零 Token 运行；CSS 哈希类名变更由**结构指纹**自动重定位；大改版触发云端 LLM 闭环校验自愈并支持一键回滚 |
| **持久化与速度** | 无状态短缓存，阅读器请求触发实时抓易超时 | **读写分离 + SQLite WAL + FTS5 全文库**：阅读器 `<10ms` 吐出 RSS 2.0 / Atom 1.0 / JSON Feed 1.1 / OPML；后台自适应退避 + `304 Not Modified` + 按域名限速 |
| **全文与防盗链** | 多数源只有摘要、外链图片常裂图 | 内置 **Trafilatura + Readability 级联全文补全** + **HMAC 签名防盗链图片反代与本地 LRU 缓存** |
| **任意 VPS 友好** | 开浏览器动辄爆内存 OOM | **三档 Docker Compose Profiles**：默认 `lite` 档针对 **1C1G–1C2G VPS** 深度瘦身（总常驻内存约 **90–180 MB**），随时可扩展至 `standard`（2C4G）或 `stealth`（4C8G+） |
| **强围墙与登录墙** | 机房 IP 秒封、Cookie 难管理 | **AES-256-GCM 凭据保险箱（BYOC）** + Tailscale 住宅出口路由 + **L5 Edge Companion 浏览器伴侣扩展** + Push Ingest API |

详细架构设计与设计哲学请参阅：[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

---

## 仓库目录结构

```text
RSSBar/
├── core/                        # Go 轻量控制面（单二进制 ~18MB，常驻 ~25MB RAM）
│   ├── cmd/rssbar/main.go       # 主入口（HTTP + 调度器 + 内置 SMTP）
│   └── internal/
│       ├── api/                 # REST API、公网 Feed 网关、Push Ingest API
│       ├── db/                  # SQLite WAL + FTS5 全文检索 + Recipe 版本史
│       ├── ingest/              # L0 协议/News Sitemap 引擎 + 内置 Newsletter SMTP
│       ├── scheduler/           # 自适应轮询、域名令牌桶限速、L0→L3 升级与 AI 自愈触发
│       ├── feed/                # RSS 2.0 / Atom 1.0 / JSON Feed 1.1 / OPML 2.0 渲染
│       ├── media/               # HMAC 签名防盗链图片反代 + 有界磁盘 LRU 缓存
│       ├── crypto/              # AES-256-GCM 凭据保险箱与 HMAC 签名
│       ├── recipe/              # 声明式 YAML Recipe 解析、校验与预设加载
│       ├── plugin/              # 隔离式 WASM 插件执行沙箱（wasmtime）
│       └── ui/                  # go:embed 内嵌 Web 控制台（零外部 CDN 依赖）
├── worker/                      # Python 抓取、自适应提取与 AI 自愈 Worker
│   └── app/
│       ├── fetchers/            # L1 curl_cffi TLS 模拟、L2 Lightpanda CDP、L3 Patchright/Camoufox XHR 拦截
│       ├── extractors/          # JSONPath、水合 JSON、Scrapling 风格结构指纹、Trafilatura 全文
│       ├── ai/                  # DOM 脱水压缩器、零 LLM 启发式合成、云端 LLM 闭环自愈引擎
│       └── main.py              # FastAPI Worker 服务
├── recipes/                     # 开箱即用的全球/中文科技与新闻预设 Recipe（YAML）
├── extensions/edge-relay/       # L5 Edge Companion 浏览器扩展（Manifest V3）
├── deploy/                      # Caddyfile 自动 HTTPS 配置
├── scripts/deploy-vps.sh        # 任意 VPS 一键部署脚本
├── docker-compose.yml           # lite (1C1G) / standard (2C4G) / stealth (4C8G+) 分级编排
└── docs/ARCHITECTURE.md         # 完整架构白皮书
```

---

## 快速部署到任意 VPS（1C1G–1C2G 推荐 `lite` 档）

### 1. 一键脚本部署（推荐）

```bash
git clone https://github.com/forbluehourlight/RSSBar.git
cd RSSBar
./scripts/deploy-vps.sh lite
```

脚本会自动生成高强度随机 `RSSBAR_ADMIN_TOKEN` 与 `RSSBAR_SECRET_KEY` 写入 `.env`，并构建启动 `core` + `worker (lite)` 容器。

### 2. 配置云端 LLM API（开启 AI 一键建源与自动自愈）

编辑 `.env`，支持任意 **OpenAI 兼容接口**（不填 API Key 也可正常使用 L0 协议嗅探、Newsletter SMTP 与零 LLM 启发式建源）：

```env
# DeepSeek（性价比首选）
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_API_KEY=sk-xxxxxxxx
LLM_MODEL=deepseek-chat

# 或 Google Gemini Flash（OpenAI 兼容端点）
# LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
# LLM_API_KEY=AIzaSyxxxxxxxx
# LLM_MODEL=gemini-2.5-flash

# 公网访问域名（用于生成 RSS 链接与防盗链图片代理地址）
RSSBAR_PUBLIC_URL=https://rss.yourdomain.com
```

修改后重启生效：
```bash
docker compose up -d
```

打开浏览器访问 `http://<你的VPS-IP>:8080`，在右上角 `API Token` 填入 `.env` 中的 `RSSBAR_ADMIN_TOKEN` 即可开始使用！

### 3. 按需升级至高配 VPS 档位

- **2C4G VPS（开启 L2 Lightpanda + L3a Patchright XHR 拦截）**：
  ```bash
  ./scripts/deploy-vps.sh standard
  ```
- **4C8G+ VPS（开启 L3b Camoufox 内核级反指纹）**：
  ```bash
  ./scripts/deploy-vps.sh stealth
  ```
- **自动 HTTPS（Caddy + Let's Encrypt）**：
  在 `.env` 设置 `RSSBAR_DOMAIN=rss.yourdomain.com`，执行 `docker compose --profile caddy up -d`。

---

## 核心功能速览

### 1. 任意网页一键转 RSS（`/api/v1/discover`）
1. **L0 协议优先**：自动检查原生 `<link rel="alternate">` RSS/Atom/JSON Feed 与 `robots.txt` 中的 **Google News Sitemap**。
2. **L1 浏览器 TLS 模拟 + 水合提取**：`curl_cffi` 模拟真实浏览器 JA3/JA4/HTTP2 指纹，自动扫描 `__NEXT_DATA__`、`__NUXT_DATA__`、`application/ld+json`、`window.__INITIAL_STATE__`。
3. **AI 闭环合成与自愈**：将页面压缩为 ~4–8KB DOM 脱水骨架交给 DeepSeek / Gemini Flash，生成声明式 YAML Recipe，并在沙箱中试跑校验（最多自动纠错 2 轮），同步记录**多维结构指纹**。日常抓取零 Token 消耗；改版自动重定位或触发 AI 自愈。

### 2. Newsletter-to-RSS（内置零反爬邮件收信）
在 Web 控制台一键生成专属邮箱（如 `sub-a1b2c3@in.rss.yourdomain.com`）。
- 为你的域名添加一条 DNS `MX` 记录指向 VPS，并将 25 端口映射到 `RSSBAR_SMTP_PORT`（或在 `.env` 设置 `RSSBAR_SMTP_PORT=25`）。
- 用该邮箱订阅任何 Substack、海外媒体（NYT/FT/The Information）或中文专栏简报，收到邮件即毫秒级转为图文完整的 RSS 条目。

### 3. 永不裂图与标准订阅地址
每个订阅源自动提供 4 种标准输出：
- RSS 2.0: `GET /feeds/{slug}.xml`
- Atom 1.0: `GET /feeds/{slug}.atom`
- JSON Feed 1.1: `GET /feeds/{slug}.json`
- 全量订阅 OPML 2.0: `GET /opml.xml`
- 虚拟过滤聚合源: `GET /vfeeds/{slug}.xml`

### 4. 强围墙社交平台（X · 小红书 · 知乎 · 微信公众号 · Bluesky）
- **专属社交适配器**：Web 控制台新增「社交围墙平台」专区，内置微信公众号名称搜索（`searchbiz` + `appmsgpublish` + `#js_content` 全文）、知乎专栏/用户/热榜、小红书 `window.__INITIAL_STATE__`（自动保留 `xsec_token`）+ L3 XHR 拦截、X 5 级容灾通道，以及 Bluesky 开放 AT Protocol。
- **防盗链 CDN 智能 Referer**：媒体反代自动为微信 `mmbiz.qpic.cn`、小红书 `xhscdn.com`、知乎 `zhimg.com`、X `twimg.com` 注入正确 Referer，确保全平台阅读器永不裂图。
- **住宅出口 + HITL 自动恢复**：支持 `--profile tailscale` 一键挂载家庭宽带 Exit Node；配置 `RSSBAR_ALERT_WEBHOOK_URL` 后登录态过期自动暂停并推送提醒，在 [extensions/edge-relay](extensions/edge-relay/README.md) 点一次同步即自动唤醒恢复。详见 [docs/SOCIAL_GUIDE.md](docs/SOCIAL_GUIDE.md)。

---

## 本地开发与自动化测试

```bash
# 运行 Go 控制面全部单元测试与集成测试（SQLite WAL / FTS5 / Vault / Media Proxy / SMTP / Feeds / API）
make test-core

# 安装 Python Worker 依赖并运行全部测试（TLS / JSONPath / 自适应指纹自愈 / AI 闭环纠错 / FastAPI）
cd worker && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-lite.txt -r requirements-dev.txt
pytest -v
```

## License

MIT
