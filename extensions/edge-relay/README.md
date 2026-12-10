# RSSBar Edge Companion Relay (L5)

面向强登录墙、强风控或绑定设备指纹的网站（如 X / Twitter、小红书、知乎、付费专栏等），通过你日常上网的真实浏览器上下文完成采集，并加密同步到部署在 VPS 上的 **RSSBar Core**。

## 安装方法（Chrome / Edge / Brave / Arc）

1. 打开浏览器扩展页 `chrome://extensions/`
2. 打开右上角 **开发者模式（Developer mode）**
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择本目录 `extensions/edge-relay/`
4. 点击扩展图标，填写你的 VPS 地址（如 `https://rss.yourdomain.com`）与 Admin / Push Token

## 两种工作模式

- **模式 A（BYOC 凭据同步）**：在当前标签页登录目标网站后，一键将 Cookie 加密同步至 VPS 的 `AES-256-GCM` 凭据保险箱，供 VPS 的 L1–L3 抓取器复用。
- **模式 B（边缘采集推送）**：在 RSSBar Web 控制台先创建一个 `Push 源` 获得 `Source ID` 与 `Push Token`，在目标页面点击按钮即可将提取到的文章列表直接推送到 VPS，生成永久标准 RSS 链接。
