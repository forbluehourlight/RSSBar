# 下一代自研自适应 RSS 核心引擎：技术方案与架构设计

> [!IMPORTANT]
> **核心结论先行**：要打造一套在 2026 年的互联网环境中**全面超越 RSSHub**、且**可部署于任意 VPS**的自研核心，单纯“换更强的爬虫库”或“全面上无头浏览器”都会迅速撞墙（前者过不了反爬与 SPA，后者会让中小 VPS 瞬间 OOM 且依然过不了登录墙）。
>
> 真正能实现代差级超越的架构，必须完成**四次范式跃迁**：
> 1. **从“纯爬虫”跃迁为“多通道非对称摄入”**：协议直连（Sitemap / ActivityPub / ATProto / JSON-LD）+ 推送摄入（内置 Newsletter SMTP 收信 / Webhook）+ 渐进式抓取三管齐下。
> 2. **从“手写 JS 路由”跃迁为“AI 合成 + 确定性自适应提取 + 自动自愈”**：一次合成声明式规则（Recipe），95%+ 日常运行零 Token 成本，网站改版自动修复，彻底终结 RSSHub 的“维护地狱”。
> 3. **从“一把梭上 Chrome”跃迁为“L0–L5 渐进式抓取阶梯”**：优先提取内嵌水合 JSON 与拦截 XHR/GraphQL，在纯 HTTP（TLS 指纹模拟）、超轻量 JS 引擎（Lightpanda）与隐身浏览器（Patchright / Camoufox）之间按需升级，让 1C2G ~ 2C4G 的普通 VPS 也能稳跑。
> 4. **从“单机硬刚机房 IP 封锁”跃迁为“VPS 中心 + 边缘轻协同”**：VPS 负责 24/7 持久化、调度与标准 RSS 分发；面对强登录墙/强风控平台，无缝接入用户的住宅出口（Tailscale Exit Node）或浏览器扩展伴侣（Edge Companion Relay）。

---

## 一、深度诊断：为什么 RSSHub 在当代互联网环境中已经落后？

RSSHub 诞生于 Web 2.0 尾声，其经典架构本质是：**“无状态 HTTP 网关 + 社区手写 JS 路由 + 短暂内存/Redis 缓存”**。即便 RSSHub 近年升级了 Hono、`ofetch` 及可选的 `rebrowser-puppeteer`，仍面临 **6 个难以在旧架构内根治的结构性瓶颈**：

| 维度 | 当代互联网现实（2025–2026） | RSSHub 现有方案的硬伤 |
| :--- | :--- | :--- |
| **1. 网络与风控壁垒** | Cloudflare Turnstile、Akamai、DataDome、Kasada 成为新闻门户标配；数据中心 ASN（主流 VPS 机房 IP）默认高风控；校验 JA3/JA4 TLS 握手与 HTTP/2 帧指纹。 | 默认 `ofetch` 无法伪装浏览器 TLS 指纹；VPS 裸 IP 直接触发 403/质询循环；缺乏按域名隔离的代理路由与凭据保险箱体系。 |
| **2. 前端架构演变** | 大量站点迁移至 Next.js RSC、React/Vue SPA、流式水合与 Tailwind/CSS-in-JS 随机哈希类名，HTML 骨架里几乎无直接正文。 | 传统 Cheerio 解析失效；一旦开启 `requirePuppeteer`，单个 Chromium 实例动辄消耗 250–500MB RAM，中小 VPS 极易 OOM 崩溃。 |
| **3. “手写路由”维护诅咒** | 网站平均每 2–6 个月微调一次 DOM 或接口字段，长尾新闻站与垂直站点数量级远超社区人工覆盖极限。 | `O(N)` 人工维护成本：每支持一个新站点就新增一份持续腐烂的硬编码路由，一旦改版即大面积红叉，用户只能被动等 PR。 |
| **4. 强登录墙与围墙花园** | X (Twitter)、Instagram、Threads、小红书、知乎、微信公众号、LinkedIn 全面收紧匿名访问，依赖复杂登录态、设备指纹或动态签名。 | 纯服务端无状态抓取难以维系会话生命周期，也无法优雅处理需要真人交互的登录刷新（HITL）。 |
| **5. 同步拉取与无持久化** | 阅读器请求触发实时抓取（或短 TTL 过期重抓），慢站点直接超时，目标删帖/故障后 Feed 瞬间归零。 | 缺乏后台异步状态机、自适应轮询退避、历史条目永久库以及内置防盗链媒体缓存代理。 |
| **6. 采集路径单一** | 许多高价值平台虽然封杀爬虫，却开放了 News Sitemap、邮件简报（Newsletter）、联邦协议（ActivityPub / ATProto）或官方 JSON 数据源。 | 思路局限于“用 HTTP/浏览器爬网页”，放着大量零反爬、高稳定的非爬虫数据通道未系统性整合。 |

