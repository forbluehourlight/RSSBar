# RSSBar · 下一代自适应混合 RSS 核心引擎

> **独立自研的自适应 RSS 生成与聚合核心**：**Go 轻量控制面 + Python L1–L3 抓取与 AI 自愈 Worker**，面向任意 VPS（默认优先深度优化 **1C1G–1C2G `lite` 档位**）一键部署。

[![Go](https://img.shields.io/badge/Core-Go%201.26%20(SQLite%20WAL)-00ADD8?logo=go)](core/)
[![Python](https://img.shields.io/badge/Worker-Python%203.12%20FastAPI-3776AB?logo=python)](worker/)
[![VPS Ready](https://img.shields.io/badge/VPS-1C1G%20Lite%20Ready-22C55E)](docker-compose.yml)

---

## 核心架构特性

| 能力维度 | 核心实现 |
| :--- | :--- |
| **多通道非对称摄入** | L0 协议/News Sitemap 嗅探 + 内置 Newsletter SMTP 收信 + L1 TLS/HTTP2 指纹模拟（`curl_cffi`）+ 水合 JSON（`__NEXT_DATA__`/`ld+json`）+ 可选 L2 Lightpanda / L3 XHR 拦截 |
| **极致安全与强制 HTTPS 面板** | VPS 部署强制绑定专属域名并自动启动 **Caddy 自动 TLS（Let's Encrypt）反向代理**；8080 端口绝不暴露公网，管理面板与 API 通过 **HTTPS + 代理共享密钥 + HSTS + CSP** 双重校验，拒绝明文 HTTP 连接 |
| **零 LLM 开箱即用 + 可选 AI 自愈** | **云端 LLM API 完全非必填**——默认采用零 LLM 确定性协议/水合 JSON/DOM 启发式建源，CSS 哈希类名变更由**多维结构指纹**自动重定位；选配云端 LLM 时可开启 AI 增强合成与深度改版闭环自愈并支持版本回滚 |
| **持久化与极速分发** | 读写分离 + **SQLite WAL + FTS5 全文库**：阅读器 `<10ms` 响应输出 RSS 2.0 / Atom 1.0 / JSON Feed 1.1 / OPML；后台自适应退避 + `304 Not Modified` + 按域名限速 |
| **全文补全与防盗链代理** | 内置 **Trafilatura + Readability 级联全文补全** + **HMAC 签名防盗链图片反代与有界磁盘 LRU 缓存**，自动匹配主流平台 CDN Referer |
| **任意 VPS 分级部署** | **多档 Docker Compose Profiles**：默认 `lite` 档针对 **1C1G–1C2G VPS** 深度瘦身（总常驻内存约 **90–180 MB**），随时可扩展至 `standard`（2C4G）或 `stealth`（4C8G+） |
| **围墙平台与边缘协同** | **AES-256-GCM 凭据保险箱（BYOC）** + Tailscale 住宅出口路由 + **L5 Edge Companion 浏览器伴侣扩展** + HITL 过期告警 + Push Ingest API |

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
├── scripts/
│   ├── deploy-vps.sh            # 任意 VPS 一键部署脚本（自动注册全局 rssbar 命令）
│   └── rssbar-cli.sh            # 全局快捷运维命令行（rssbar update / status / doctor / backup）
├── docker-compose.yml           # lite (1C1G) / standard (2C4G) / stealth (4C8G+) 分级编排
└── docs/ARCHITECTURE.md         # 完整架构白皮书
```

---

## 快速部署到任意 VPS（1C1G–1C2G 推荐 `lite` 档）

### 1. 一键脚本部署（强制绑定域名 + 自动 HTTPS 反代）

部署前请先将你的域名 DNS `A / AAAA` 记录解析至 VPS 公网 IP，并放行防火墙 `80` / `443` 端口：

```bash
git clone https://github.com/forbluehourlight/RSSBar.git
cd RSSBar
./scripts/deploy-vps.sh lite
```

脚本执行时将自动完成以下安全加固与部署：
1. **强制输入专属域名**：拒绝空值、裸 IP 或 `localhost`（非交互部署可通过 `./scripts/deploy-vps.sh --domain rss.yourdomain.com lite` 传入）。
2. **自动生成全部高强度随机密钥**：`RSSBAR_ADMIN_TOKEN`、`RSSBAR_SECRET_KEY`、`RSSBAR_WORKER_TOKEN` 以及 Caddy ↔ Go Core 代理防伪密钥 `RSSBAR_PROXY_SECRET`。
3. **自动启动 Caddy HTTPS 反向代理**：自动向 Let's Encrypt 申请/续期 TLS 1.2/1.3 证书并开启 HSTS；Go Core `8080` 端口仅限容器内网通信，**严禁明文 HTTP 或通过 VPS IP 直接连接管理面板**（明文 HTTP 访问面板与 API 将直接返回 `426 Upgrade Required`）。

部署完成后，在浏览器通过 **`https://<你的域名>`** 打开面板（仅允许 HTTPS），在右上角 `API Token` 填入 `.env` 中的 `RSSBAR_ADMIN_TOKEN` 即可使用。

### 2. 可选：配置云端 LLM API（非必填）

**云端 LLM API 为完全可选项，不填写任何 LLM 参数即可正常使用全部核心功能**（L0 原生源/News Sitemap、Newsletter SMTP、L1 TLS 指纹模拟与水合 JSON、零 LLM 确定性启发式建源、多维结构指纹自定位、以及全部社交围墙适配器）。

仅当你希望针对极少数复杂长尾页面启用 AI 增强合成或深度改版自愈时，才需编辑 `.env` 配置任意 **OpenAI 兼容接口**：

```env
# DeepSeek（可选）
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_API_KEY=sk-xxxxxxxx
LLM_MODEL=deepseek-chat

# 或 Google Gemini Flash（OpenAI 兼容端点，可选）
# LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
# LLM_API_KEY=AIzaSyxxxxxxxx
# LLM_MODEL=gemini-2.5-flash
```

修改后重启 Worker 即可生效：
```bash
docker compose up -d worker
```

### 3. 按需升级至高配 VPS 档位（均内置自动 HTTPS 反代）

- **2C4G VPS（开启 L2 Lightpanda + L3a Patchright XHR 拦截）**：
  ```bash
  ./scripts/deploy-vps.sh standard
  ```
- **4C8G+ VPS（开启 L3b Camoufox 内核级反指纹）**：
  ```bash
  ./scripts/deploy-vps.sh stealth
  ```

### 4. 日常一键更新与快捷管理命令（`rssbar` 全局 CLI）

执行 `./scripts/deploy-vps.sh` 时会自动注册全局命令 **`rssbar`**（已部署老用户只需在项目目录执行一次 `git pull && ./scripts/rssbar-cli.sh install`），此后在 VPS **任意目录**直接输入即可：

```bash
rssbar update        # 一键同步最新代码、自动识别档位重建重启、清理旧镜像并校验健康
rssbar status        # 查看容器状态、HTTPS 地址与实时健康信息
rssbar logs [core]   # 实时查看全部或单个服务日志
rssbar doctor        # 一键安全与连通性体检（.env 权限 / DNS / HTTPS / 426 防护 / 磁盘）
rssbar backup        # 在线安全打包备份 SQLite 数据库与加密凭据（0600 权限）
rssbar token         # 查看管理员密钥（支持 rssbar token --reset 一键轮换）
rssbar domain        # 查看或无缝切换绑定域名并自动重签 HTTPS 证书
rssbar profile       # 在 lite / standard / stealth 档位间平滑切换
rssbar help          # 查看全部快捷命令
```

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

### 4. 优化订阅平台（X · 微信公众号 · 小红书 · 知乎 · Bluesky）
- **专属优化适配器**：Web 控制台提供「优化订阅」专区，内置 **X (Twitter) 8 层多通道引擎**（User-ID 零登录高速通道、公开 X List 实时时间线、1C1G 低内存 L1 登录态直连 GraphQL 与动态 QueryID 发现、多镜像故障转移、Note Tweet/X Articles/引用/高清视频完整保留）、微信公众号名称搜索与正文提取、知乎专栏/用户/热榜、小红书 `window.__INITIAL_STATE__`（自动保留 `xsec_token`）+ L3 XHR 拦截，以及 Bluesky 开放 AT Protocol。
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
