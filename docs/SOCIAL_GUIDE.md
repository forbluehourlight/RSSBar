# 优化订阅平台接入指南（X · 微信公众号 · 小红书 · 知乎 · Bluesky）

RSSBar 在控制面板的 **「优化订阅」** 板块针对主流内容平台的登录墙、动态签名、机房 IP 限流与图片防盗链，构建了 **多通道专属优化适配器 + AES-256-GCM 凭据加密 + Tailscale 住宅出口 + 过期自动告警唤醒 + 浏览器伴侣扩展** 完整闭环。

---

## 一、平台能力矩阵与推荐路径

| 平台 | 推荐稳定路径 | 是否需要登录态 | 防盗链图片代理 |
| :--- | :--- | :--- | :--- |
| **微信公众号** | 个人公众号后台 `mp.weixin.qq.com` 凭据（`searchbiz` + `appmsgpublish` + `#js_content` 全文 `data-src` 重写）或外挂 WeWe-RSS | 是（Cookie + `X-WeChat-Token`，浏览器扩展一键同步） | 自动注入 `Referer: https://mp.weixin.qq.com/` 解决 `mmbiz.qpic.cn` 裂图 |
| **知乎** | 专栏/用户 API v4 + 热榜 API v3 + SSR `#js-initialData` 兜底 | 专栏部分公开；个人主页/热榜推荐同步 `z_c0` Cookie | 自动注入 `Referer: https://www.zhihu.com/` 解决 `zhimg.com` |
| **小红书** | L1 SSR `window.__INITIAL_STATE__`（自动保留有效 `xsec_token` 链接）+ L3 Patchright XHR 拦截 + L5 边缘扩展 | 是（`web_session` + `a1` Cookie，强烈建议搭配住宅出口或 L5 边缘推送） | 自动注入 `Referer: https://www.xiaohongshu.com/` 解决 `xhscdn.com` |
| **X (Twitter)** | **8 层多通道容灾引擎**：官方 API v2 → TwitterAPI.io → **L1 低内存登录态直连 GraphQL（动态 QueryID 自动发现）** → 多实例自建 Bridge 容灾池 → **零登录双路 Syndication（User-ID 高速通道 + 公开 X List 实时流 + Snowflake 真实时间排序 + FxTwitter 长文/X Articles/视频补全）** → L3 隐身浏览器 XHR 拦截 → 边缘伴侣 | **支持零登录**（公开 List / User-ID 通道 / 单条推文）；同步 `auth_token`+`ct0` 可开启 L1 低内存直连与关键词搜索 | 自动注入 `Referer: https://x.com/` 解决 `twimg.com` 并支持 MP4 视频直链 |
| **Bluesky** | 官方开放 AT Protocol AppView（`public.api.bsky.app`） | **否（零登录、永不封禁）** | 支持媒体缓存反代 |

---

## 二、快速上手三步曲

### Step 1：加载 L5 浏览器伴侣扩展（一键托管 Cookie & Token）
1. 在 Chrome / Edge / Brave 打开 `chrome://extensions/` → 开启「开发者模式」→ 加载已解压扩展 `extensions/edge-relay/`。
2. 点击扩展图标，填写你的 VPS 地址（如 `https://rss.yourdomain.com`）与 `RSSBAR_ADMIN_TOKEN`。
3. 分别登录以下任意平台后点击 **「模式 A：智能同步登录态 Cookie/Token」**：
   - **微信公众号**：登录 https://mp.weixin.qq.com 进入后台首页（URL 含 `?token=...`）→ 点击模式 A，扩展会自动抓取 Cookie **与** `X-WeChat-Token` 并加密上传至 VPS 保险箱。
   - **知乎**：登录 https://www.zhihu.com → 点击模式 A（自动校验 `z_c0`）。
   - **小红书**：登录 https://www.xiaohongshu.com → 点击模式 A（自动校验 `web_session` 与 `a1`）。
   - **X (Twitter)**：登录 https://x.com → 点击模式 A（自动校验 `auth_token` 与 `ct0`）。

> 也可以在任意已登录页面（如 X 时间线、小红书主页、微信单篇文章页）直接点 **「模式 B：专属解析当前页并推送 RSS」**，零 VPS IP 风险直接推送入库。

### Step 2：启用零月费住宅出口（可选，强烈推荐用于 X / 小红书）
VPS 机房 IP（AWS/DO/Hetzner/阿里云等）常被小红书和 X 直接风控。利用家中宽带（软路由 / NAS / 日常开机的 Mac）开启 Tailscale Exit Node：

1. 在家中设备运行 `tailscale up --advertise-exit-node` 并在 Tailscale 控制台批准 Exit Node。
2. 在 VPS `.env` 中填入：
   ```env
   TS_AUTHKEY=tskey-auth-xxxxxxxx
   TS_EXIT_NODE=100.x.y.z
   DEFAULT_RESIDENTIAL_PROXY=socks5://tailscale:1055
   ```
3. 启动 Tailscale Sidecar：
   ```bash
   docker compose --profile tailscale up -d
   ```
4. 在 Web 控制台「订阅源设置」中，仅对需要住宅 IP 的源将出口设为 `residential`（其余普通新闻源保持 `direct` 直连 VPS，不消耗家庭宽带上行）。

### Step 3：配置 HITL 登录态过期告警 & 自动唤醒
在 `.env` 配置 Webhook 地址（兼容 Discord、Slack、飞书、钉钉、Bark、n8n）：
```env
RSSBAR_ALERT_WEBHOOK_URL=https://discord.com/api/webhooks/xxx
```
- 一旦某平台 Cookie/Token 过期，RSSBar 会立即标记该源为 `auth_expired` 并**自动暂停无效轮询**（防止高频撞墙封号），同时向你推送一条告警消息（6 小时防打扰冷却）。
- 你只需在本地浏览器点击一次扩展「模式 A」重新同步 Cookie，服务端会**自动唤醒该域名下全部暂停源并立即补抓**！