---

## 二、总体技术架构设计

系统采用 **“控制面与抓取面解耦、持久化读写分离、边缘可弹性扩展”** 的分层架构，命名为 **OmniFeed Core（示例代号）**，完全以容器化方式支持单机任意 VPS 部署，也可按需扩展为多节点。

```mermaid
flowchart TB
    subgraph Sources ["外部信息源生态"]
        S1["开放协议源 (Native RSS / Sitemap / ActivityPub / ATProto)"]
        S2["推送源 (Newsletter 邮件 / Webhook / 外部微适配器)"]
        S3["现代 Web 新闻与社区 (SSR / SPA / WAF 防护站点)"]
        S4["强围墙平台 (X / 小红书 / 微信 / 付费专栏)"]
    end

    subgraph Edge ["可选边缘协同层 (应对强风控与登录墙)"]
        E1["家庭宽带 / 个人电脑 Tailscale Exit Node (零成本住宅 IP)"]
        E2["浏览器伴侣扩展 Edge Relay (真实会话采集 / Cookie 保活)"]
    end

    subgraph VPS ["核心自研引擎 (部署于任意 VPS)"]
        direction TB
        subgraph Ingestion ["1. 多通道摄入与渐进式抓取层"]
            I_Proto["L0 协议与 Sitemap 引擎"]
            I_Push["Push 摄入器 (内置轻量 SMTP / Ingest API)"]
            I_TLS["L1 TLS/H2 指纹客户端 (wreq / curl_cffi)"]
            I_LP["L2 轻量无渲染 JS 引擎 (Lightpanda)"]
            I_Stealth["L3 隐身浏览器池 (Patchright / Camoufox + XHR 拦截)"]
        end

        subgraph Extraction ["2. 双轨提取与 AI 自愈引擎"]
            X_Fast["确定性极速引擎 (JSONPath / 自适应结构指纹 / Trafilatura / Defuddle)"]
            X_Wasm["WASM 插件沙箱 (Extism / Wasmtime 复杂站点逻辑)"]
            X_AI["AI 规则合成与自愈闭环 (LLM 生成并验证 Recipe)"]
        end

        subgraph Core ["3. 异步状态机与存储内核"]
            C_Sched["自适应调度器 (动态退避 / 域名令牌桶 / 熔断器)"]
            C_Vault["加密凭据库 (BYOC Cookie / 代理策略 / 站点画像)"]
            C_DB["持久化库 (SQLite WAL 或 PostgreSQL + SimHash 去重)"]
            C_Media["防盗链媒体代理与本地缓存 (Referer 重写 / 图片落盘)"]
        end

        subgraph Delivery ["4. 标准分发与智能加工层"]
            D_Feed["Feed 网关 (RSS 2.0 / Atom / JSON Feed / WebSub / OPML)"]
            D_Smart["虚拟聚合与 AI 过滤 (关键词 / 向量去重 / 摘要翻译)"]
            D_API["开放 API & MCP 接口 (供阅读器 / 桌面客户端 / Agent 调用)"]
        end
    end

    S1 --> I_Proto
    S2 --> I_Push
    S3 --> I_TLS
    I_TLS -- "需 JS 执行" --> I_LP
    I_LP -- "遇高级指纹/复杂交互" --> I_Stealth
    S4 --> E2
    I_Stealth -. "可选住宅出口" .-> E1
    E2 -- "加密隧道推送快照/凭据" --> I_Push

    I_Proto --> X_Fast
    I_Push --> X_Fast
    I_TLS --> X_Fast
    I_LP --> X_Fast
    I_Stealth --> X_Fast
    X_Fast -- "复杂协议/签名" --> X_Wasm
    X_Fast -- "首次建源或规则失效" --> X_AI
    X_AI -- "验证通过后热更新 Recipe" --> X_Fast

    C_Sched --> Ingestion
    C_Vault --> Ingestion
    X_Fast --> C_DB
    X_Wasm --> C_DB
    C_DB --> C_Media
    C_DB --> D_Feed
    C_DB --> D_Smart
    D_Smart --> D_Feed
    C_DB --> D_API
```

---

## 三、五大核心子系统深度设计

### 3.1 子系统一：多通道非对称摄入矩阵（不止于爬网页）

在真正发起浏览器抓取之前，引擎优先尝试**零反爬、极低延迟的非爬虫通道**，将“能省则省”做到极致：

