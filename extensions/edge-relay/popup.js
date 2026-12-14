const $ = (id) => document.getElementById(id);

chrome.storage.local.get(["vpsUrl", "token", "sourceId"], (cfg) => {
  if (cfg.vpsUrl) $("vps-url").value = cfg.vpsUrl;
  if (cfg.token) $("token").value = cfg.token;
  if (cfg.sourceId) $("source-id").value = cfg.sourceId;
});

function detectPlatform(urlStr) {
  try {
    const u = new URL(urlStr);
    const h = u.hostname.toLowerCase();
    if (h === "x.com" || h.endsWith(".x.com") || h === "twitter.com" || h.endsWith(".twitter.com")) {
      return { id: "x", label: "X (Twitter)", domain: "x.com", requiredCookies: ["auth_token", "ct0"] };
    }
    if (h.endsWith("xiaohongshu.com")) {
      return { id: "xiaohongshu", label: "小红书", domain: "xiaohongshu.com", requiredCookies: ["web_session", "a1"] };
    }
    if (h === "zhihu.com" || h.endsWith(".zhihu.com")) {
      return { id: "zhihu", label: "知乎", domain: "zhihu.com", requiredCookies: ["z_c0"] };
    }
    if (h === "mp.weixin.qq.com") {
      const isArticle = u.pathname.startsWith("/s");
      return {
        id: isArticle ? "wechat_article" : "wechat_mp",
        label: isArticle ? "微信文章" : "微信公众平台",
        domain: "mp.weixin.qq.com",
        requiredCookies: [],
      };
    }
    return { id: "generic", label: h, domain: h, requiredCookies: [] };
  } catch {
    return { id: "generic", label: "未知页面", domain: "", requiredCookies: [] };
  }
}

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (tab && tab.url) {
    const p = detectPlatform(tab.url);
    $("plat-badge").textContent = p.label;
  }
});

function saveConfig() {
  const vpsUrl = $("vps-url").value.trim().replace(/\/+$/, "");
  const token = $("token").value.trim();
  const sourceId = $("source-id").value.trim();
  chrome.storage.local.set({ vpsUrl, token, sourceId });
  return { vpsUrl, token, sourceId };
}

function validateVpsUrl(vpsUrl) {
  if (!vpsUrl) return "请先填写 VPS Core HTTPS 地址（例如 https://rss.yourdomain.com）";
  try {
    const u = new URL(vpsUrl);
    const isLocal = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol !== "https:" && !isLocal) {
      return "安全拦截：为防止 Cookie 和 Token 明文泄漏，远程 VPS 仅允许使用 https:// 地址！";
    }
    return "";
  } catch {
    return "VPS Core URL 格式无效，请填写完整的 https:// 域名";
  }
}