1. **Protocol-First 智能嗅探器（自动发现一切结构化入口）**
   - 当用户输入一个新闻站首页（如 `https://example-news.com`），引擎并非盲目抓首页 DOM，而是自动执行 **5 步探测流水线**：
     1. 探测隐藏的 `<link rel="alternate">` 原生 RSS / Atom / JSON Feed 及常见隐藏路径（`/feed`、`/rss.xml`、`/atom.xml`、`/feed.json`）。
     2. **探测 `robots.txt` 与 Google News Sitemap（大杀器）**：绝大多数全球主流新闻媒体与门户网站即便在网页端部署了严苛的 WAF，也必须向 Googlebot 暴露高实时性的 `news-sitemap.xml` 或按天分片的 `sitemap.xml`（天然包含标题、发布时间、URL、分类，且体积小、极少改版）。引擎对 Sitemap 做增量 Diff，即可直接生成超高稳定性的新闻源。
     3. **探测联邦与开放社交协议**：自动识别 **ActivityPub**（Mastodon、Ghost、WordPress、Flipboard、部分 Threads 账号）、**AT Protocol**（Bluesky 及各类桥接账号的原生 Firehose / PDS 接口）、oEmbed 与 `llms.txt`。
     4. **探测 HTML 内嵌水合数据与语义元数据**：直接正则/树解析 HTML 中的 `application/ld+json`（Schema.org `NewsArticle` / `ItemList`）、`__NEXT_DATA__`、`__NUXT__`、`window.__INITIAL_STATE__` 与 Next.js RSC Flight Payload。
2. **Push-Native 推送摄入（内置 Newsletter-to-RSS）**
   - **内置极简入站 SMTP 服务**（如 Go 编写的轻量 SMTP Receiver，内存占用 < 15MB，或支持轮询专用 IMAP 邮箱）：为每个订阅源动态分配专属收件箱（如 `sub_8f2a@in.your-rss.com`）。
   - 凡是提供邮件订阅的新闻媒体（NYT、FT、The Information、Substack、各类行业周报、个人博客），只需填一次该邮箱地址，**永不触发反爬、永不担心改版、自带全文与高清排版**，收到邮件即毫秒级转为标准 RSS 条目。
   - **统一 Push Ingest API**：暴露带鉴权的 `/api/v1/ingest/:source_id`，允许外部垂直生态适配器（如微信公众号专用桥接服务、Telegram Bot、iOS 快捷指令、本地浏览器扩展）将标准化 JSON 条目直接推送进核心库。

---

### 3.2 子系统二：L0–L5 渐进式抓取阶梯（Escalation Ladder）

对于必须主动抓取的站点，引擎为每个域名维护一份动态的 **站点能力画像（Site Profile）**，记录该站点所需的**最低成功层级**。绝不浪费算力，也绝不在遇到强防护时束手无策：

| 层级 | 技术方案 | 典型代表工具 | 单任务开销 | 解决的核心场景 |
| :--- | :--- | :--- | :--- | :--- |
| **L0** | 条件 HTTP + 协议/Sitemap/开放 API | Go `net/http` / Rust `reqwest` | < 5MB / < 200ms | 支持 `ETag`/`If-Modified-Since` 的原生源、Sitemap、开放 API、联邦协议 |
| **L1** | **浏览器级 TLS/HTTP2 指纹模拟** + 水合 JSON 提取 | Rust **`wreq`** (`rnet`) / Python **`curl_cffi`** / **`impit`** | ~10MB / 0.3–1s | 绕过基础 JA3/JA4 与 HTTP/2 帧检测；直接提取 Next.js/Nuxt 内嵌 JSON 与公开接口，**覆盖 60%–70% 现代新闻站** |
| **L2** | **超轻量无渲染 JS 引擎（无布局/无绘制）** | **`Lightpanda`**（Zig 编写，V8 + `html5ever` + CDP 兼容） | ~14MB/页 / 0.5–2s | 纯 CSR React/Vue/SPA 站点但无深度 Canvas/WebGL 风控，内存仅为 Chromium 的 **1/10**，小 VPS 利器 |
| **L3a** | **隐身 Chromium + 网络层 XHR/GraphQL 拦截** | **`Patchright`** 或 **`Zendriver`**（原生 CDP 补丁） | ~150–250MB / 3–8s | 强动态前端签名、需触发滚动/点击加载的 SPA；**核心技巧：拦截浏览器收到的原始 XHR/GraphQL JSON 响应而非解析 DOM** |
| **L3b** | **内核级 C++ 反指纹浏览器（按需冷启）** | **`Camoufox`**（源码级魔改 Firefox + Juggler 协议） | ~350–500MB / 5–12s | 严苛检测 Canvas/WebGL/AudioContext/字体/WebRTC 的高防站点（仅高配 VPS 或低并发槽位按需调用） |
| **L4** | **出口路由 + 凭据保险箱（BYOC）** | **Tailscale Exit Node**（住宅 IP）+ 商业代理池 + 加密 Cookie 库 | 视代理策略而定 | 解决数据中心 ASN 封禁与基础登录态；利用用户自有宽带或家庭小主机实现零月费住宅出口 |
| **L5** | **边缘协同与人机协作（Edge Relay & HITL）** | **自研浏览器扩展伴侣** / 桌面端 Agent（如未来接入本地客户端） | 0 VPS 渲染开销 | 终极围墙平台（强制真人登录态/验证码/App 私有流）；在真实浏览器上下文采集或刷新凭据后加密回传 VPS |

> [!TIP]
> **为什么强调“XHR/GraphQL 拦截优先于 DOM 解析”？**
> 当不得不启动 L3 浏览器时，很多传统方案仍在 `page.content()` 后写 CSS 选择器，这会导致两个问题：容易因前端样式重构失效，且丢失精确时间戳/作者 ID/高清原图链接。
> 现代引擎在打开页面时通过 CDP `Network.responseReceived` 监听所有 `application/json` 响应，自动识别包含“文章数组”的高熵 JSON 载荷。**后端 API 字段的稳定度远高于前端 CSS 类名**，且一次拦截就能拿到完整结构化元数据。

---

### 3.3 子系统三：AI 规则合成与自愈引擎（Compile-Once, Heal-with-AI）

这是**彻底击败 RSSHub“手写路由”模式**的核心杀手锏。如果每次抓网页都把整页丢给大模型提取，Token 费用高、延迟大且存在幻觉风险；因此我们采用 **“AI 编排规则 + 确定性高速运行 + 故障自动自愈”** 的双轨架构：

```mermaid
sequenceDiagram
    participant User as 用户 / 调度器
    participant Engine as 抓取与确定性提取引擎
    participant Validator as 规则验证与健康监测器
    participant AI as AI 规则合成器 (LLM)
    participant Store as Recipe 规则库与历史归档

    Note over User,Store: 场景 A：一键建源（任意陌生 URL 转 RSS）
    User->>Engine: 提交目标网页 URL (可选补充自然语言需求)
    Engine->>Engine: 按 L0→L3 获取 DOM 骨架(Pruned HTML) 与 XHR JSON 列表
    Engine->>AI: 发送精简 DOM 骨架 + 候选 JSON 样本 + 标准 Feed Schema
    AI-->>Engine: 生成声明式 Recipe (JSONPath 或 自适应 CSS + 字段映射规则)
    Engine->>Validator: 在沙箱中使用该 Recipe 试跑提取
    Validator->>Validator: 校验条数 > 0、URL 合法、标题非空、日期可解析
    alt 校验失败 (最多自纠 2 轮)
        Validator->>AI: 回传具体报错与样本差异，要求修正规则
    else 校验通过
        Validator->>Store: 固化 Recipe v1 (同时提取各字段多维 DOM 结构指纹)
        Store-->>User: 立即返回永久可用的标准 RSS 链接
    end

    Note over User,Store: 场景 B：日常巡检与网站改版自动自愈
    loop 95%+ 日常定时轮询 (零 Token 消耗)
        Engine->>Store: 加载已固化的 Recipe 与结构指纹
        Engine->>Engine: 确定性提取 (先查 JSONPath，再查 CSS，失配时触发结构指纹自动重定位)
        Engine->>Validator: 检查输出健康度
    end
    Validator-->>AI: 连续 2 次输出异常 / 结构指纹漂移超阈值，触发自动自愈
    AI-->>Validator: 对比新旧快照，生成 Recipe v2 并完成回归校验
    Validator->>Store: 热替换上线 Recipe v2 (保留 v1 可一键回滚)
```

#### 三大关键技术细节确保“低成本 + 高可靠”：
1. **自适应结构指纹重定位（借鉴 Scrapling 思想，AI 前的第一道防线）**：
   - 保存 Recipe 时，不仅记录 CSS/XPath，还为目标元素计算**结构特征签名**（标签类型、祖先路径权重、属性前缀、相邻节点模式、文本长度分布、链接密度）。
   - 当网站仅仅改了 CSS 哈希类名（如 `.card-title-3a1f` 变成 `.card-title-9b0c`），确定性引擎在毫秒内通过相似度打分自动重新定位元素，**甚至不需要调用 LLM**。