// Mode A: Platform-smart Cookie + Token sync to VPS AES-256-GCM Credential Vault
$("btn-sync-cookie").addEventListener("click", async () => {
  const { vpsUrl, token } = saveConfig();
  const urlErr = validateVpsUrl(vpsUrl);
  if (urlErr) return ($("status").textContent = urlErr);
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const u = new URL(tab.url);
    const plat = detectPlatform(tab.url);
    let cookies = await chrome.cookies.getAll({ url: tab.url });
    // X (Twitter) may split auth_token/ct0 across x.com and twitter.com; merge both cleanly!
    if (plat.id === "x") {
      const [cX, cTw] = await Promise.all([
        chrome.cookies.getAll({ domain: "x.com" }),
        chrome.cookies.getAll({ domain: "twitter.com" }),
      ]);
      const merged = new Map();
      for (const c of [...cTw, ...cookies, ...cX]) {
        merged.set(c.name, c);
      }
      cookies = Array.from(merged.values());
    }
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const cookieNames = new Set(cookies.map((c) => c.name));

    const headers = {};
    let extraNote = "";
    // WeChat MP backend: auto-extract `?token=XXXX` from active admin tab URL!
    if (plat.id === "wechat_mp") {
      const wxToken = u.searchParams.get("token");
      if (!wxToken) {
        $("status").textContent = "未在当前 URL 检测到 token 参数：请先登录 mp.weixin.qq.com 进入后台首页后再点击同步！";
        return;
      }
      headers["X-WeChat-Token"] = wxToken;
      extraNote = ` + X-WeChat-Token(${wxToken.slice(0, 6)}…)`;
    }

    const missing = plat.requiredCookies.filter((k) => !cookieNames.has(k));
    if (missing.length > 0) {
      extraNote += `（提示：未检测到关键 Cookie: ${missing.join(", ")}，请确认已登录）`;
    }

    const res = await fetch(`${vpsUrl}/api/v1/credentials`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        domain: plat.domain,
        label: `Edge Relay · ${plat.label} (${new Date().toLocaleDateString()})`,
        cookies: cookieHeader,
        headers,
        merge_existing: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    const revived = data.revived_sources ? `，已自动唤醒 ${data.revived_sources} 个暂停源` : "";
    $("status").textContent = `已加密同步 ${plat.domain} (${cookies.length} 条 Cookie${extraNote})${revived}！`;
  } catch (err) {
    $("status").textContent = `同步失败: ${err.message}`;
  }
});