2. **LLM 仅看“脱水骨架”，Token 消耗降低 90%**：
   - 送入 LLM 合成规则前，先剔除 `<svg>`、`<style>`、`<script>`（除数据标签外）、广告节点与冗余重复列表项（相同结构的列表只保留前 3 项样本），将原本 500KB 的网页压缩到 3–8KB 的精简骨架或 XHR Schema，单次合成/自愈成本仅需不到 **\$0.001**（使用 DeepSeek / Gemini Flash / Qwen 等高性价比模型，亦支持本地 Ollama）。
3. **内置高质量全文提取管线（Full-Text Hydration）**：
   - 许多新闻网站列表页只有标题和 50 字摘要，点进详情页才有正文。核心引擎内置级联全文提取器：
     - **主引擎**：`Trafilatura`（Python）或 `rs-trafilatura`（Rust，F1 提取精度在公开基准中常年第一，原生提取作者/日期/评论/多语言元数据）+ **`Defuddle`**（Obsidian 团队开源的现代正文提取库，对代码块、数学公式、脚注、现代复杂排版的还原显著优于老旧的 Mozilla Readability）。
     - **兜底引擎**：`Readability` 启发式提取。
     - 支持在订阅配置中按需勾选 `full_text: true`，自动将摘要源升级为排版精美的全文 RSS。

---

### 3.4 子系统四：声明式 Recipe 规范 + WASM 插件沙箱

为了同时兼顾 **“90% 站点零代码快速配置”** 与 **“10% 复杂站点需要编程逻辑”**，系统摒弃 RSSHub 将海量 JS 路由硬编码在主仓库的做法，采用 **双层扩展体系**：

#### 1. 声明式 Recipe（YAML/JSON，可由 AI 生成或人工微调，热加载）
```yaml
id: example-tech-news
version: 3
match:
  url: "https://example-news.com/ai"
fetch:
  min_level: L1                 # L0/L1/L2/L3a/L3b
  tls_profile: "chrome_131"
  egress: "direct"              # direct | residential_tailscale | proxy_pool
  poll_interval: "adaptive"     # 自动在 10m ~ 6h 间动态退避
extract:
  strategy: "hydration_json"    # hydration_json | xhr_intercept | adaptive_dom
  source: "__NEXT_DATA__"
  items_path: "$.props.pageProps.initialArticles[*]"
  fields:
    id: "$.id"
    title: "$.headline"
    link:
      path: "$.slug"
      template: "https://example-news.com/articles/{{value}}"
    published_at: "$.publishedAt"
    author: "$.authors[0].name"
    summary: "$.excerpt"
enrich:
  full_text: true
  extractor: "trafilatura+defuddle"
  proxy_media: true             # 自动反代防盗链图片
health:
  min_items: 3
  auto_heal: true               # 连续失败自动触发 AI 自愈
```

#### 2. WebAssembly（WASM）安全插件沙箱（针对高难站点）
- 针对确实需要编写代码（例如定制加密签名、特殊翻页状态机、专有 API 协议转换）的复杂站点，采用 **Wasmtime / Extism** 运行时加载独立的 `.wasm` 插件。
- **核心优势**：
  - **语言无关**：开发者可用 Rust、Go (TinyGo)、TypeScript/AssemblyScript 编写插件。
  - **零信任安全隔离**：插件无宿主机磁盘与任意网络访问权限，所有 HTTP 请求必须经宿主提供的 `host_fetch()` 能力函数发出（受统一限速、代理与凭据管理约束），同时具备严格的 **内存配额（StoreLimits）与 CPU Fuel 执行超时熔断**，绝不会因单个插件死循环或正则回溯拖垮整个 VPS。
  - **远程 Rule Registry 热同步**：可像订阅广告拦截规则一样订阅社区维护的 Recipe + WASM 规则源，自动热更新，无需重新拉取构建整个 Docker 镜像。
  - **平滑兼容层**：可选挂载一个只读的 **RSSHub Legacy Bridge** 适配器，在迁移初期直接把现有还能用的 RSSHub 路由当成上游之一接入统一持久化与全文清洗管线。

---

### 3.5 子系统五：VPS 中心 + 边缘协同架构（突破强围墙与机房 IP 诅咒）

面对 2026 年最棘手的 **“机房 IP 秒封”** 与 **“强制登录墙/人机校验”**，这是把能力拉升到远超纯 VPS 方案的关键一招：

1. **零月费住宅出口（Tailscale / WireGuard Exit Node）**
   - 商业住宅代理按 GB 收费且 IP 往往已被黑产污染。
   - 在架构中内置代理路由规则：用户只需在自己的家庭宽带（如家中软路由、NAS、树莓派、或日常开机的 Mac/PC）安装 Tailscale 并开启 Exit Node，VPS 通过加密 WireGuard 隧道按域名将**极少数被封 ASN 的请求**路由至自家真实住宅 IP（其余 90% 普通站点直连 VPS），**零代理月费、极高 IP 信誉度、全程端到端加密**。
2. **边缘浏览器伴侣（Edge Companion Extension — Solve-Once & Push）**
   - 绝不在 VPS 上徒劳对抗验证码或硬破解 App 私有风控。
   - 提供一个极轻量的 Chrome/Safari/Firefox 伴侣插件，通过加密 WebSocket / REST 与你的 VPS 核心通信，承担两种可选能力：
     - **模式 A（会话接力 / BYOC）**：用户在自己浏览器中正常登录一次目标网站，一键将加密后的 Session Cookie 同步至 VPS 加密保险箱（AES-256-GCM）；当 VPS 检测到凭据过期或触发人机验证时，向用户发送一条通知（Telegram / Webhook / 客户端红点），用户本地点一下即恢复（HITL）。
     - **模式 B（边缘静默采集）**：对于连 Cookie 异地复用都会触发风控的极端平台（如严格绑定设备指纹和 IP 的社交媒体），由用户日常开机时的浏览器扩展在后台按极低频率读取页面/拦截接口，并将结构化条目直接推送给 VPS 的 Push Ingest API。**VPS 负责存储、去重、全文清洗并输出永不断线的 RSS 链接。**

---

### 3.6 异步状态机、存储内核与防盗链媒体代理

- **读写彻底分离**：阅读器拉取 `/feeds/:slug.xml` 或 `.json` 时，**永远直接读取本地数据库/缓存（< 10ms 响应）**，永不阻塞等待上游抓取。
- **智能自适应调度器**：
  - **条件请求优先**：自动持久化并发送 `ETag` 与 `If-Modified-Since`，未更新直接返回 `304`，极大降低带宽与风控风险。
  - **动态频率退避（Adaptive Backoff）**：统计每个源的更新间隔中位数——高频新闻站自动保持 5–15 分钟级轮询；低频博客自动放缓至 6–24 小时；每次触发附带 ±20% 随机抖动（Jitter），消除机械化定时特征。
  - **域名级隔离限速与熔断**：按目标根域名建立令牌桶（如每域名并发 ≤ 1、间隔 ≥ 3s），遇 `429`/`403` 自动指数退避并触发升级阶梯或人工告警，防止连坐封禁。
- **防盗链媒体代理与本地归档**：
  - 微信公众号、微博、小红书、知乎、Twitter 等平台的图片普遍带有严苛的 `Referer` 校验或几小时后过期的防盗链签名，直接放进 RSS 会导致阅读器里全篇裂图。
  - 引擎内置带 HMAC 签名的轻量图片代理 `/media/:sig/:hash`（防外部盗刷），并在入库时自动将外链重写为代理地址，可选将核心图片以 WebP 压缩落盘至本地 LRU 缓存或自建对象存储（R2 / MinIO），保证任何阅读器都能流畅看图。

---

## 四、全网主流平台分类作战矩阵（诚实的能力边界与最优路径）

一个工程上严肃的架构，必须清晰区分“不同平台该用什么武器”，而不是幻想单一爬虫通吃全网：

| 平台梯队 | 代表平台 | 推荐首选通道 | 兜底/增强方案 | 纯 VPS 稳定度评估 |
| :--- | :--- | :--- | :--- | :--- |
| **T1：开放新闻、媒体与博客** | BBC、Reuters、TechCrunch、The Verge、虎嗅、36氪、少数派、Substack、个人博客、GitHub | **L0**（News Sitemap / Native Feed）+ **Push**（Newsletter SMTP）+ **L1**（TLS 模拟 + `__NEXT_DATA__` / JSON-LD） | AI 自动生成 Recipe + Trafilatura/Defuddle 全文补全 | **极高（95%+）**，1C1G VPS 即可轻松应对 |
| **T2：强 SPA 与中等 WAF 站点** | 财新/彭博公开页、各类金融快讯、现代 Next.js/Vue 资讯站、B站、YouTube、Reddit | **L1** 隐藏 API / 水合数据 + **L2**（Lightpanda 无渲染 JS） | **L3a**（Patchright 拦截 XHR JSON）+ AI 自愈 | **高（85%–90%）**，2C4G VPS 表现稳定 |
| **T3：强风控与登录墙社交平台** | X (Twitter)、Instagram、Threads、知乎、小红书、LinkedIn | 优先开放联邦/替代协议（如 Bluesky ATProto、Threads ActivityPub）+ **L4**（BYOC 凭据 + Tailscale 住宅出口） | **L5**（浏览器伴侣扩展边缘采集/推送）或接入合规第三方数据源 | **纯机房 IP 低（易封）**；结合 **L4 住宅出口 / L5 边缘伴侣可达高稳定（85%+）** |
| **T4：重度封闭移动 App 生态** | 微信公众号、抖音、快手、知识星球 | **Push Ingest API + 独立垂直适配器**（如公众号可外挂类 WeWe-RSS / We-MP-RSS 协议链路，或桌面/移动端收藏转发插件） | 本地设备辅助采集 + 媒体防盗链落盘 | **不建议在主核心内硬编码破解**，必须解耦为独立可插拔 Connector |