// Mode B: Platform-smart deep DOM extraction directly from real authenticated browser tab
$("btn-push-page").addEventListener("click", async () => {
  const { vpsUrl, token, sourceId } = saveConfig();
  const urlErr = validateVpsUrl(vpsUrl);
  if (urlErr) return ($("status").textContent = urlErr);
  if (!sourceId) return ($("status").textContent = "请先在 Web 控制台创建 Push 源并填入 Source ID");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const plat = detectPlatform(tab.url);

    const [{ result: items }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [plat.id],
      func: (platformId) => {
        const escHtml = (s) =>
          String(s ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
        const seen = new Set();
        const out = [];

        // 1. X (Twitter) dedicated Tweet card extractor
        if (platformId === "x") {
          document.querySelectorAll('article[data-testid="tweet"]').forEach((art) => {
            const textEl = art.querySelector('[data-testid="tweetText"]');
            const timeEl = art.querySelector("time");
            const linkEl = timeEl ? timeEl.closest("a") : art.querySelector('a[href*="/status/"]');
            if (!linkEl || !linkEl.href || seen.has(linkEl.href)) return;
            seen.add(linkEl.href);
            const text = (textEl ? textEl.innerText : "").trim();
            const userEl = art.querySelector('[data-testid="User-Name"]');
            const author = userEl ? userEl.innerText.split("\n")[0].trim() : "";
            const imgs = Array.from(art.querySelectorAll('img[src*="pbs.twimg.com/media"]')).map((i) => i.src);
            const htmlParts = [`<p>${escHtml(text).replace(/\n/g, "<br/>")}</p>`];
            imgs.forEach((src) => htmlParts.push(`<p><img src="${escHtml(src)}" /></p>`));
            const title = (author ? `${author}: ` : "") + (text.replace(/\s+/g, " ").slice(0, 90) || "[Tweet]");
            out.push({
              guid: linkEl.href,
              canonical_url: linkEl.href,
              title,
              author,
              summary: text,
              content_html: htmlParts.join("\n"),
              content_text: text,
              image_url: imgs[0] || "",
              published_at: timeEl ? timeEl.getAttribute("datetime") || "" : "",
            });
          });
          return out.slice(0, 30);
        }

        // 2. Xiaohongshu dedicated Note card extractor (preserves xsec_token links!)
        if (platformId === "xiaohongshu") {
          document.querySelectorAll("section.note-item").forEach((sec) => {
            const a = sec.querySelector('a.cover[href], a[href*="/explore/"], a[href*="/search_result/"]');
            if (!a || !a.href || seen.has(a.href)) return;
            seen.add(a.href);
            const titleEl = sec.querySelector(".title, a.title span");
            const authorEl = sec.querySelector(".author .name, .name");
            const imgEl = sec.querySelector("img");
            const title = (titleEl ? titleEl.textContent : a.textContent || "").replace(/\s+/g, " ").trim();
            if (!title) return;
            const author = (authorEl ? authorEl.textContent : "").trim();
            const img = imgEl ? imgEl.src || imgEl.getAttribute("data-src") || "" : "";
            out.push({
              canonical_url: a.href,
              title,
              author,
              summary: author ? `小红书 · ${author}` : title,
              content_html: `<p>${escHtml(title)}</p>${img ? `<p><img src="${escHtml(img)}" /></p>` : ""}`,
              content_text: title,
              image_url: img,
            });
          });
          return out.slice(0, 30);
        }

        // 3. WeChat Article full-text extractor (`#js_content` + `data-src` -> `src`)
        if (platformId === "wechat_article") {
          const contentEl = document.getElementById("js_content");
          if (contentEl) {
            const clone = contentEl.cloneNode(true);
            clone.removeAttribute("style");
            clone.querySelectorAll("img[data-src]").forEach((img) => {
              img.setAttribute("src", img.getAttribute("data-src"));
              img.removeAttribute("data-src");
            });
            const title = (document.getElementById("activity-name")?.textContent || document.title || "").trim();
            const author = (document.getElementById("js_name")?.textContent || "").trim();
            const txt = (clone.textContent || "").replace(/\s+/g, " ").trim();
            out.push({
              guid: window.location.href,
              canonical_url: window.location.href,
              title,
              author,
              summary: txt.slice(0, 240),
              content_html: clone.innerHTML,
              content_text: txt,
            });
            return out;
          }
        }

        // 4. Zhihu dedicated ContentItem extractor
        if (platformId === "zhihu") {
          document.querySelectorAll(".ContentItem, .List-item").forEach((el) => {
            const a = el.querySelector("h2 a[href], .ContentItem-title a[href]");
            if (!a || !a.href || seen.has(a.href)) return;
            seen.add(a.href);
            const title = (a.textContent || "").replace(/\s+/g, " ").trim();
            const rich = el.querySelector(".RichText, .RichContent-inner");
            const author = (el.querySelector(".AuthorInfo-name")?.textContent || "").trim();
            const txt = (rich ? rich.textContent : "").replace(/\s+/g, " ").trim();
            if (title.length < 4) return;
            out.push({
              canonical_url: a.href,
              title,
              author,
              summary: txt.slice(0, 240),
              content_html: rich ? rich.innerHTML : `<p>${title}</p>`,
              content_text: txt || title,
            });
          });
          if (out.length > 0) return out.slice(0, 30);
        }

        // 5. Generic fallback extractor
        document.querySelectorAll("article, [role='article'], main a[href]").forEach((el) => {
          const a = el.tagName === "A" ? el : el.querySelector("a[href]");
          if (!a || !a.href || a.href.startsWith("javascript:")) return;
          const h = el.querySelector("h1, h2, h3, h4") || a;
          const title = (h.textContent || "").replace(/\s+/g, " ").trim();
          if (title.length < 8 || seen.has(a.href)) return;
          seen.add(a.href);
          const p = el.querySelector("p");
          out.push({
            canonical_url: a.href,
            title: title.slice(0, 200),
            summary: p ? (p.textContent || "").trim().slice(0, 300) : "",
          });
        });
        return out.slice(0, 30);
      },
    });

    const res = await fetch(`${vpsUrl}/api/v1/ingest/${encodeURIComponent(sourceId)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ items: items || [] }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    $("status").textContent = `[${plat.label}] 推送成功！采集 ${data.items_received} 条，新增入库 ${data.items_inserted} 条。`;
  } catch (err) {
    $("status").textContent = `推送失败: ${err.message}`;
  }
});