---

## 五、技术栈选型与“任意 VPS”分级部署方案

### 5.1 推荐技术栈（务实最优解：Go 控制面 + Python 抓取/AI 执行面）

综合 2026 年的开源生态成熟度与低配 VPS 内存表现，推荐采用 **“双层清晰解耦”** 而非强行单语言妥协：

| 模块 | 推荐技术栈 | 选型理由 |
| :--- | :--- | :--- |
| **核心控制面 & API/Feed 网关** | **Go**（`Chi`/`Echo` + `tsnet` + 内置 `go-smtp` + `Extism` WASM Host）<br>*(备选：Rust `Axum` + `wreq` + `rs-trafilatura` + `Wasmtime`)* | 单二进制部署、极低常驻内存（~20–40MB）、高并发调度与媒体反代极其稳健；且 Go 拥有最成熟的 **Tailscale `tsnet` 嵌入式库**与轻量 SMTP 库，极易实现零配置住宅隧道与 Newsletter 收信。 |
| **高级抓取与 AI 提取 Worker** | **Python 3.12+**（FastAPI/异步队列 Worker + **`curl_cffi`** + **`Scrapling`** + **`Patchright`** + **`Camoufox`** + **`Trafilatura`** + **`Instructor`**） | 2026 年最顶尖的反检测浏览器（Camoufox/Patchright/Zendriver）、自适应结构指纹解析（Scrapling）、正文抽取（Trafilatura）与结构化 LLM 生态（Instructor/LiteLLM）几乎全部首发并成熟于 Python。 |
| **轻量 JS 渲染 Sidecar** | **`Lightpanda`**（Zig 单二进制，暴露 CDP 端口） | ~12MB 体积、零图形依赖、内存仅为 Chromium 的 1/10，在 L1 与 L3 之间填补最关键的性能空白。 |
| **数据库与队列** | 默认 **SQLite（WAL 模式 + FTS5 全文检索）**；高并发可选 **PostgreSQL + Redis Streams** | 单机 VPS 零运维、单文件备份即迁移；SQLite WAL 轻松支撑数千个 Feed 的个人/小团队并发读写。 |
| **管理面板（Web UI）** | 轻量 SPA（Vue 3 / SvelteKit / React + Tailwind），编译为静态资产直接内嵌进 Go 二进制 | 可视化“丢入 URL 一键 AI 建源”、实时查看 L0–L5 抓取日志、可视化修正 Recipe、管理凭据保险箱与健康看板。 |

> [!NOTE]
> **如果你希望极简单一语言研发**：
> - **纯 Python 路线**（FastAPI + SQLite + APScheduler/TaskIQ + Scrapling + Lightpanda/Patchright + Trafilatura）：最快出 MVP（2–3 周可跑通核心闭环），缺点是常驻基础内存略高于 Go（约 80–120MB），但对 2C2G 以上 VPS 完全可接受。
> - **纯 Rust 路线**（Axum + Tokio + `wreq` + `rs-trafilatura` + SQLite + Lightpanda/CDP）：极致内存与性能，但编写复杂反检测与 AI 胶水代码的迭代速度较慢。

### 5.2 面向“任意 VPS”的 Docker Compose Profiles 分级部署

通过 Docker Compose Profiles，同一套代码与镜像配置可根据手头 VPS 硬件规格自由裁剪，杜绝小机器跑不动的问题：

| 部署档位 | 适用 VPS 规格 | 启用组件 | 预估常驻内存 | 能力覆盖 |
| :--- | :--- | :--- | :--- | :--- |
| **`lite`（轻量版）** | **1C1G ~ 1C2G**（\$3–\$5/月入门机） | Core 控制面 + SQLite + L0 协议/Sitemap + Newsletter SMTP + L1 TLS 模拟 + Push API（边缘接收）+ AI 自愈（调用远程 LLM API） | **60 – 150 MB** | 覆盖全部 T1 源、全部 Newsletter、大部分 SSR 站点及边缘协同推送的 T3/T4 源 |
| **`standard`（标准甜点版，推荐）** | **2C4G**（最常见个人 VPS） | `lite` 全部能力 + **Lightpanda Sidecar** + **Python Worker**（Scrapling + 按需冷启单槽位 Patchright）+ 媒体代理缓存 | **250 – 800 MB**（峰值 < 1.5GB） | 覆盖 **90%+** 现代新闻门户、SPA 社区、中等防护站点与全自动 AI 自愈 |
| **`stealth`（全能力隐身版）** | **4C8G+** 或主从分布式节点 | `standard` 全部能力 + **Camoufox 隐身池** + PostgreSQL + Redis + 多区域 Tailscale/代理路由 | **1.5 – 4 GB** | 应对重度浏览器指纹检测与较高并发的团队级信息流聚合 |

#### VPS 稳定运行的 4 条防 OOM 铁律
1. **容器硬限额**：所有浏览器 Worker 必须通过 `mem_limit` 与 `--shm-size=512m` 隔离，防止单个内存泄漏页面拖死宿主机。
2. **资源拦截瘦身**：浏览器模式默认通过 CDP 拦截并丢弃 `image`、`media`、`font`、`stylesheet`（非视觉提取时）及常见统计广告脚本，内存和流量直降 60%+。
3. **有限生命周期回收（Recycle-after-N）**：每个浏览器进程执行满 20–50 次任务或空闲超过 3 分钟即自动销毁重建，彻底根治 Chromium/Firefox 长期运行的内存缓慢膨胀。
4. **严格槽位信号量（Semaphore）**：在 2C4G VPS 上强制限制 L3 浏览器并发槽位 `MAX_BROWSER_CONCURRENCY=1` 或 `2`，其余任务排队等候，确保系统 7×24 小时稳如磐石。

---

## 六、分阶段研发落地路线图（建议）

为了避免架构过度膨胀导致开发周期失控，建议按 **3 个清晰里程碑** 迭代推进：

### Phase 1：MVP 核心闭环（2–3 周）—— 先把“比 RSSHub 好用 10 倍”的底座跑通
- 实现持久化存储（SQLite WAL）、后台自适应调度器、标准 RSS 2.0 / Atom / JSON Feed 端点与 OPML 导出。
- 打通 **L0（原生 Feed + News Sitemap 嗅探）+ L1（`curl_cffi`/`wreq` TLS 模拟 + 内嵌 JSON/JSON-LD 提取）+ 全文提取（Trafilatura/Defuddle）**。
- 实现 **声明式 Recipe YAML 引擎 + AI 一键建源与验证闭环**（丢进任意陌生新闻/博客 URL，30 秒内生成永久可用、可自愈的 RSS）。
- 打包单机 `docker-compose.yml`（支持 `lite` 档），在 1C2G VPS 上验证稳定运行。

### Phase 2：突破现代 SPA、Newsletter 与防盗链（3–4 周）
- 接入 **Lightpanda（L2）** 与 **Patchright XHR 拦截（L3a）**，结合 **Scrapling 自适应结构指纹**，攻克 React/Vue/Next.js SPA 站点。
- 落地 **内置 Newsletter-to-RSS（SMTP/IMAP）** 与 **防盗链媒体代理缓存**。
- 上线轻量 Web 管理后台：站点健康监控看板、Recipe 在线调试器、自动自愈日志与一键回滚。

### Phase 3：突破强围墙花园与插件生态（持续演进）
- 实现 **Tailscale Exit Node 住宅出口路由** 与 **BYOC 加密凭据保险箱**。
- 开发轻量 **浏览器伴侣扩展（Edge Companion Relay）** 与标准化 **Push Ingest API**，解决 X、小红书、知乎、微信等强登录墙生态。
- 引入 **WASM 插件沙箱（Extism）**、公共 Recipe 规则订阅源，以及可选的 **AI 智能二次过滤/摘要/翻译虚拟 Feed** 与 **MCP Server 接口**。

---

## 七、合规与工程可持续性底线

1. **私有化自托管定位**：架构原生按“个人/小团队私有信息聚合中心”设计，通过温和的自适应轮询、严格域名限速与条件请求（`304`），将对目标站点的服务器压力降到等同甚至低于普通真人浏览。
2. **尊重访问边界**：面向登录墙内容仅采用 **BYOC（用户自有合法账号/已订阅邮件）** 与 **人工触发的会话刷新（HITL）**，不集成恶意破解付费墙或自动化打码模块，确保项目本身在技术与法律层面长期可持续维护。
3. **凭据零泄漏**：所有同步至 VPS 的 Cookie、Token、代理密码均采用服务端主密钥（环境变量/KMS）进行 `AES-256-GCM` 静态加密存储，日志自动脱敏，API 默认开启鉴权保护。
