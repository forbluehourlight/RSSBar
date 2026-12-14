(() => {
  const state = {
    token: localStorage.getItem("rssbar_admin_token") || "",
    publicURL: window.location.origin,
    lastHealth: null,
    lastStats: null,
    lastDiscover: null,
    lastXPreview: null,
    activeSocialPlat: localStorage.getItem("rssbar_active_social_plat") || "x",
    socialPlatforms: [],
    xMode: "profile",
    vaultPlat: "x.com",
    sources: [],
    sourceFilter: "all",
    sourceQuery: "",
    translators: [],
    trProvider: "llm",
    trSourceFilter: "all",
    trSourceQuery: "",
    rssImportMode: "single",
    rssProbe: null,
    rssTrMode: "bilingual",
    rssBatchTrMode: "bilingual",
    rssBatchParsed: [],
    logs: [],
    logFilter: "all",
    authModalOpen: false,
    translatingSourceIds: new Set(),
  };

  const $ = (id) => document.getElementById(id);

  function debounce(fn, wait = 120) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }

  // ============================================================================
  // Theme Switcher (Daylight Liquid Glass <-> Obsidian Liquid Glass)
  // ============================================================================
  function applyTheme(theme) {
    const t = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.style.colorScheme = t;
    localStorage.setItem("rssbar_theme", t);
    const icon = $("theme-icon");
    if (icon) {
      icon.innerHTML =
        t === "dark"
          ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
          : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }
  }
  const savedTheme = localStorage.getItem("rssbar_theme");
  applyTheme(savedTheme || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  if ($("btn-theme")) {
    $("btn-theme").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme");
      applyTheme(cur === "dark" ? "light" : "dark");
    });
  }

  // ============================================================================
  // Core Helpers: Toast, Escaping, Safe HTML Sanitizer, Relative Time, API
  // ============================================================================
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), 3400);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeHref(url) {
    const u = String(url || "").replace(/[\u0000-\u0020\u007f]+/g, "").trim();
    if (/^https?:\/\//i.test(u) || (u.startsWith("/") && !u.startsWith("//"))) return u;
    return "#";
  }

  function safeMediaURL(url) {
    const u = String(url || "").replace(/[\u0000-\u0020\u007f]+/g, "").trim();
    if (/^https?:\/\//i.test(u) || (u.startsWith("/") && !u.startsWith("//"))) return u;
    return "";
  }

  const READER_DROP_SUBTREE = new Set([
    "SCRIPT", "STYLE", "IFRAME", "FRAME", "FRAMESET", "OBJECT", "EMBED", "APPLET",
    "SVG", "MATH", "FORM", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "BASE",
    "META", "LINK", "TEMPLATE", "NOSCRIPT", "TITLE", "HEAD", "DIALOG", "MARQUEE",
  ]);
  const READER_ALLOWED_TAGS = new Set([
    "P", "BR", "HR", "DIV", "SECTION", "ARTICLE", "HEADER", "FOOTER", "MAIN", "ASIDE",
    "H1", "H2", "H3", "H4", "H5", "H6",
    "UL", "OL", "LI", "DL", "DT", "DD",
    "BLOCKQUOTE", "PRE", "CODE", "KBD", "SAMP",
    "STRONG", "B", "EM", "I", "U", "S", "DEL", "INS", "MARK", "SMALL", "SUB", "SUP",
    "SPAN", "ABBR", "TIME", "CITE", "Q",
    "A", "IMG", "FIGURE", "FIGCAPTION", "PICTURE", "SOURCE", "VIDEO", "AUDIO",
    "TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TH", "TD", "CAPTION", "COLGROUP", "COL",
    "DETAILS", "SUMMARY",
  ]);

  function sanitizeReaderHTML(rawHtml) {
    if (!rawHtml) return "";
    try {
      const doc = new DOMParser().parseFromString(String(rawHtml), "text/html");
      const walk = (node) => {
        for (const child of Array.from(node.childNodes)) {
          if (child.nodeType === Node.COMMENT_NODE) {
            child.remove();
            continue;
          }
          if (child.nodeType !== Node.ELEMENT_NODE) continue;
          const tag = child.tagName.toUpperCase();
          if (READER_DROP_SUBTREE.has(tag)) {
            child.remove();
            continue;
          }
          walk(child);
          if (!READER_ALLOWED_TAGS.has(tag)) {
            while (child.firstChild) node.insertBefore(child.firstChild, child);
            child.remove();
            continue;
          }
          // Strict attribute allowlist: strip style, id, name, on*, and unsafe URLs
          const kept = {};
          const rawClass = child.getAttribute("class") || "";
          const safeClasses = rawClass
            .split(/\s+/)
            .filter((c) => c === "rssbar-tr-bi" || c.startsWith("rssbar-tr-"));
          if (safeClasses.length) kept.class = safeClasses.join(" ");

          if (tag === "A") {
            const href = safeMediaURL(child.getAttribute("href"));
            if (href) kept.href = href;
            const title = child.getAttribute("title");
            if (title) kept.title = title;
            kept.target = "_blank";
            kept.rel = "noopener noreferrer";
          } else if (tag === "IMG") {
            const src = safeMediaURL(child.getAttribute("src"));
            if (src) kept.src = src;
            const alt = child.getAttribute("alt");
            if (alt !== null) kept.alt = alt;
            const title = child.getAttribute("title");
            if (title) kept.title = title;
            kept.loading = "lazy";
            kept.referrerpolicy = "no-referrer";
          } else if (tag === "VIDEO" || tag === "AUDIO") {
            const src = safeMediaURL(child.getAttribute("src"));
            if (src) kept.src = src;
            const poster = safeMediaURL(child.getAttribute("poster"));
            if (poster) kept.poster = poster;
            kept.controls = "";
            kept.preload = "none";
            kept.referrerpolicy = "no-referrer";
          } else if (tag === "SOURCE") {
            const src = safeMediaURL(child.getAttribute("src"));
            if (src) kept.src = src;
            const type = child.getAttribute("type");
            if (type) kept.type = type;
          } else if (tag === "TIME") {
            const dt = child.getAttribute("datetime");
            if (dt) kept.datetime = dt;
          } else if (tag === "TD" || tag === "TH") {
            const cs = child.getAttribute("colspan");
            const rs = child.getAttribute("rowspan");
            if (cs && /^\d{1,2}$/.test(cs)) kept.colspan = cs;
            if (rs && /^\d{1,2}$/.test(rs)) kept.rowspan = rs;
          } else if (tag === "ABBR") {
            const title = child.getAttribute("title");
            if (title) kept.title = title;
          } else if (tag === "DETAILS" && child.hasAttribute("open")) {
            kept.open = "";
          }

          for (const attr of Array.from(child.attributes)) {
            child.removeAttribute(attr.name);
          }
          for (const [k, v] of Object.entries(kept)) {
            child.setAttribute(k, v);
          }
        }
      };
      walk(doc.body);
      return doc.body.innerHTML;
    } catch {
      return `<p>${esc(rawHtml)}</p>`;
    }
  }

  function formatRelTime(isoStr) {
    if (!isoStr) return "刚刚";
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return String(isoStr).slice(0, 16);
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return "刚刚";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
    if (diffSec < 86400 * 30) return `${Math.floor(diffSec / 86400)} 天前`;
    return d.toLocaleDateString("zh-CN");
  }

  function formatPollInterval(sec) {
    const mins = Math.max(1, Math.round((sec || 1800) / 60));
    if (mins >= 60 && mins % 60 === 0) {
      return `每 ${mins / 60} 小时`;
    }
    return `每 ${mins} 分钟`;
  }

  function formatNextFetch(isoStr, enabled, lastStatus) {
    if (!enabled) return "已暂停自动刷新";
    if (lastStatus === "auth_expired") return "待更新登录态";
    if (!isoStr) return "等待调度";
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return "等待调度";
    const diffSec = Math.round((d.getTime() - Date.now()) / 1000);
    if (diffSec <= 15) return "即将自动刷新";
    if (diffSec < 60) return `${diffSec} 秒后刷新`;
    if (diffSec < 3600) return `${Math.ceil(diffSec / 60)} 分钟后刷新`;
    const hrs = (diffSec / 3600).toFixed(1).replace(/\.0$/, "");
    return `${hrs} 小时后刷新`;
  }

  function humanLevel(lvl) {
    const map = {
      L0: "极速直连",
      L1: "智能抓取",
      L2: "轻量渲染",
      L3a: "隐身浏览器",
      L3b: "隐身浏览器",
      SMTP: "邮件简报",
      PUSH: "伴侣推送",
    };
    return map[lvl] || lvl || "智能抓取";
  }

  function humanStrategy(st) {
    const map = {
      native_feed: "原生 RSS 直连",
      sitemap: "新闻站点地图",
      hydration_json: "页面数据直提",
      social_adapter: "平台专属优化通道",
      adaptive_dom: "智能排版解析",
      json_api: "结构化接口",
    };
    return map[st] || st || "智能解析";
  }

  function humanStatus(st) {
    const map = {
      ok: { label: "正常更新", cls: "pill-ok", dot: "dot-ok" },
      not_modified: { label: "已是最新", cls: "pill-ok", dot: "dot-ok" },
      healed: { label: "已自动修复", cls: "pill-warn", dot: "dot-warn" },
      pending: { label: "等待抓取", cls: "pill-info", dot: "dot-muted" },
      auth_expired: { label: "登录态待更新", cls: "pill-err", dot: "dot-err" },
      error: { label: "抓取异常", cls: "pill-err", dot: "dot-err" },
    };
    return map[st] || { label: st || "未知", cls: "pill-muted", dot: "dot-muted" };
  }

  function extractHostname(rawUrl) {
    const s = String(rawUrl || "").trim();
    if (!s) return "";
    try {
      return new URL(s.includes("://") ? s : `https://${s}`).hostname.toLowerCase().replace(/\.$/, "");
    } catch {
      return "";
    }
  }

  function hostMatches(host, domain) {
    return host === domain || host.endsWith("." + domain);
  }

  function detectSourceBadge(src) {
    if (src.type === "newsletter") return { txt: "✉", bg: "#4f46e5", isOpt: false };
    if (src.type === "push") return { txt: "⚡", bg: "#0284c7", isOpt: false };
    const rawUrl = String(src.url || "").trim().toLowerCase();
    const host = extractHostname(src.url) || extractHostname(src.site_url);
    const recipeLow = String(src.recipe_yaml || "").toLowerCase();

    if (
      rawUrl.startsWith("x://") ||
      hostMatches(host, "x.com") ||
      hostMatches(host, "twitter.com") ||
      hostMatches(host, "fxtwitter.com") ||
      hostMatches(host, "vxtwitter.com") ||
      hostMatches(host, "fixupx.com") ||
      (recipeLow.includes("social_adapter") && /\bplatform\s*:\s*x\b/.test(recipeLow))
    ) {
      return { txt: "𝕏", bg: "#181c22", isOpt: true };
    }
    if (rawUrl.startsWith("wechat://") || host === "mp.weixin.qq.com" || recipeLow.includes("wechat://")) {
      return { txt: "微", bg: "#07b359", isOpt: true };
    }
    if (hostMatches(host, "xiaohongshu.com")) {
      return { txt: "红", bg: "#e8324b", isOpt: true };
    }
    if (hostMatches(host, "zhihu.com")) {
      return { txt: "知", bg: "#006fff", isOpt: true };
    }
    if (hostMatches(host, "bsky.app")) {
      return { txt: "🦋", bg: "#0284e8", isOpt: true };
    }
    const ch = (src.name || "R").trim().slice(0, 1).toUpperCase();
    return { txt: ch, bg: "#006fff", isOpt: false };
  }

  async function downloadOPML() {
    try {
      const headers = {};
      if (state.token) headers["Authorization"] = "Bearer " + state.token;
      const res = await fetch("/opml.xml", { headers });
      if (res.status === 401) {
        openAuthModal("导出 OPML 需要管理员密钥验证，请输入你的管理密钥。");
        return;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "rssbar-subscriptions.opml";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("已导出 OPML 订阅文件");
    } catch (e) {
      toast("导出 OPML 失败：" + e.message);
    }
  }

  function copyText(txt, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(txt)
        .then(() => toast(`已复制${label || "链接"}`))
        .catch(() => toast(txt));
    } else {
      toast(txt);
    }
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (state.token) headers["Authorization"] = "Bearer " + state.token;
    const res = await fetch(path, Object.assign({}, opts, { headers }));
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      openAuthModal("服务端已开启管理员安全密钥保护，请输入你的管理密钥以继续操作。");
      throw new Error("需要输入管理密钥");
    }
    if (!res.ok) {
      throw new Error(data.error || `请求失败 (HTTP ${res.status})`);
    }
    return data;
  }

  function renderArticleCards(items, emptyText = "暂无预览内容") {
    if (!items || !items.length) {
      return `<div class="empty-state">${esc(emptyText)}</div>`;
    }
    return items
      .map((it, idx) => {
        const href = safeHref(it.canonical_url);
        const excerpt = (it.summary || it.content_text || "").replace(/\s+/g, " ").trim().slice(0, 130);
        const hasVideo = Boolean(it.enclosure_url && String(it.enclosure_type || "").includes("video"));
        const thumb = it.image_url && it.image_url.startsWith("http")
          ? `<img class="article-thumb" src="${esc(it.image_url)}" alt="" loading="lazy" />`
          : "";
        return `<article class="article-card" data-preview-idx="${idx}">
          ${thumb}
          <a class="article-title" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(it.title || "无标题")}</a>
          ${excerpt ? `<div class="article-excerpt">${esc(excerpt)}</div>` : ""}
          <div class="article-foot">
            <span>${esc(it.author || "")}${it.author ? " · " : ""}${esc(formatRelTime(it.published_at))}</span>
            <span>${hasVideo ? '<span class="pill pill-info">▶ 视频</span>' : ""}</span>
          </div>
        </article>`;
      })
      .join("");
  }

  // ============================================================================
  // Navigation Dock & Modal
  // ============================================================================
  function switchTab(tabName) {
    document.querySelectorAll(".dock-tab").forEach((b) => {
      const active = b.dataset.tab === tabName;
      b.classList.toggle("active", active);
      if (active && typeof b.scrollIntoView === "function") {
        b.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + tabName));
    if (tabName === "social") loadSocialStatus();
    if (tabName === "sources") loadSources();
    if (tabName === "translate") loadTranslationWorkspace();
    if (tabName === "vfeeds") {
      loadSourcesForPicker();
      loadVirtualFeeds();
    }
    if (tabName === "vault") loadCredentials();
    if (tabName === "search") loadLogs();
  }

  document.querySelectorAll(".dock-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  function openModal(title, html) {
    state.authModalOpen = false;
    $("modal-title").textContent = title;
    $("modal-body").innerHTML = html;
    $("modal-backdrop").classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    state.authModalOpen = false;
    $("modal-backdrop").classList.add("hidden");
    document.body.style.overflow = "";
  }
  $("modal-close").addEventListener("click", closeModal);
  $("modal-backdrop").addEventListener("click", (e) => {
    if (e.target === $("modal-backdrop")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("modal-backdrop").classList.contains("hidden")) closeModal();
  });

  function openAuthModal(note = "") {
    // Prevent concurrent 401 responses from overwriting the auth modal while the user is typing
    if (state.authModalOpen && !$("modal-backdrop").classList.contains("hidden") && $("m-token")) {
      return;
    }
    openModal(
      "管理安全密钥 (Admin Token)",
      `<p class="hint">${esc(note || "填入部署时生成的 RSSBAR_ADMIN_TOKEN（保存在本地浏览器，不会明文暴露）。")}</p>
       <div class="form-row"><label>管理员密钥 (Bearer Token)</label><input id="m-token" type="password" value="${esc(state.token)}" placeholder="输入管理密钥…" /></div>
       <div class="btn-row">
         <button id="m-save-token" class="btn btn-primary" type="button">保存并重新连接</button>
         <button id="m-clear-token" class="btn btn-glass" type="button">清除本地缓存</button>
       </div>`
    );
    state.authModalOpen = true;
    const submitToken = () => {
      state.token = $("m-token").value.trim();
      localStorage.setItem("rssbar_admin_token", state.token);
      closeModal();
      bootstrap();
    };
    $("m-save-token").addEventListener("click", submitToken);
    $("m-token").addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitToken();
    });
    $("m-clear-token").addEventListener("click", () => {
      state.token = "";
      state.sources = [];
      state.translators = [];
      state.logs = [];
      state.lastDiscover = null;
      state.rssProbe = null;
      state.rssBatchParsed = [];
      localStorage.removeItem("rssbar_admin_token");
      if ($("dock-sources-count")) $("dock-sources-count").textContent = "0";
      updateTranslateDockBadge();
      renderSources();
      renderTranslatorsList();
      renderTranslateSourcesList();
      renderLogs();
      closeModal();
      toast("已清除本地密钥与缓存数据");
    });
  }
  $("btn-auth").addEventListener("click", () => openAuthModal());
  if ($("btn-export-opml")) $("btn-export-opml").addEventListener("click", downloadOPML);

  // Engine Diagnostics Popover Modal
  function openEngineStatusModal() {
    const h = state.lastHealth;
    if (!h) return toast("正在读取引擎信息…");
    const w = h.worker || {};
    const workerOk = w.status === "ok";
    const uptimeMin = Math.floor((h.uptime_seconds || 0) / 60);
    const uptimeText = uptimeMin >= 60 ? `${Math.floor(uptimeMin / 60)} 小时 ${uptimeMin % 60} 分钟` : `${uptimeMin} 分钟`;
    openModal(
      "RSSBar 引擎运行全景",
      `<div class="kpi-duo" style="padding:0;margin-bottom:14px;">
         <div class="kpi-tile"><span class="kpi-label">主控引擎 (Go Core)</span><div class="kpi-val">${(h.go_alloc_mb || 0).toFixed(1)} MB</div><span class="kpi-sub">已连续稳定运行 ${esc(uptimeText)}</span></div>
         <div class="kpi-tile"><span class="kpi-label">智能抓取引擎 (Worker)</span><div class="kpi-val">${workerOk ? "运行正常" : "未连接"}</div><span class="kpi-sub">运行档位：${esc(w.profile || "lite")} · 通道 ${(w.available_levels || []).join(" / ") || "仅 L0"}</span></div>
         <div class="kpi-tile"><span class="kpi-label">解析模式</span><div class="kpi-val" style="font-size:17px;">${w.llm_configured ? "AI 增强模式" : "零 LLM 极速模式"}</div><span class="kpi-sub">${w.llm_configured ? esc(w.llm_model) : "无需 API 费用，纯确定性算法驱动"}</span></div>
         <div class="kpi-tile"><span class="kpi-label">面板安全策略</span><div class="kpi-val" style="font-size:17px;">${h.panel_https_only ? "仅限 HTTPS" : "本地开发模式"}</div><span class="kpi-sub">访问域名：${esc(h.domain || window.location.host)}</span></div>
       </div>
       <div class="callout">
         <div><strong>公共订阅根地址：</strong><code>${esc(h.public_url || state.publicURL)}</code></div>
         <div><strong>邮件简报收信域名：</strong><code>${esc(h.smtp_domain || "未开启")}</code>（${h.smtp_enabled ? "SMTP 收信已就绪" : "未启用"}）</div>
       </div>`
    );
  }
  $("health-pill").addEventListener("click", openEngineStatusModal);

  // ============================================================================
  // Visual Dashboard Health, Donut Ring & 24h Spark Chart
  // ============================================================================
  function renderSparkChart(buckets) {
    const host = $("overview-spark-bars");
    if (!host) return;
    const arr = Array.isArray(buckets) && buckets.length ? buckets : Array.from({ length: 12 }, (_, i) => ({ hour: `${String(i * 2).padStart(2, "0")}:00`, ok: 0, not_modified: 0, error: 0, items_new: 0 }));
    const maxTotal = Math.max(1, ...arr.map((b) => (b.ok || 0) + (b.not_modified || 0) + (b.error || 0)));
    host.innerHTML = arr
      .map((b) => {
        const total = (b.ok || 0) + (b.not_modified || 0) + (b.error || 0);
        const pct = total > 0 ? Math.max(14, Math.round((total / maxTotal) * 100)) : 8;
        const barCls = total === 0 ? "spark-bar idle" : b.error > 0 && b.error >= b.ok ? "spark-bar has-err" : "spark-bar";
        const tip = `${b.hour} · 检查 ${total} 次 · 新文章 ${b.items_new || 0} 篇${b.error ? ` · 异常 ${b.error} 次` : ""}`;
        return `<div class="spark-col" title="${esc(tip)}">
          <div class="spark-bar-wrap"><div class="${barCls}" style="height:${pct}%"></div></div>
          <span class="spark-hour">${esc((b.hour || "").slice(0, 2))}</span>
        </div>`;
      })
      .join("");
  }

  async function loadHealthAndStats() {
    try {
      const h = await fetch("/health").then((r) => r.json());
      state.lastHealth = h;
      if (h.public_url) state.publicURL = h.public_url;
      $("st-mem").textContent = `${(h.go_alloc_mb || 0).toFixed(1)} MB`;

      const httpsPill = $("https-pill");
      if (httpsPill) {
        if (window.location.protocol === "https:" || h.panel_https_only) {
          httpsPill.classList.remove("hidden");
        } else {
          httpsPill.classList.add("hidden");
        }
      }

      const workerOk = h.worker && h.worker.status === "ok";
      const pill = $("health-pill");
      const llmBadge = $("llm-mode-pill");
      if (workerOk) {
        const llmOn = Boolean(h.worker.llm_configured);
        pill.innerHTML = `<span class="dot dot-ok dot-pulse"></span>引擎运行中 · ${esc(h.worker.profile || "lite")}`;
        pill.className = "pill pill-ok pill-clickable";
        if (llmBadge) {
          llmBadge.textContent = llmOn ? `AI 增强引擎 · ${h.worker.llm_model}` : "零 AI 确定性引擎（免费高速）";
          llmBadge.className = llmOn ? "pill pill-info" : "pill pill-ok";
        }
      } else {
        pill.innerHTML = `<span class="dot dot-warn"></span>仅基础模式 (Worker 未连接)`;
        pill.className = "pill pill-warn pill-clickable";
      }
    } catch {
      $("health-pill").innerHTML = `<span class="dot dot-err"></span>服务连接异常`;
      $("health-pill").className = "pill pill-err pill-clickable";
    }

    try {
      const st = await api("/api/v1/stats");
      state.lastStats = st;
      const total = st.total_sources ?? 0;
      const healthy = st.healthy_sources ?? 0;
      const expired = st.auth_expired_sources ?? 0;
      const errs = st.error_sources ?? 0;
      const pct = total > 0 ? Math.round((healthy / total) * 100) : 100;

      // Animate SVG Donut Ring (circumference = 2 * pi * 36 = 226.19)
      const circ = 226.19;
      const offset = circ * (1 - pct / 100);
      const arc = $("health-ring-arc");
      if (arc) arc.style.strokeDashoffset = offset.toFixed(2);
      $("st-health-pct").textContent = `${pct}%`;
      $("st-healthy-cnt").textContent = healthy;
      $("st-expired-cnt").textContent = expired;
      $("st-err-cnt").textContent = errs;

      if (total === 0) {
        $("st-health-title").textContent = "准备就绪，等你添加第一个源";
        $("st-health-desc").textContent = "粘贴任意网址，或前往「优化订阅」一键接入 X / 公众号 / 知乎";
      } else if (expired > 0) {
        $("st-health-title").textContent = `有 ${expired} 个平台登录态待更新`;
        $("st-health-desc").textContent = "用浏览器伴侣扩展点一次同步，即可自动唤醒恢复";
      } else if (errs > 0) {
        $("st-health-title").textContent = `大部分顺畅，${errs} 个源有波动`;
        $("st-health-desc").textContent = "可在「我的订阅」查看详情或点击自动修复";
      } else {
        $("st-health-title").textContent = "全部订阅源运行顺畅";
        $("st-health-desc").textContent = "后台调度器正按最佳节奏为你安静更新内容";
      }

      $("st-sources").textContent = total;
      $("dock-sources-count").textContent = total;
      $("st-vfeeds-sub").textContent = `含 ${st.virtual_feeds ?? 0} 个精选合集`;
      $("st-items").textContent = st.total_items ?? 0;
      $("st-items-24h").textContent = `近 24h 新增 ${st.items_new_24h ?? 0} 篇`;
      $("st-304").textContent = `${((st.not_modified_rate_24h || 0) * 100).toFixed(0)}%`;
      $("st-latency").textContent = st.avg_latency_ms_24h ? `平均耗时 ${st.avg_latency_ms_24h} ms` : "暂无近 24h 记录";
      $("st-fetches-24h").textContent = `近 24h 检查 ${st.fetches_last_24h ?? 0} 次 · 新收录 ${st.items_new_24h ?? 0} 篇`;
      renderSparkChart(st.hourly_activity);
    } catch {
      renderSparkChart([]);
    }
  }

  // ============================================================================
  // Tab 1: Hero One-Click Discover & Quick Create
  // ============================================================================
  async function runDiscover() {
    const url = $("disc-url").value.trim();
    if (!url) return toast("请先粘贴想要订阅的网页链接");
    const btn = $("btn-discover");
    btn.disabled = true;
    btn.textContent = "正在智能解析…";
    try {
      const res = await api("/api/v1/discover", {
        method: "POST",
        body: JSON.stringify({
          url,
          hint: $("disc-hint").value.trim(),
          full_text: $("disc-fulltext").checked,
          proxy_media: $("disc-proxy").checked,
          force_ai: $("disc-force-ai").checked,
        }),
      });
      state.lastDiscover = res;
      $("discover-result").classList.remove("hidden");
      $("save-name").value = res.name || url;
      $("save-recipe").value = res.recipe_yaml || "";

      const noteLine = (res.validation_notes || [])[0] || "";
      $("disc-meta").innerHTML = `
        <span class="pill pill-info">${esc(humanLevel(res.level_used))}</span>
        <span class="pill pill-ok">${esc(humanStrategy(res.strategy))}</span>
        <span class="pill pill-muted">${res.used_ai ? "AI 辅助识别" : "零费用精准识别"}</span>
        ${noteLine ? `<span class="hint-sm">${esc(noteLine)}</span>` : ""}
        ${res.error ? `<div class="pill pill-err">${esc(res.error)}</div>` : ""}
      `;
      $("disc-preview-list").innerHTML = renderArticleCards(
        res.preview_items || [],
        res.error ? "暂未抓取到文章，可检查网址或在「账号与安全」补充该站点的登录态。" : "暂未识别到文章条目，可在下方高级规则中微调。"
      );
      toast(`识别完成！已预览 ${(res.preview_items || []).length} 条内容`);
    } catch (err) {
      toast("识别失败：" + err.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> 智能识别并预览`;
    }
  }

  $("btn-discover").addEventListener("click", runDiscover);
  $("disc-url").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runDiscover();
  });

  document.querySelectorAll("[data-try-url]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("disc-url").value = btn.dataset.tryUrl;
      runDiscover();
    });
  });

  $("btn-save-source").addEventListener("click", async () => {
    const d = state.lastDiscover;
    if (!d) return;
    const btn = $("btn-save-source");
    btn.disabled = true;
    try {
      const res = await api("/api/v1/sources", {
        method: "POST",
        body: JSON.stringify({
          name: $("save-name").value.trim() || d.name,
          description: d.description || "",
          url: d.resolved_url || $("disc-url").value.trim(),
          site_url: d.site_url || $("disc-url").value.trim(),
          current_level: d.level_used || "L1",
          recipe_yaml: $("save-recipe").value,
          full_text: $("disc-fulltext").checked,
          proxy_media: $("disc-proxy").checked,
          poll_minutes: Number($("save-poll-min") ? $("save-poll-min").value : 0),
          initial_items: d.preview_items || [],
        }),
      });
      toast("订阅源创建成功！已自动复制 RSS 链接");
      copyText(res.feed_urls.rss, " RSS 订阅链接");
      loadHealthAndStats();
      loadSources();
    } catch (err) {
      toast("保存失败：" + err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Newsletter & Push Quick-Create
  $("btn-create-nl").addEventListener("click", async () => {
    const name = $("nl-name").value.trim();
    if (!name) return toast("请输入简报名称");
    const btn = $("btn-create-nl");
    btn.disabled = true;
    try {
      const res = await api("/api/v1/sources/newsletter", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      const box = $("nl-created");
      box.classList.remove("hidden");
      box.innerHTML = `
        <div><strong>专属收件地址：</strong><code>${esc(res.inbound_address)}</code></div>
        <div class="mt-12 btn-row">
          <button class="btn btn-sm btn-glass" id="btn-copy-nl-addr" type="button">复制邮箱</button>
          <button class="btn btn-sm btn-glass" id="btn-copy-nl-rss" type="button">复制 RSS</button>
          <button class="btn btn-sm btn-primary" id="btn-send-test-nl" type="button">发测试邮件</button>
        </div>
      `;
      $("btn-copy-nl-addr").addEventListener("click", () => copyText(res.inbound_address, "专属邮箱"));
      $("btn-copy-nl-rss").addEventListener("click", () => copyText(res.feed_urls.rss, " RSS 链接"));
      $("btn-send-test-nl").addEventListener("click", async () => {
        const tb = $("btn-send-test-nl");
        tb.disabled = true;
        try {
          await api(`/api/v1/sources/${res.source.id}/test-email`, { method: "POST", body: JSON.stringify({}) });
          toast("测试邮件已入库为 RSS 文章！");
          loadHealthAndStats();
          loadSources();
        } catch (err) {
          toast("发送测试邮件失败：" + err.message);
        } finally {
          tb.disabled = false;
        }
      });
      $("nl-name").value = "";
      loadHealthAndStats();
      loadSources();
    } catch (err) {
      toast("创建失败：" + err.message);
    } finally {
      btn.disabled = false;
    }
  });

  $("btn-create-push").addEventListener("click", async () => {
    const name = $("push-name").value.trim();
    if (!name) return toast("请输入推送通道名称");
    const btn = $("btn-create-push");
    btn.disabled = true;
    try {
      const res = await api("/api/v1/sources/push", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      const box = $("push-created");
      box.classList.remove("hidden");
      box.innerHTML = `
        <div><strong>Source ID：</strong><code>${esc(res.source.id)}</code></div>
        <div><strong>Push Token：</strong><code>${esc(res.push_token)}</code></div>
        <div class="mt-12 btn-row">
          <button class="btn btn-sm btn-glass" id="btn-copy-push-id" type="button">复制 Source ID</button>
          <button class="btn btn-sm btn-glass" id="btn-copy-push-rss" type="button">复制 RSS</button>
        </div>
      `;
      $("btn-copy-push-id").addEventListener("click", () => copyText(res.source.id, " Source ID"));
      $("btn-copy-push-rss").addEventListener("click", () => copyText(res.feed_urls.rss, " RSS 链接"));
      $("push-name").value = "";
      loadHealthAndStats();
      loadSources();
    } catch (err) {
      toast("创建失败：" + err.message);
    } finally {
      btn.disabled = false;
    }
  });

  async function loadPresets() {
    try {
      const res = await api("/api/v1/presets");
      const list = res.presets || [];
      if (!list.length) {
        $("presets-list").innerHTML = `<span class="hint-sm">暂无本地预设（可放入 recipes/*.yaml）</span>`;
        return;
      }
      $("presets-list").innerHTML = list
        .slice(0, 4)
        .map(
          (p, i) => `<div class="list-row">
            <div style="min-width:0;">
              <strong style="font-size:13.5px;">${esc(p.name)}</strong>
              <div class="hint-sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.description || p.url)}</div>
            </div>
            <button class="btn btn-sm btn-primary" data-preset="${i}" type="button">导入</button>
          </div>`
        )
        .join("");
      $("presets-list").querySelectorAll("[data-preset]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const p = list[Number(btn.dataset.preset)];
          btn.disabled = true;
          try {
            const created = await api("/api/v1/sources", {
              method: "POST",
              body: JSON.stringify({
                name: p.name,
                description: p.description,
                url: p.url,
                site_url: p.url,
                current_level: p.min_level,
                full_text: Boolean(p.full_text),
                proxy_media: p.proxy_media !== false,
                recipe_yaml: p.recipe_yaml,
              }),
            });
            toast(`已导入「${p.name}」并复制 RSS 链接`);
            copyText(created.feed_urls.rss, " RSS 链接");
            loadHealthAndStats();
            loadSources();
          } catch (err) {
            toast("导入失败：" + err.message);
          } finally {
            btn.disabled = false;
          }
        });
      });
    } catch {
      $("presets-list").innerHTML = `<span class="hint-sm">填入管理密钥后自动加载精选预设</span>`;
    }
  }

  // ============================================================================
  // Tab 2: Optimized Subscriptions (优化订阅 · Horizontal Scalable Slider + Single Pane)
  // ============================================================================
  const PLAT_VISUALS = {
    x: { cls: "plat-icon-x", mark: "𝕏" },
    wechat_mp: { cls: "plat-icon-wechat", mark: "微" },
    xiaohongshu: { cls: "plat-icon-xhs", mark: "红" },
    zhihu: { cls: "plat-icon-zhihu", mark: "知" },
    bluesky: { cls: "plat-icon-bsky", mark: "🦋" },
  };

  function updateRailProgress() {
    const rail = $("social-status-grid");
    const thumb = $("plat-progress-thumb");
    const lbl = $("plat-progress-label");
    if (!rail || !thumb) return;

    const plats = state.socialPlatforms || [];
    const total = Math.max(1, plats.length);
    const activeIdx = Math.max(0, plats.findIndex((p) => p.id === state.activeSocialPlat));
    if (lbl) lbl.textContent = `${activeIdx + 1} / ${total}`;

    const maxScroll = rail.scrollWidth - rail.clientWidth;
    if (maxScroll > 4) {
      const visibleRatio = Math.min(1, Math.max(0.18, rail.clientWidth / rail.scrollWidth));
      const scrollRatio = rail.scrollLeft / maxScroll;
      const thumbW = visibleRatio * 100;
      const thumbLeft = scrollRatio * (100 - thumbW);
      thumb.style.width = `${thumbW.toFixed(1)}%`;
      thumb.style.left = `${thumbLeft.toFixed(1)}%`;
    } else {
      // When all platforms fit on wide screens, show crisp active-segment progress indicator!
      const segW = 100 / total;
      thumb.style.width = `${segW.toFixed(2)}%`;
      thumb.style.left = `${(activeIdx * segW).toFixed(2)}%`;
    }
  }

  function selectSocialPlatform(platId, scrollTab = true) {
    state.activeSocialPlat = platId || "x";
    localStorage.setItem("rssbar_active_social_plat", state.activeSocialPlat);

    document.querySelectorAll(".plat-tab").forEach((btn) => {
      const active = btn.dataset.platId === state.activeSocialPlat;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
      if (active && scrollTab && typeof btn.scrollIntoView === "function") {
        btn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });

    document.querySelectorAll(".plat-workspace-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.dataset.platPane === state.activeSocialPlat);
    });
    updateRailProgress();
  }

  function setupPlatformSliderControls() {
    const rail = $("social-status-grid");
    const track = $("plat-progress-track");
    if (rail) {
      rail.addEventListener("scroll", updateRailProgress, { passive: true });
      // Allow vertical mouse-wheel over the rail to scroll horizontally when overflowing
      rail.addEventListener(
        "wheel",
        (e) => {
          if (rail.scrollWidth > rail.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            rail.scrollLeft += e.deltaY;
          }
        },
        { passive: false }
      );
    }
    if ($("btn-rail-prev")) {
      $("btn-rail-prev").addEventListener("click", () => {
        if (!rail) return;
        if (rail.scrollWidth > rail.clientWidth) {
          rail.scrollBy({ left: -260, behavior: "smooth" });
        } else if (state.socialPlatforms.length) {
          const idx = state.socialPlatforms.findIndex((p) => p.id === state.activeSocialPlat);
          const prev = (idx - 1 + state.socialPlatforms.length) % state.socialPlatforms.length;
          selectSocialPlatform(state.socialPlatforms[prev].id);
        }
      });
    }
    if ($("btn-rail-next")) {
      $("btn-rail-next").addEventListener("click", () => {
        if (!rail) return;
        if (rail.scrollWidth > rail.clientWidth) {
          rail.scrollBy({ left: 260, behavior: "smooth" });
        } else if (state.socialPlatforms.length) {
          const idx = state.socialPlatforms.findIndex((p) => p.id === state.activeSocialPlat);
          const next = (idx + 1) % state.socialPlatforms.length;
          selectSocialPlatform(state.socialPlatforms[next].id);
        }
      });
    }
    if (track) {
      track.addEventListener("click", (e) => {
        const rect = track.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
        if (rail && rail.scrollWidth > rail.clientWidth) {
          rail.scrollTo({ left: ratio * (rail.scrollWidth - rail.clientWidth), behavior: "smooth" });
        } else if (state.socialPlatforms.length) {
          const idx = Math.min(state.socialPlatforms.length - 1, Math.floor(ratio * state.socialPlatforms.length));
          selectSocialPlatform(state.socialPlatforms[idx].id);
        }
      });
    }
    window.addEventListener("resize", updateRailProgress, { passive: true });
  }
  setupPlatformSliderControls();

  function renderXChannels(xc) {
    const strip = $("x-channel-strip");
    if (!strip) return;
    const ch = xc || {};
    const items = [
      { label: "零登录实时 SSR Relay", ready: ch.ssr_relay_ready !== false, desc: "直连 x.com 实时按时间序推文，无 1 年前旧推污染" },
      { label: "公开 List 实时通道", ready: ch.syndication_list_ready !== false, desc: "零登录按时间序拉取公开 X 列表" },
      { label: "登录态直连 GraphQL", ready: Boolean(ch.byoc_graphql_ready), desc: "同步 Cookie 启用高深度直连" },
      { label: "官方 X API v2", ready: Boolean(ch.api_v2_ready), desc: "选配 Bearer Token" },
      { label: ch.bridge_count ? `自建镜像池 (${ch.bridge_count})` : "自建镜像容灾", ready: Boolean(ch.bridge_ready), desc: "选配 Nitter/Bridge" },
      { label: "托管网关", ready: Boolean(ch.twitterapi_io_ready), desc: "选配 TwitterAPI.io" },
    ];
    strip.innerHTML = items
      .map(
        (c) => `<span class="ch-pill ${c.ready ? "ready" : ""}" title="${esc(c.desc)}">
          <span class="dot ${c.ready ? "dot-ok" : "dot-muted"}"></span>${esc(c.label)}
        </span>`
      )
      .join("");
  }

  async function loadSocialStatus() {
    try {
      const res = await api("/api/v1/social/status");
      const plats = res.platforms || [];
      state.socialPlatforms = plats;
      if ($("dock-social-count")) $("dock-social-count").textContent = plats.length;
      if (plats.length && !plats.some((p) => p.id === state.activeSocialPlat)) {
        state.activeSocialPlat = plats[0].id;
      }

      $("social-status-grid").innerHTML = plats
        .map((p) => {
          const v = PLAT_VISUALS[p.id] || { cls: "plat-icon-x", mark: "★" };
          let dotCls = "dot-muted";
          let stateText = "未连接";
          if (p.auth_expired_count > 0) {
            dotCls = "dot-err";
            stateText = `需重登 (${p.auth_expired_count})`;
          } else if (p.id === "bluesky") {
            dotCls = "dot-ok";
            stateText = "免登录直连";
          } else if (p.id === "x" && !p.has_credential) {
            dotCls = "dot-ok";
            stateText = "零登录实时";
          } else if (p.has_credential) {
            dotCls = "dot-ok";
            stateText = "已就绪";
          }
          const activeCls = p.id === state.activeSocialPlat ? "active" : "";
          return `<button class="plat-tab ${activeCls}" type="button" role="tab" aria-selected="${activeCls ? "true" : "false"}" data-plat-id="${esc(p.id)}">
            <div class="plat-icon ${v.cls}">${v.mark}</div>
            <div class="plat-tab-info">
              <div class="plat-tab-name">${esc(p.name)}</div>
              <div class="plat-tab-sub">
                <span class="dot ${dotCls}"></span>
                <span>${esc(stateText)}</span>
                <span>· ${p.source_count} 源</span>
              </div>
            </div>
          </button>`;
        })
        .join("");

      $("social-status-grid").querySelectorAll(".plat-tab").forEach((btn) => {
        btn.addEventListener("click", () => selectSocialPlatform(btn.dataset.platId));
      });

      selectSocialPlatform(state.activeSocialPlat, false);
      renderXChannels(res.x_channels);

      $("social-infra-notes").textContent =
        `住宅出口：${res.default_proxy_set ? "已开启" : "直连"} · 过期提醒：${res.alert_webhook_enabled ? "已开启" : "未配置"}`;
    } catch {
      renderXChannels(null);
    }
  }
  if ($("btn-refresh-social")) $("btn-refresh-social").addEventListener("click", loadSocialStatus);

  // X Flagship Mode Switching & URL Builder
  const X_MODE_META = {
    profile: {
      placeholder: "输入 X 用户名或主页链接，例如：OpenAI、@karpathy 或 https://x.com/OpenAI",
      hint: "自动解析 User-ID 绕过常规限流，按 Snowflake 真实发布时间排序，长文与高清 MP4 视频完整保留。",
      showFilters: true,
    },
    list: {
      placeholder: "粘贴公开 X 列表链接或 List ID，例如：1585430245762441216 或 https://x.com/i/lists/...",
      hint: "🌟 强推：把你想关注的多个博主放进公开 X List，无需登录即可实时按时间序获取全员动态！",
      showFilters: true,
    },
    search: {
      placeholder: "输入关键词或话题标签，例如：#AI、DeepSeek 或 from:OpenAI",
      hint: "关键词搜索需要已同步 x.com 登录态 Cookie、官方 API 或自建镜像，支持实时追踪热点话题。",
      showFilters: false,
    },
    status: {
      placeholder: "粘贴任意单条推文或 X 长文链接，例如：https://x.com/OpenAI/status/2131466959531442389",
      hint: "免登录毫秒级提取完整长推文 (Note Tweet)、X Articles 长文、引用卡片与高清视频直链。",
      showFilters: false,
    },
  };

  function setXMode(mode) {
    state.xMode = mode;
    document.querySelectorAll("[data-x-mode]").forEach((b) => b.classList.toggle("active", b.dataset.xMode === mode));
    const m = X_MODE_META[mode] || X_MODE_META.profile;
    $("soc-x-input").placeholder = m.placeholder;
    $("x-mode-hint").textContent = m.hint;
    $("x-filter-row").classList.toggle("hidden", !m.showFilters);
  }

  document.querySelectorAll("[data-x-mode]").forEach((btn) => {
    btn.addEventListener("click", () => setXMode(btn.dataset.xMode));
  });

  document.querySelectorAll("[data-x-sample]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setXMode(btn.dataset.xSampleMode || "profile");
      $("soc-x-input").value = btn.dataset.xSample;
      previewXTarget();
    });
  });

  function buildXTargetURL() {
    const raw = $("soc-x-input").value.trim();
    if (!raw) return "";
    const noRt = $("x-opt-no-rt") && $("x-opt-no-rt").checked;
    const withReplies = $("x-opt-replies") && $("x-opt-replies").checked;
    const mediaOnly = $("x-opt-media") && $("x-opt-media").checked;

    // Auto-detect if user pasted a full URL regardless of selected tab!
    if (/^https?:\/\//i.test(raw)) {
      try {
        const u = new URL(raw);
        if (state.xMode === "profile" || state.xMode === "list") {
          if (noRt && !u.searchParams.has("exclude_retweets")) u.searchParams.set("exclude_retweets", "1");
          if (mediaOnly && !u.searchParams.has("media_only")) u.searchParams.set("media_only", "1");
        }
        return u.toString();
      } catch {
        return "";
      }
    }

    if (state.xMode === "list") {
      const id = raw.replace(/\D/g, "");
      if (!id) return "";
      return `https://x.com/i/lists/${id}${noRt ? "?exclude_retweets=1" : ""}`;
    }
    if (state.xMode === "search") {
      return `https://x.com/search?q=${encodeURIComponent(raw)}`;
    }
    if (state.xMode === "status") {
      const id = raw.replace(/\D/g, "");
      return id ? `https://x.com/i/status/${id}` : "";
    }

    // Default profile mode
    const handle = raw.replace(/^@/, "").replace(/\/+$/, "");
    let base = `https://x.com/${handle}`;
    if (mediaOnly) base += "/media";
    else if (withReplies) base += "/with_replies";
    if (noRt) base += "?exclude_retweets=1";
    return base;
  }

  async function previewXTarget() {
    const targetURL = buildXTargetURL();
    if (!targetURL) return toast("请输入有效的 X 用户名、列表 ID 或链接");
    const btn = $("btn-soc-x-preview");
    btn.disabled = true;
    btn.textContent = "拉取预览中…";
    try {
      const d = await api("/api/v1/discover", {
        method: "POST",
        body: JSON.stringify({ url: targetURL, full_text: false, proxy_media: true }),
      });
      state.lastXPreview = { targetURL, data: d };
      $("x-preview-stage").classList.remove("hidden");
      const note = (d.validation_notes || [])[0] || "";
      $("x-preview-meta").innerHTML = `
        <strong>${esc(d.name || targetURL)}</strong>
        ${note ? `<span class="pill pill-ok">${esc(note)}</span>` : ""}
        ${d.error ? `<span class="pill pill-err">${esc(d.error)}</span>` : ""}
      `;
      $("x-preview-cards").innerHTML = renderArticleCards(
        (d.preview_items || []).slice(0, 6),
        d.error || "暂未获取到推文"
      );
      if (d.preview_items && d.preview_items.length) {
        toast(`预览成功！已实时获取 ${d.preview_items.length} 条推文`);
      } else {
        toast(d.auth_expired ? "X 登录态已过期，请重新同步 Cookie" : "暂未获取到推文，可参考下方提示切换通道");
      }
      loadSocialStatus();
    } catch (e) {
      toast("预览失败：" + e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "预览效果";
    }
  }

  async function saveXPreview() {
    const prev = state.lastXPreview;
    if (!prev || !prev.data) return;
    const d = prev.data;
    const btn = $("btn-x-confirm-save");
    if (btn) btn.disabled = true;
    try {
      const created = await api("/api/v1/sources", {
        method: "POST",
        body: JSON.stringify({
          name: d.name || prev.targetURL,
          description: d.description || "",
          url: d.resolved_url || prev.targetURL,
          site_url: d.site_url || prev.targetURL,
          current_level: d.level_used || "L1",
          recipe_yaml: d.recipe_yaml,
          full_text: false,
          proxy_media: true,
          initial_items: d.preview_items || [],
        }),
      });
      toast(`已订阅「${d.name}」并自动复制 RSS 链接！`);
      copyText(created.feed_urls.rss, " X RSS 链接");
      $("x-preview-stage").classList.add("hidden");
      loadSocialStatus();
      loadHealthAndStats();
      loadSources();
    } catch (e) {
      toast("保存失败：" + e.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  $("btn-soc-x-preview").addEventListener("click", previewXTarget);
  $("btn-x-confirm-save").addEventListener("click", saveXPreview);
  $("btn-soc-x").addEventListener("click", () => {
    const targetURL = buildXTargetURL();
    if (!targetURL) return toast("请输入有效的 X 用户名、列表 ID 或链接");
    quickSocialDiscoverAndSubscribe(targetURL, targetURL);
  });
  $("soc-x-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") previewXTarget();
  });

  // Jump straight to Vault with platform preselected
  function jumpToVaultPlatform(domain) {
    switchTab("vault");
    selectVaultPlatform(domain);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  $("btn-x-open-vault").addEventListener("click", () => jumpToVaultPlatform("x.com"));
  document.querySelectorAll("[data-jump-vault]").forEach((btn) => {
    btn.addEventListener("click", () => jumpToVaultPlatform(btn.dataset.jumpVault));
  });

  async function quickSocialDiscoverAndSubscribe(targetURL, fallbackName, fullText = false, preferFallbackName = false) {
    toast("正在通过专属优化通道连接并订阅…");
    try {
      const d = await api("/api/v1/discover", {
        method: "POST",
        body: JSON.stringify({ url: targetURL, full_text: fullText, proxy_media: true }),
      });
      const resolvedName = preferFallbackName ? (fallbackName || d.name) : (d.name || fallbackName);
      if (d.error && !(d.preview_items && d.preview_items.length)) {
        openModal(
          "需要补充平台连接信息",
          `<div class="source-err-box mb-16">${esc(d.error)}</div>
           <p class="hint">你可以前往「账号与安全」同步对应平台的登录态 Cookie 或加速凭据，同步完成后系统即可自动拉取。</p>
           <div class="btn-row">
             <button id="m-go-vault" class="btn btn-primary" type="button">前往「账号与安全」配置</button>
             <button id="m-force-save" class="btn btn-glass" type="button">先保存此订阅源（稍后同步）</button>
           </div>`
        );
        $("m-go-vault").addEventListener("click", () => {
          closeModal();
          switchTab("vault");
        });
        $("m-force-save").addEventListener("click", async () => {
          try {
            const c = await api("/api/v1/sources", {
              method: "POST",
              body: JSON.stringify({
                name: resolvedName,
                description: d.description || "",
                url: d.resolved_url || targetURL,
                site_url: d.site_url || targetURL,
                current_level: d.level_used || "L1",
                recipe_yaml: d.recipe_yaml,
                full_text: fullText,
                proxy_media: true,
              }),
            });
            closeModal();
            toast("已保存订阅源，同步凭据后将自动唤醒更新");
            copyText(c.feed_urls.rss, " RSS 链接");
            loadSocialStatus();
            loadHealthAndStats();
            loadSources();
          } catch (err) {
            toast("保存失败：" + err.message);
          }
        });
        return;
      }
      const created = await api("/api/v1/sources", {
        method: "POST",
        body: JSON.stringify({
          name: resolvedName,
          description: d.description || "",
          url: d.resolved_url || targetURL,
          site_url: d.site_url || targetURL,
          current_level: d.level_used || "L1",
          recipe_yaml: d.recipe_yaml,
          full_text: fullText,
          proxy_media: true,
          initial_items: d.preview_items || [],
        }),
      });
      toast(`订阅成功（已获取 ${(d.preview_items || []).length} 条）！已复制 RSS 链接`);
      copyText(created.feed_urls.rss, " RSS 链接");
      loadSocialStatus();
      loadHealthAndStats();
      loadSources();
    } catch (e) {
      toast("订阅失败：" + e.message);
    }
  }

  // Other 4 platforms bindings
  $("btn-soc-bsky").addEventListener("click", () => {
    let v = $("soc-bsky-input").value.trim();
    if (!v) return toast("请输入 Bluesky 账号名");
    if (!v.startsWith("http")) v = "https://bsky.app/profile/" + v.replace(/^@/, "");
    quickSocialDiscoverAndSubscribe(v, v);
  });
  $("btn-soc-xhs").addEventListener("click", () => {
    let v = $("soc-xhs-input").value.trim();
    if (!v) return toast("请输入小红书主页链接或用户 ID");
    if (!v.startsWith("http")) v = "https://www.xiaohongshu.com/user/profile/" + v;
    quickSocialDiscoverAndSubscribe(v, "小红书订阅");
  });
  $("btn-soc-zhihu").addEventListener("click", () => {
    let v = $("soc-zhihu-input").value.trim();
    if (!v) return toast("请输入知乎专栏或个人主页链接");
    if (!v.startsWith("http://") && !v.startsWith("https://")) v = "https://" + v;
    quickSocialDiscoverAndSubscribe(v, "知乎订阅");
  });
  $("btn-soc-zhihu-hot").addEventListener("click", () => {
    quickSocialDiscoverAndSubscribe("https://www.zhihu.com/hot", "知乎热榜");
  });

  async function runWeChatSearch() {
    const q = $("wx-search-q").value.trim();
    if (!q) return toast("请输入公众号名称");
    $("wx-search-results").innerHTML = `<span class="hint-sm">正在搜索公众号…</span>`;
    try {
      const res = await api("/api/v1/social/wechat/search", {
        method: "POST",
        body: JSON.stringify({ query: q }),
      });
      if (!res.ok) {
        $("wx-search-results").innerHTML = `<div class="source-err-box">${esc(res.error || "搜索失败")}</div>`;
        return;
      }
      const accs = res.accounts || [];
      if (!accs.length) {
        $("wx-search-results").innerHTML = `<span class="hint-sm">未找到匹配的公众号</span>`;
        return;
      }
      $("wx-search-results").innerHTML = accs
        .map(
          (a, idx) => `<div class="list-row">
            <div style="min-width:0;">
              <strong>${esc(a.nickname)}</strong>
              <span class="pill pill-muted">${esc(a.alias || a.fakeid.slice(0, 8))}</span>
              <div class="hint-sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(a.signature || "微信公众号")}</div>
            </div>
            <button class="btn btn-sm btn-primary" data-wx-sub="${idx}" type="button">订阅</button>
          </div>`
        )
        .join("");
      $("wx-search-results").querySelectorAll("[data-wx-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const acc = accs[Number(btn.dataset.wxSub)];
          quickSocialDiscoverAndSubscribe(`wechat://${acc.fakeid}`, acc.nickname, true, true);
        });
      });
    } catch (e) {
      $("wx-search-results").innerHTML = `<div class="source-err-box">${esc(e.message)}</div>`;
    }
  }
  $("btn-wx-search").addEventListener("click", runWeChatSearch);
  $("wx-search-q").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runWeChatSearch();
  });

  // ============================================================================
  // Tab 3: My Subscriptions (我的订阅)
  // ============================================================================
  function renderSources() {
    const q = state.sourceQuery.trim().toLowerCase();
    const f = state.sourceFilter;
    const filtered = state.sources.filter((s) => {
      const badge = detectSourceBadge(s);
      const isImportedRSS = Array.isArray(s.tags) && s.tags.includes("imported-rss");
      if (f === "ok" && (s.last_status === "error" || s.last_status === "auth_expired")) return false;
      if (f === "attention" && s.last_status !== "error" && s.last_status !== "auth_expired" && s.enabled) return false;
      if (f === "imported" && !isImportedRSS) return false;
      if (f === "optimized" && !badge.isOpt) return false;
      if (f === "special" && s.type !== "newsletter" && s.type !== "push") return false;
      if (q) {
        const hay = `${s.name} ${s.url} ${s.slug} ${s.inbound_address || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      $("sources-container").innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
        <strong>${state.sources.length ? "没有符合筛选条件的订阅源" : "还没有任何订阅源"}</strong>
        <span>${state.sources.length ? "试试清空搜索关键词或切换筛选标签" : "前往「总览与建源」或「优化订阅」添加你的第一个订阅源"}</span>
      </div>`;
      return;
    }

    $("sources-container").innerHTML = filtered
      .map((s) => {
        const st = humanStatus(s.last_status);
        const badge = detectSourceBadge(s);
        const isImportedRSS = Array.isArray(s.tags) && s.tags.includes("imported-rss");
        const rssUrl = `${state.publicURL}/feeds/${s.slug}.xml`;
        const pollLabel = formatPollInterval(s.poll_interval_sec);
        const nextLabel = s.type === "web" ? formatNextFetch(s.next_fetch_at, s.enabled, s.last_status) : "";
        const nextTitle = s.next_fetch_at ? `下次计划刷新：${new Date(s.next_fetch_at).toLocaleString("zh-CN")}` : "";
        const lastTitle = s.last_fetch_at ? `上次刷新：${formatRelTime(s.last_fetch_at)}` : "尚未刷新";
        return `<div class="glass glass-interactive source-card">
          <div class="source-head">
            <div class="source-avatar" style="background:${badge.bg};">${esc(badge.txt)}</div>
            <div class="source-info">
              <div class="source-name">
                <span>${esc(s.name)}</span>
                <span class="pill ${st.cls}"><span class="dot ${st.dot}"></span>${esc(st.label)}</span>
                ${isImportedRSS ? `<span class="pill pill-muted">导入 RSS</span>` : ""}
                ${s.translation && s.translation.enabled ? `<span class="pill pill-info">${s.translation.mode === "translated_only" ? "仅译文" : "双语对照"} · ${esc(s.translation.target_lang || "zh-CN")}</span>` : ""}
                ${!s.enabled ? `<span class="pill pill-warn">已暂停</span>` : ""}
              </div>
              <div class="source-url" title="${esc(s.url || s.inbound_address || "")}">${esc(s.inbound_address || s.url || "推送通道")}</div>
            </div>
          </div>

          <div class="source-stats-line">
            <span>📄 ${s.item_count} 篇</span>
            <span>⚡ ${esc(humanLevel(s.current_level))}</span>
            <span>⏱ ${s.last_latency_ms || 0}ms</span>
            <span title="${esc(lastTitle)}">🔄 ${esc(pollLabel)}</span>
            ${nextLabel ? `<span title="${esc(nextTitle)}" data-next-fetch-iso="${esc(s.next_fetch_at || "")}" data-next-fetch-en="${s.enabled ? "1" : "0"}" data-next-fetch-st="${esc(s.last_status || "")}">⏰ ${esc(nextLabel)}</span>` : ""}
            ${s.full_text ? `<span>📖 全文</span>` : ""}
          </div>

          ${s.last_error ? `<div class="source-err-box">${esc(s.last_error)}</div>` : ""}

          <div class="source-actions">
            <button class="btn btn-sm btn-primary" data-copy="${esc(rssUrl)}" type="button">复制 RSS</button>
            <button class="btn btn-sm btn-glass" data-items="${s.id}" type="button">在线阅读</button>
            <button class="btn btn-sm btn-glass" data-formats="${s.id}" type="button">更多格式</button>
            ${s.type === "web" ? `<button class="btn btn-sm btn-glass" data-fetch="${s.id}" type="button">立即更新</button>` : ""}
            ${s.type === "newsletter" ? `<button class="btn btn-sm btn-glass" data-test-nl="${s.id}" type="button">测试收信</button>` : ""}
            ${s.type === "push" ? `<button class="btn btn-sm btn-glass" data-push-info="${s.id}" type="button">接入参数</button>` : ""}
            <button class="btn btn-sm btn-glass" data-settings="${s.id}" type="button">设置</button>
            ${s.type === "web" ? `<button class="btn btn-sm btn-glass" data-recipe="${s.id}" type="button">规则 v${s.recipe_version}</button>` : ""}
            <button class="btn btn-sm btn-danger" data-del="${s.id}" type="button">删除</button>
          </div>
        </div>`;
      })
      .join("");

    const box = $("sources-container");
    box.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => copyText(b.dataset.copy, " RSS 链接")));
    box.querySelectorAll("[data-items]").forEach((b) => b.addEventListener("click", () => openItemsModal(b.dataset.items)));
    box.querySelectorAll("[data-formats]").forEach((b) => b.addEventListener("click", () => openFormatsModal(b.dataset.formats)));
    box.querySelectorAll("[data-settings]").forEach((b) => b.addEventListener("click", () => openSettingsModal(b.dataset.settings)));
    box.querySelectorAll("[data-recipe]").forEach((b) => b.addEventListener("click", () => openRecipeModal(b.dataset.recipe)));
    box.querySelectorAll("[data-push-info]").forEach((b) => b.addEventListener("click", () => openPushInfoModal(b.dataset.pushInfo)));
    box.querySelectorAll("[data-fetch]").forEach((b) =>
      b.addEventListener("click", async () => {
        b.disabled = true;
        b.textContent = "更新中…";
        try {
          const out = await api(`/api/v1/sources/${b.dataset.fetch}/fetch`, { method: "POST" });
          toast(`更新完成：${humanStatus(out.status).label}（新增 ${out.items_new} 篇 · ${out.latency_ms}ms）`);
          loadSources();
          loadHealthAndStats();
        } catch (e) {
          toast("更新失败：" + e.message);
        } finally {
          b.disabled = false;
          b.textContent = "立即更新";
        }
      })
    );
    box.querySelectorAll("[data-test-nl]").forEach((b) =>
      b.addEventListener("click", async () => {
        b.disabled = true;
        try {
          await api(`/api/v1/sources/${b.dataset.testNl}/test-email`, { method: "POST", body: JSON.stringify({}) });
          toast("测试邮件已入库为最新文章！");
          loadSources();
          loadHealthAndStats();
        } catch (e) {
          toast("测试收信失败：" + e.message);
        } finally {
          b.disabled = false;
        }
      })
    );
    box.querySelectorAll("[data-del]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("确认删除此订阅源及其归档内容？")) return;
        b.disabled = true;
        try {
          await api(`/api/v1/sources/${b.dataset.del}`, { method: "DELETE" });
          toast("订阅源已删除");
          loadSources();
          loadHealthAndStats();
        } catch (e) {
          toast("删除失败：" + e.message);
          b.disabled = false;
        }
      })
    );
  }

  // Keep relative next-fetch countdown labels fresh without full re-render
  setInterval(() => {
    document.querySelectorAll("[data-next-fetch-iso]").forEach((el) => {
      const lbl = formatNextFetch(
        el.dataset.nextFetchIso,
        el.dataset.nextFetchEn === "1",
        el.dataset.nextFetchSt
      );
      el.textContent = `⏰ ${lbl}`;
    });
  }, 30000);

  async function loadSources() {
    try {
      const res = await api("/api/v1/sources");
      state.publicURL = res.public_url || window.location.origin;
      state.sources = res.sources || [];
      $("dock-sources-count").textContent = state.sources.length;
      updateTranslateDockBadge();
      renderSources();
    } catch (e) {
      $("sources-container").innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
    }
  }

  $("btn-refresh-sources").addEventListener("click", loadSources);
  const debouncedRenderSources = debounce(renderSources, 120);
  $("sources-search").addEventListener("input", (e) => {
    state.sourceQuery = e.target.value;
    debouncedRenderSources();
  });
  document.querySelectorAll("[data-sfilter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sourceFilter = btn.dataset.sfilter;
      document.querySelectorAll("[data-sfilter]").forEach((b) => b.classList.toggle("active", b === btn));
      renderSources();
    });
  });

  // Modals for Sources: Formats, Reader, Settings, Recipe, Push
  function openFormatsModal(sourceID) {
    const s = state.sources.find((x) => x.id === sourceID);
    if (!s) return;
    const rss = `${state.publicURL}/feeds/${s.slug}.xml`;
    const atom = `${state.publicURL}/feeds/${s.slug}.atom`;
    const json = `${state.publicURL}/feeds/${s.slug}.json`;
    const feedScheme = rss.replace(/^https?:\/\//i, "feed://");
    openModal(
      `订阅地址 · ${s.name}`,
      `<p class="hint">可复制以下任意格式添加到你的 RSS 阅读器，或直接唤起本机阅读器 App。</p>
       <div class="form-row"><label>RSS 2.0（最通用推荐）</label><div class="inline-form"><input type="text" readonly value="${esc(rss)}" /><button class="btn btn-sm btn-primary" data-mcopy="${esc(rss)}" type="button">复制</button></div></div>
       <div class="form-row"><label>Atom 1.0</label><div class="inline-form"><input type="text" readonly value="${esc(atom)}" /><button class="btn btn-sm btn-glass" data-mcopy="${esc(atom)}" type="button">复制</button></div></div>
       <div class="form-row"><label>JSON Feed 1.1</label><div class="inline-form"><input type="text" readonly value="${esc(json)}" /><button class="btn btn-sm btn-glass" data-mcopy="${esc(json)}" type="button">复制</button></div></div>
       <div class="btn-row mt-16">
         <a class="btn btn-primary" href="${esc(feedScheme)}">在默认阅读器中打开 (feed://)</a>
         <a class="btn btn-glass" href="${esc(rss)}" target="_blank" rel="noopener noreferrer">查看 XML 原文</a>
       </div>`
    );
    $("modal-body").querySelectorAll("[data-mcopy]").forEach((b) => b.addEventListener("click", () => copyText(b.dataset.mcopy, "订阅链接")));
  }

  async function openItemsModal(sourceID, rawMode = false) {
    const src = state.sources.find((x) => x.id === sourceID);
    const hasTr = Boolean(src && src.translation && src.translation.enabled);
    openModal(`在线阅读 · ${src ? src.name : ""}`, `<div class="empty-state">正在加载已收录内容…</div>`);
    try {
      const qs = rawMode ? "limit=25&raw=1" : "limit=25";
      const res = await api(`/api/v1/sources/${sourceID}/items?${qs}`);
      const items = res.items || [];
      const toggleBar = hasTr
        ? `<div class="flex-between mb-16" style="padding:8px 12px;border-radius:var(--radius-md);background:var(--surface-2);border:1px solid var(--border);">
            <span class="hint-sm" style="margin:0;">当前显示：<strong>${rawMode ? "原始语言（?raw=1）" : src.translation.mode === "translated_only" ? "仅译文" : "双语对照"}</strong></span>
            <button id="btn-reader-toggle-raw" class="btn btn-sm btn-glass" type="button">${rawMode ? "切换到译文 / 双语" : "查看原文 (?raw=1)"}</button>
          </div>`
        : "";
      if (!items.length) {
        $("modal-body").innerHTML = `${toggleBar}<div class="empty-state"><strong>暂无已收录文章</strong><span>可点击卡片上的「立即更新」拉取最新内容</span></div>`;
      } else {
        $("modal-body").innerHTML =
          toggleBar +
          items
            .map((it) => {
              const safeHTML = it.content_html ? sanitizeReaderHTML(it.content_html) : `<p>${esc(it.summary || it.content_text || "")}</p>`;
              return `<article class="reader-article">
                <h4><a href="${esc(safeHref(it.canonical_url))}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a></h4>
                <div class="hint-sm">${esc(it.author || "")}${it.author ? " · " : ""}${esc(formatRelTime(it.published_at))} · <a href="${esc(safeHref(it.canonical_url))}" target="_blank" rel="noopener noreferrer">查看原文 ↗</a></div>
                <div class="reader-content">${safeHTML}</div>
              </article>`;
            })
            .join("");
      }
      if ($("btn-reader-toggle-raw")) {
        $("btn-reader-toggle-raw").addEventListener("click", () => openItemsModal(sourceID, !rawMode));
      }
    } catch (e) {
      $("modal-body").innerHTML = `<div class="source-err-box">${esc(e.message)}</div>`;
    }
  }

  function openSingleItemReader(item) {
    const safeHTML = item.content_html ? sanitizeReaderHTML(item.content_html) : `<p>${esc(item.summary || item.content_text || "")}</p>`;
    openModal(
      item.title || "文章阅读",
      `<div class="hint-sm mb-16">${esc(item.author || "")}${item.author ? " · " : ""}${esc(formatRelTime(item.published_at))} · <a href="${esc(safeHref(item.canonical_url))}" target="_blank" rel="noopener noreferrer">打开原文 ↗</a></div>
       <div class="reader-content">${safeHTML}</div>`
    );
  }

  async function openSettingsModal(sourceID) {
    const src = state.sources.find((x) => x.id === sourceID);
    if (!src) return;
    if (!state.translators.length) {
      try {
        const trRes = await api("/api/v1/translators");
        state.translators = trRes.translators || [];
      } catch {}
    }
    const pollMin = Math.max(1, Math.min(1440, Math.round((src.poll_interval_sec || 1800) / 60)));
    const tr = src.translation || { enabled: false, translator_id: "", target_lang: "zh-CN", mode: "bilingual", translate_body: true };
    const trOpts = [
      `<option value="" ${!tr.translator_id ? "selected" : ""}>跟随默认翻译引擎</option>`,
      ...state.translators.map(
        (e) => `<option value="${esc(e.id)}" ${tr.translator_id === e.id ? "selected" : ""}>${esc(e.name)} (${esc(humanTranslatorProvider(e.provider))})</option>`
      ),
    ].join("");
    const lastStr = src.last_fetch_at ? formatRelTime(src.last_fetch_at) : "尚未刷新";
    const nextStr = src.type === "web" ? formatNextFetch(src.next_fetch_at, src.enabled, src.last_status) : "被动接收";
    openModal(
      `订阅设置 · ${src.name}`,
      `<div class="form-row"><label>显示名称</label><input id="ms-name" type="text" value="${esc(src.name)}" /></div>
       <div class="form-row">
         <label>自动刷新频率（分钟，1 ~ 1440）</label>
         <input id="ms-poll" type="number" min="1" max="1440" value="${pollMin}" />
         <div class="quick-examples" style="margin-top:8px;">
           <span>快捷：</span>
           <button class="chip-btn" data-ms-poll="1" type="button">1 分钟</button>
           <button class="chip-btn" data-ms-poll="5" type="button">5 分钟</button>
           <button class="chip-btn" data-ms-poll="10" type="button">10 分钟</button>
           <button class="chip-btn" data-ms-poll="15" type="button">15 分钟</button>
           <button class="chip-btn" data-ms-poll="30" type="button">30 分钟</button>
           <button class="chip-btn" data-ms-poll="60" type="button">1 小时</button>
           <button class="chip-btn" data-ms-poll="180" type="button">3 小时</button>
           <button class="chip-btn" data-ms-poll="720" type="button">12 小时</button>
           <button class="chip-btn" data-ms-poll="1440" type="button">24 小时</button>
         </div>
         <div class="hint-sm" style="margin-top:6px;">上次刷新：${esc(lastStr)} · 下次计划：${esc(nextStr)}（严格按设定间隔刷新，保存后立即生效）</div>
       </div>
       <div class="switch-group mb-16">
         <label class="toggle-pill"><input id="ms-enabled" type="checkbox" ${src.enabled ? "checked" : ""} /> 开启自动更新</label>
         <label class="toggle-pill"><input id="ms-fulltext" type="checkbox" ${src.full_text ? "checked" : ""} /> 自动抓取全文</label>
         <label class="toggle-pill"><input id="ms-proxy" type="checkbox" ${src.proxy_media ? "checked" : ""} /> 防盗链图片中转</label>
         <label class="toggle-pill"><input id="ms-autoheal" type="checkbox" ${src.auto_heal ? "checked" : ""} /> 网页改版自动修复</label>
       </div>
       <details class="glass-disclosure mb-16" ${tr.enabled ? "open" : ""}>
         <summary>智能翻译设置（${tr.enabled ? (tr.mode === "translated_only" ? "仅译文" : "双语对照") + " · " + esc(tr.target_lang || "zh-CN") : "未开启"}）</summary>
         ${!state.translators.length ? `<div class="hint-sm" style="margin:6px 0;color:var(--warn-text);">尚未导入翻译引擎：请先在「智能翻译」中导入 API 或一键启用 Google 免密翻译后再开启。</div>` : ""}
         <div class="switch-group" style="margin:8px 0 10px;">
           <label class="toggle-pill"><input id="ms-tr-enabled" type="checkbox" ${tr.enabled ? "checked" : ""} ${!state.translators.length && !tr.enabled ? "disabled" : ""} /> 为此订阅启用翻译</label>
           <label class="toggle-pill"><input id="ms-tr-body" type="checkbox" ${tr.translate_body !== false ? "checked" : ""} /> 同时翻译摘要与正文</label>
         </div>
         <div class="tr-form-grid">
           <div class="form-row">
             <label>展示模式</label>
             <select id="ms-tr-mode">
               <option value="bilingual" ${tr.mode !== "translated_only" ? "selected" : ""}>双语对照（译文 + 原文）</option>
               <option value="translated_only" ${tr.mode === "translated_only" ? "selected" : ""}>仅提供译文</option>
             </select>
           </div>
           <div class="form-row">
             <label>目标语言</label>
             <select id="ms-tr-lang">${buildLangOptionsHTML(tr.target_lang || "zh-CN")}</select>
           </div>
         </div>
         <div class="form-row">
           <label>翻译引擎</label>
           <select id="ms-tr-engine">${trOpts}</select>
         </div>
       </details>
       <details class="glass-disclosure mb-16">
         <summary>🌐 网络出口策略（可选）</summary>
         <div class="form-row"><label>出口模式（direct 直连 / residential 住宅代理 / proxy:socks5://...）</label><input id="ms-egress" type="text" value="${esc(src.egress_profile || "direct")}" /></div>
       </details>
       <div class="btn-row">
         <button id="ms-save" class="btn btn-primary" type="button">保存设置</button>
         ${src.type === "web" ? `<button id="ms-heal" class="btn btn-warn" type="button">尝试自动修复规则</button>` : ""}
       </div>`
    );
    $("modal-body").querySelectorAll("[data-ms-poll]").forEach((btn) =>
      btn.addEventListener("click", () => {
        $("ms-poll").value = btn.dataset.msPoll;
      })
    );
    $("ms-save").addEventListener("click", async () => {
      const nameVal = $("ms-name").value.trim();
      if (!nameVal) return toast("订阅源名称不能为空");
      const trOn = $("ms-tr-enabled").checked;
      if (trOn && !state.translators.length) {
        return toast("请先在「智能翻译」中导入至少一个翻译引擎");
      }
      const saveBtn = $("ms-save");
      saveBtn.disabled = true;
      try {
        const rawMins = parseInt($("ms-poll").value, 10);
        const mins = Math.max(1, Math.min(1440, isNaN(rawMins) ? 30 : rawMins));
        await api(`/api/v1/sources/${sourceID}`, {
          method: "PUT",
          body: JSON.stringify({
            name: nameVal,
            egress_profile: $("ms-egress").value.trim() || "direct",
            poll_interval_sec: mins * 60,
            enabled: $("ms-enabled").checked,
            full_text: $("ms-fulltext").checked,
            auto_heal: $("ms-autoheal").checked,
            proxy_media: $("ms-proxy").checked,
          }),
        });
        await api(`/api/v1/sources/${sourceID}/translation`, {
          method: "PUT",
          body: JSON.stringify({
            enabled: trOn,
            translator_id: $("ms-tr-engine").value,
            target_lang: $("ms-tr-lang").value,
            mode: $("ms-tr-mode").value,
            translate_body: $("ms-tr-body").checked,
          }),
        });
        toast(`设置已保存：每 ${mins} 分钟自动刷新`);
        closeModal();
        loadSources();
      } catch (e) {
        toast("保存失败：" + e.message);
        saveBtn.disabled = false;
      }
    });
    if ($("ms-heal")) {
      $("ms-heal").addEventListener("click", async () => {
        $("ms-heal").disabled = true;
        toast("正在执行智能自愈修复…");
        try {
          const out = await api(`/api/v1/sources/${sourceID}/heal`, { method: "POST" });
          toast(out.healed ? `修复成功！已升级至规则 v${out.new_version}` : `暂未修复：${out.error || ""}`);
          closeModal();
          loadSources();
          loadHealthAndStats();
        } catch (e) {
          toast("修复失败：" + e.message);
        } finally {
          if ($("ms-heal")) $("ms-heal").disabled = false;
        }
      });
    }
  }

  function openPushInfoModal(sourceID) {
    const src = state.sources.find((x) => x.id === sourceID);
    if (!src) return;
    const ingestURL = `${state.publicURL}/api/v1/ingest/${src.id}`;
    const snippet = `curl -X POST "${ingestURL}" \\\n  -H "Authorization: Bearer ${src.push_token}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"items":[{"title":"示例条目","canonical_url":"https://example.com/1","summary":"由浏览器伴侣或 Webhook 推送"}]}'`;
    openModal(
      `推送接入参数 · ${src.name}`,
      `<div class="form-row"><label>Source ID（填入浏览器伴侣扩展）</label><input type="text" readonly value="${esc(src.id)}" /></div>
       <div class="form-row"><label>Push Token</label><input type="text" readonly value="${esc(src.push_token)}" /></div>
       <div class="form-row"><label>Webhook / Curl 调用示例</label><textarea rows="6" readonly class="code-area">${esc(snippet)}</textarea></div>`
    );
  }

  async function openRecipeModal(sourceID) {
    const src = state.sources.find((x) => x.id === sourceID);
    const vers = await api(`/api/v1/sources/${sourceID}/recipes`);
    const verButtons = (vers.versions || [])
      .map(
        (v) => `<div class="list-row">
          <div><strong>v${v.version}</strong> <span class="pill pill-muted">${esc(v.reason)}</span> <span class="hint-sm">${esc(formatRelTime(v.created_at))}</span></div>
          <button class="btn btn-sm btn-glass" data-rb="${v.version}" type="button">回滚到此版本</button>
        </div>`
      )
      .join("");
    openModal(
      `高级抓取规则 · ${src ? src.name : ""}`,
      `<div class="form-row"><label>声明式 Recipe (YAML)</label><textarea id="m-recipe-yaml" rows="12" class="code-area">${esc(src ? src.recipe_yaml : "")}</textarea></div>
       <button id="m-save-recipe" class="btn btn-primary" type="button">校验并保存为新版本</button>
       <div class="divider"></div>
       <h4>历史版本与一键回滚</h4>
       <div class="list-stack">${verButtons || "<span class='hint-sm'>暂无历史版本</span>"}</div>`
    );
    $("m-save-recipe").addEventListener("click", async () => {
      const btn = $("m-save-recipe");
      btn.disabled = true;
      try {
        const res = await api(`/api/v1/sources/${sourceID}/recipe`, {
          method: "PUT",
          body: JSON.stringify({ recipe_yaml: $("m-recipe-yaml").value, reason: "manual_ui" }),
        });
        toast(`已保存为规则 v${res.version}`);
        closeModal();
        loadSources();
      } catch (e) {
        toast("YAML 格式有误：" + e.message);
        btn.disabled = false;
      }
    });
    $("modal-body").querySelectorAll("[data-rb]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const v = btn.dataset.rb;
        btn.disabled = true;
        try {
          await api(`/api/v1/sources/${sourceID}/recipes/${v}/rollback`, { method: "POST" });
          toast(`已回滚至规则 v${v}`);
          closeModal();
          loadSources();
        } catch (e) {
          toast("回滚失败：" + e.message);
          btn.disabled = false;
        }
      })
    );
  }

  // ============================================================================
  // Tab 4: Smart RSS Translation Studio (智能翻译 · 大模型 / DeepL / Google / Azure)
  // ============================================================================
  const TR_LANGS = [
    ["zh-CN", "简体中文"],
    ["zh-TW", "繁體中文"],
    ["en", "English"],
    ["ja", "日本語"],
    ["ko", "한국어"],
    ["fr", "Français"],
    ["de", "Deutsch"],
    ["es", "Español"],
  ];

  function buildLangOptionsHTML(selected) {
    return TR_LANGS.map(([code, label]) => `<option value="${code}" ${code === selected ? "selected" : ""}>${label} (${code})</option>`).join("");
  }

  function humanTranslatorProvider(p) {
    const map = {
      llm: "大模型 API",
      deepl: "DeepL API",
      google: "Google 翻译",
      azure: "微软 Azure",
    };
    return map[p] || p || "翻译引擎";
  }

  function updateTranslateDockBadge() {
    const el = $("dock-translate-count");
    if (!el) return;
    const cnt = (state.sources || []).filter((s) => s.translation && s.translation.enabled).length;
    el.textContent = cnt;
  }

  const TR_PROVIDER_META = {
    llm: {
      guide: "<strong>大模型翻译（OpenAI 兼容）：</strong>支持 DeepSeek、OpenAI、Gemini、OpenRouter、硅基流动及本地 Ollama。语境理解强、支持术语定制，单次请求批量翻译整篇文章所有段落。",
      namePh: "例如：DeepSeek 智能翻译",
      urlLabel: "API Base URL",
      urlPh: "https://api.deepseek.com/v1",
      keyLabel: "API Key",
      keyPh: "sk-...",
      showPresets: true,
      showModel: true,
      showRegion: false,
      showPrompt: true,
    },
    deepl: {
      guide: "<strong>DeepL 机翻 API：</strong>支持官方 Free API（密钥以 <code>:fx</code> 结尾自动路由至免费端点）、Pro API，也可在 Base URL 中填入自建 <code>DeepLX</code> 地址。",
      namePh: "例如：DeepL Free 翻译",
      urlLabel: "自定义端点 Base URL（官方 API 留空自动识别，自建 DeepLX 时填写）",
      urlPh: "留空自动区分 Free/Pro，或填 https://deeplx.myvps.com/translate",
      keyLabel: "DeepL Auth Key（自建无密 DeepLX 可留空）",
      keyPh: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx:fx",
      showPresets: false,
      showModel: false,
      showRegion: false,
      showPrompt: false,
    },
    google: {
      guide: "<strong>Google 翻译：</strong>填入 Google Cloud Translation v2 API Key 启用官方配额；<strong>留空 API Key 则自动启用免密免费快速通道</strong>，零成本开箱即用。",
      namePh: "例如：Google 快速翻译",
      urlLabel: "自定义接口地址（默认留空即可）",
      urlPh: "留空使用 Google 官方端点",
      keyLabel: "Google Cloud API Key（留空即使用免密免费快速通道）",
      keyPh: "留空免费直连，或填 AIza...",
      showPresets: false,
      showModel: false,
      showRegion: false,
      showPrompt: false,
    },
    azure: {
      guide: "<strong>微软 Azure Translator v3：</strong>高速稳定的企业级神经网络机翻，免费档每月提供 200 万字符额度，请填入 API Key 与对应服务区域（Region）。",
      namePh: "例如：微软 Azure 翻译",
      urlLabel: "自定义端点 URL（默认留空即可）",
      urlPh: "https://api.cognitive.microsofttranslator.com/translate",
      keyLabel: "Azure Subscription Key",
      keyPh: "输入 Azure 密钥…",
      showPresets: false,
      showModel: false,
      showRegion: true,
      showPrompt: false,
    },
  };

  const LLM_TR_PRESETS = {
    deepseek: { name: "DeepSeek 翻译", url: "https://api.deepseek.com/v1", model: "deepseek-chat" },
    openai: { name: "OpenAI GPT-4o-mini", url: "https://api.openai.com/v1", model: "gpt-4o-mini" },
    gemini: { name: "Gemini 2.5 Flash", url: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash" },
    openrouter: { name: "OpenRouter 翻译", url: "https://openrouter.ai/api/v1", model: "google/gemini-2.5-flash" },
    siliconflow: { name: "硅基流动 Qwen", url: "https://api.siliconflow.cn/v1", model: "Qwen/Qwen2.5-7B-Instruct" },
    ollama: { name: "本地 Ollama", url: "http://127.0.0.1:11434/v1", model: "qwen2.5:7b" },
  };

  function selectTrProvider(prov, preserveInputs = false) {
    const prev = state.trProvider;
    state.trProvider = prov || "llm";
    document.querySelectorAll("[data-tr-prov]").forEach((b) => b.classList.toggle("active", b.dataset.trProv === state.trProvider));
    const m = TR_PROVIDER_META[state.trProvider] || TR_PROVIDER_META.llm;
    $("tr-provider-guide").innerHTML = m.guide;
    $("tr-name").placeholder = m.namePh;
    $("tr-baseurl-label").textContent = m.urlLabel;
    $("tr-base-url").placeholder = m.urlPh;
    $("tr-apikey-label").textContent = m.keyLabel;
    $("tr-api-key").placeholder = m.keyPh;
    $("tr-llm-presets").classList.toggle("hidden", !m.showPresets);
    $("tr-model-row").classList.toggle("hidden", !m.showModel);
    $("tr-region-row").classList.toggle("hidden", !m.showRegion);
    $("tr-prompt-box").classList.toggle("hidden", !m.showPrompt);
    // Avoid carrying a previous provider's Base URL / Model (e.g. DeepSeek URL into Google tab)
    if (!preserveInputs && prev !== state.trProvider && !$("tr-edit-id").value.trim()) {
      $("tr-base-url").value = "";
      $("tr-model").value = "";
      $("tr-region").value = "";
      $("tr-test-result").classList.add("hidden");
    }
  }

  function resetTranslatorForm() {
    $("tr-edit-id").value = "";
    $("tr-form-title").textContent = "导入翻译引擎 API";
    $("tr-name").value = "";
    $("tr-base-url").value = "";
    $("tr-model").value = "";
    $("tr-api-key").value = "";
    $("tr-region").value = "";
    $("tr-system-prompt").value = "";
    $("tr-default-lang").value = "zh-CN";
    $("tr-is-default").checked = state.translators.length === 0;
    $("btn-tr-cancel-edit").classList.add("hidden");
    $("tr-test-result").classList.add("hidden");
  }

  function populateTranslatorFormForEdit(tr) {
    selectTrProvider(tr.provider, true);
    $("tr-edit-id").value = tr.id;
    $("tr-form-title").textContent = `编辑翻译引擎 · ${tr.name}`;
    $("tr-name").value = tr.name || "";
    $("tr-base-url").value = tr.base_url || "";
    $("tr-model").value = tr.model || "";
    $("tr-api-key").value = "";
    $("tr-region").value = "";
    $("tr-system-prompt").value = tr.system_prompt || "";
    $("tr-default-lang").value = tr.default_target_lang || "zh-CN";
    $("tr-is-default").checked = Boolean(tr.is_default);
    $("btn-tr-cancel-edit").classList.remove("hidden");
    $("tr-test-result").classList.add("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderTranslatorsList() {
    const box = $("tr-engines-list");
    if (!box) return;
    if (!state.translators.length) {
      box.innerHTML = `<div class="empty-state">
        <strong>尚未导入任何翻译引擎</strong>
        <span>可在左侧导入 DeepSeek / OpenAI / DeepL / Google 等 API，也可点击下方一键添加开箱即用的 Google 免密快速翻译。</span>
        <div style="margin-top:12px;">
          <button id="btn-tr-quick-google" class="btn btn-sm btn-primary" type="button">一键添加 Google 免密快速翻译</button>
        </div>
      </div>`;
      if ($("btn-tr-quick-google")) {
        $("btn-tr-quick-google").addEventListener("click", async () => {
          try {
            await api("/api/v1/translators", {
              method: "POST",
              body: JSON.stringify({
                name: "Google 免密快速翻译",
                provider: "google",
                default_target_lang: "zh-CN",
                is_default: true,
              }),
            });
            toast("已添加「Google 免密快速翻译」并设为默认引擎！");
            await loadTranslationWorkspace();
          } catch (e) {
            toast("添加失败：" + e.message);
          }
        });
      }
      return;
    }

    box.innerHTML = state.translators
      .map((t) => {
        const keyBadge = t.has_api_key
          ? `<span class="pill pill-muted">密钥 ${esc(t.api_key_hint)}</span>`
          : t.provider === "google"
          ? `<span class="pill pill-ok">免密免费通道</span>`
          : `<span class="pill pill-warn">未填密钥</span>`;
        return `<div class="tr-engine-card ${t.is_default ? "is-default" : ""}">
          <div class="flex-between">
            <div class="btn-row" style="gap:6px;">
              <strong>${esc(t.name)}</strong>
              <span class="pill pill-info">${esc(humanTranslatorProvider(t.provider))}</span>
              ${t.is_default ? `<span class="pill pill-ok">默认引擎</span>` : ""}
            </div>
            ${keyBadge}
          </div>
          <div class="hint-sm" style="margin:0;word-break:break-all;">
            ${t.model ? `模型：<code>${esc(t.model)}</code> · ` : ""}默认目标语言：<code>${esc(t.default_target_lang || "zh-CN")}</code>${t.base_url ? ` · ${esc(t.base_url)}` : ""}
          </div>
          <div class="btn-row">
            <button class="btn btn-sm btn-glass" data-tr-test-id="${esc(t.id)}" type="button">测试</button>
            ${!t.is_default ? `<button class="btn btn-sm btn-glass" data-tr-def-id="${esc(t.id)}" type="button">设为默认</button>` : ""}
            <button class="btn btn-sm btn-glass" data-tr-edit-id="${esc(t.id)}" type="button">编辑</button>
            <button class="btn btn-sm btn-danger" data-tr-del-id="${esc(t.id)}" type="button">删除</button>
          </div>
        </div>`;
      })
      .join("");

    box.querySelectorAll("[data-tr-test-id]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const orig = btn.textContent;
        btn.disabled = true;
        btn.textContent = "测试中…";
        try {
          const r = await api("/api/v1/translators/test", {
            method: "POST",
            body: JSON.stringify({ translator_id: btn.dataset.trTestId }),
          });
          if (r.ok) {
            toast(`连通成功 (${r.latency_ms}ms)：${r.sample_out}`);
          } else {
            toast(`测试失败：${r.error || "未知错误"}`);
          }
        } catch (e) {
          toast("测试失败：" + e.message);
        } finally {
          btn.disabled = false;
          btn.textContent = orig;
        }
      })
    );
    box.querySelectorAll("[data-tr-def-id]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          await api(`/api/v1/translators/${btn.dataset.trDefId}/default`, { method: "POST" });
          toast("已切换默认翻译引擎");
          await loadTranslationWorkspace();
        } catch (e) {
          toast("切换失败：" + e.message);
          btn.disabled = false;
        }
      })
    );
    box.querySelectorAll("[data-tr-edit-id]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const found = state.translators.find((x) => x.id === btn.dataset.trEditId);
        if (found) populateTranslatorFormForEdit(found);
      })
    );
    box.querySelectorAll("[data-tr-del-id]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("确认移除此翻译引擎配置？")) return;
        btn.disabled = true;
        try {
          await api(`/api/v1/translators/${btn.dataset.trDelId}`, { method: "DELETE" });
          toast("已删除翻译引擎");
          await loadTranslationWorkspace();
        } catch (e) {
          toast("删除失败：" + e.message);
          btn.disabled = false;
        }
      })
    );
  }

  function renderTranslateSourcesList() {
    const box = $("tr-sources-list");
    if (!box) return;
    const q = state.trSourceQuery.trim().toLowerCase();
    const f = state.trSourceFilter;

    const list = (state.sources || []).filter((s) => {
      const enabled = Boolean(s.translation && s.translation.enabled);
      if (f === "enabled" && !enabled) return false;
      if (f === "disabled" && enabled) return false;
      if (q) {
        const hay = `${s.name} ${s.url} ${s.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!list.length) {
      box.innerHTML = `<div class="empty-state">
        <strong>${state.sources.length ? "没有匹配的订阅源" : "暂无可翻译的订阅源"}</strong>
        <span>${state.sources.length ? "请调整搜索关键词或切换筛选标签" : "先前往「总览与建源」或「优化订阅」添加任意 RSS 订阅，再回来精准开启翻译。"}</span>
      </div>`;
      return;
    }

    const engineChoicesHTML = (selectedID) =>
      [
        `<option value="" ${!selectedID ? "selected" : ""}>默认引擎</option>`,
        ...state.translators.map(
          (e) => `<option value="${esc(e.id)}" ${selectedID === e.id ? "selected" : ""}>${esc(e.name)}</option>`
        ),
      ].join("");

    box.innerHTML = list
      .map((s) => {
        const badge = detectSourceBadge(s);
        const tr = s.translation || {
          enabled: false,
          translator_id: "",
          target_lang: "zh-CN",
          mode: "bilingual",
          translate_body: true,
        };
        const isOn = Boolean(tr.enabled);
        const isBusy = state.translatingSourceIds.has(s.id);
        const mode = tr.mode === "translated_only" ? "translated_only" : "bilingual";
        const rssUrl = `${state.publicURL}/feeds/${s.slug}.xml`;
        return `<div class="tr-source-row ${isOn ? "tr-enabled" : ""}" data-tr-src-row="${esc(s.id)}">
          <div class="tr-source-top">
            <div class="tr-source-meta">
              <div class="source-avatar" style="background:${badge.bg};width:34px;height:34px;font-size:14px;">${esc(badge.txt)}</div>
              <div style="min-width:0;">
                <div class="btn-row" style="gap:6px;">
                  <strong>${esc(s.name)}</strong>
                  <span class="pill ${isOn ? "pill-ok" : "pill-muted"}">${isOn ? (mode === "translated_only" ? "仅译文" : "双语对照") + " · " + esc(tr.target_lang || "zh-CN") : "原文直出"}</span>
                  <span class="hint-sm" style="margin:0;">${s.item_count} 篇</span>
                </div>
                <div class="source-url" title="${esc(s.url || "")}">${esc(s.url || s.inbound_address || "推送订阅")}</div>
              </div>
            </div>
            <label class="tr-switch-label">
              <input type="checkbox" data-tr-enable="${esc(s.id)}" ${isOn ? "checked" : ""} />
              <span>启用翻译</span>
            </label>
          </div>

          <div class="tr-source-controls">
            <div class="tr-mode-switch" role="group" aria-label="翻译输出模式">
              <button class="tr-mode-btn ${mode === "bilingual" ? "active" : ""}" data-tr-mode-set="bilingual" data-tr-sid="${esc(s.id)}" type="button">双语对照</button>
              <button class="tr-mode-btn ${mode === "translated_only" ? "active" : ""}" data-tr-mode-set="translated_only" data-tr-sid="${esc(s.id)}" type="button">仅译文</button>
            </div>

            <select class="tr-inline-select" data-tr-lang-sel="${esc(s.id)}" title="目标翻译语言">
              ${buildLangOptionsHTML(tr.target_lang || "zh-CN")}
            </select>

            <select class="tr-inline-select" data-tr-eng-sel="${esc(s.id)}" title="指定翻译引擎">
              ${engineChoicesHTML(tr.translator_id || "")}
            </select>

            <select class="tr-inline-select" data-tr-scope-sel="${esc(s.id)}" title="翻译内容范围">
              <option value="1" ${tr.translate_body !== false ? "selected" : ""}>标题 + 正文/摘要</option>
              <option value="0" ${tr.translate_body === false ? "selected" : ""}>仅翻译标题</option>
            </select>

            <div class="btn-row" style="margin-left:auto;">
              <button class="btn btn-sm btn-primary" data-tr-run-now="${esc(s.id)}" type="button" ${!isOn || isBusy ? "disabled" : ""}>${isBusy ? "翻译中…" : "立即翻译"}</button>
              <button class="btn btn-sm btn-glass" data-tr-read="${esc(s.id)}" type="button">在线阅读</button>
              <button class="btn btn-sm btn-glass" data-tr-copy="${esc(rssUrl)}" type="button">复制 RSS</button>
            </div>
          </div>
        </div>`;
      })
      .join("");

    const saveRow = async (sid, overrides = {}) => {
      const row = box.querySelector(`[data-tr-src-row="${sid}"]`);
      if (!row) return;
      const src = state.sources.find((x) => x.id === sid);
      const curMode =
        overrides.mode ||
        (row.querySelector(".tr-mode-btn.active") ? row.querySelector(".tr-mode-btn.active").dataset.trModeSet : "bilingual");
      const payload = {
        enabled: overrides.enabled !== undefined ? overrides.enabled : row.querySelector(`[data-tr-enable="${sid}"]`).checked,
        translator_id: row.querySelector(`[data-tr-eng-sel="${sid}"]`).value,
        target_lang: row.querySelector(`[data-tr-lang-sel="${sid}"]`).value,
        mode: curMode,
        translate_body: row.querySelector(`[data-tr-scope-sel="${sid}"]`).value === "1",
      };
      if (payload.enabled && !state.translators.length) {
        toast("请先在上方导入至少一个翻译引擎（或一键添加 Google 免密快速翻译）");
        renderTranslateSourcesList();
        return;
      }
      try {
        const res = await api(`/api/v1/sources/${sid}/translation`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        if (src) src.translation = res.translation;
        updateTranslateDockBadge();
        renderTranslateSourcesList();
        renderSources();
        const modeLbl = payload.mode === "translated_only" ? "仅译文" : "双语对照";
        toast(payload.enabled ? `已保存「${src ? src.name : ""}」翻译配置（${modeLbl} · ${payload.target_lang}）` : `已关闭「${src ? src.name : ""}」翻译（恢复原文）`);
      } catch (e) {
        toast("更新翻译配置失败：" + e.message);
      }
    };

    box.querySelectorAll("[data-tr-enable]").forEach((cb) => cb.addEventListener("change", () => saveRow(cb.dataset.trEnable)));
    box.querySelectorAll("[data-tr-lang-sel]").forEach((sel) => sel.addEventListener("change", () => saveRow(sel.dataset.trLangSel)));
    box.querySelectorAll("[data-tr-eng-sel]").forEach((sel) => sel.addEventListener("change", () => saveRow(sel.dataset.trEngSel)));
    box.querySelectorAll("[data-tr-scope-sel]").forEach((sel) => sel.addEventListener("change", () => saveRow(sel.dataset.trScopeSel)));
    box.querySelectorAll("[data-tr-mode-set]").forEach((btn) =>
      btn.addEventListener("click", () => saveRow(btn.dataset.trSid, { mode: btn.dataset.trModeSet }))
    );
    box.querySelectorAll("[data-tr-read]").forEach((btn) =>
      btn.addEventListener("click", () => openItemsModal(btn.dataset.trRead))
    );
    box.querySelectorAll("[data-tr-copy]").forEach((btn) =>
      btn.addEventListener("click", () => copyText(btn.dataset.trCopy, " RSS 链接"))
    );
    box.querySelectorAll("[data-tr-run-now]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const sid = btn.dataset.trRunNow;
        if (state.translatingSourceIds.has(sid)) return;
        state.translatingSourceIds.add(sid);
        btn.disabled = true;
        btn.textContent = "翻译中…";
        try {
          const res = await api(`/api/v1/sources/${sid}/translate`, {
            method: "POST",
            body: JSON.stringify({ limit: 15, force: false }),
          });
          if (res.failed > 0 && res.translated === 0) {
            toast(`翻译失败：${(res.errors && res.errors[0]) || "请检查 API Key 与网络"}`);
          } else {
            toast(`翻译完成！新译 ${res.translated} 篇${res.failed ? `，失败 ${res.failed} 篇` : ""}（引擎：${res.provider}）`);
          }
        } catch (e) {
          toast("翻译失败：" + e.message);
        } finally {
          state.translatingSourceIds.delete(sid);
          renderTranslateSourcesList();
        }
      })
    );
  }

  async function loadTranslationWorkspace() {
    try {
      const [trRes, srcRes] = await Promise.all([api("/api/v1/translators"), api("/api/v1/sources")]);
      state.translators = trRes.translators || [];
      state.publicURL = srcRes.public_url || state.publicURL;
      state.sources = srcRes.sources || [];
      $("dock-sources-count").textContent = state.sources.length;
      updateTranslateDockBadge();
      renderTranslatorsList();
      renderTranslateSourcesList();
      refreshRSSImportTranslatorControls();
    } catch (e) {
      if ($("tr-engines-list")) $("tr-engines-list").innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
    }
  }

  document.querySelectorAll("[data-tr-prov]").forEach((btn) => {
    btn.addEventListener("click", () => selectTrProvider(btn.dataset.trProv));
  });
  document.querySelectorAll("[data-llm-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = LLM_TR_PRESETS[btn.dataset.llmPreset];
      if (!p) return;
      selectTrProvider("llm");
      $("tr-name").value = p.name;
      $("tr-base-url").value = p.url;
      $("tr-model").value = p.model;
      $("tr-api-key").focus();
      toast(`已填入 ${p.name} 接口与模型，填入 API Key 即可测试或保存`);
    });
  });

  $("btn-tr-test").addEventListener("click", async () => {
    const btn = $("btn-tr-test");
    btn.disabled = true;
    btn.textContent = "测试连通中…";
    const box = $("tr-test-result");
    box.classList.remove("hidden");
    box.innerHTML = `<span class="hint-sm">正在发送示例文本验证接口连通性…</span>`;
    try {
      const editId = $("tr-edit-id").value.trim();
      const payload = {
        translator_id: editId || undefined,
        provider: state.trProvider,
        base_url: $("tr-base-url").value.trim(),
        model: $("tr-model").value.trim(),
        api_key: $("tr-api-key").value.trim(),
        region: $("tr-region").value.trim(),
        target_lang: $("tr-default-lang").value,
        system_prompt: $("tr-system-prompt").value.trim(),
      };
      const res = await api("/api/v1/translators/test", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        box.innerHTML = `<div style="color:var(--ok-text);font-weight:600;">✓ 连通成功 · 耗时 ${res.latency_ms}ms</div>
          <div class="hint-sm" style="margin-top:4px;">原文：${esc(res.sample_in)}</div>
          <div style="margin-top:4px;font-weight:600;">译文：${esc(res.sample_out)}</div>`;
      } else {
        box.innerHTML = `<div style="color:var(--err-text);font-weight:600;">✗ 测试失败 (${res.latency_ms}ms)</div>
          <div class="hint-sm" style="margin-top:4px;word-break:break-word;">${esc(res.error || "未知错误")}</div>`;
      }
    } catch (e) {
      box.innerHTML = `<div style="color:var(--err-text);font-weight:600;">✗ 请求失败：${esc(e.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = "测试翻译连通性";
    }
  });

  $("btn-tr-save").addEventListener("click", async () => {
    const name = $("tr-name").value.trim();
    if (!name) return toast("请为翻译引擎起一个名称");
    const btn = $("btn-tr-save");
    btn.disabled = true;
    try {
      await api("/api/v1/translators", {
        method: "POST",
        body: JSON.stringify({
          id: $("tr-edit-id").value.trim(),
          name,
          provider: state.trProvider,
          base_url: $("tr-base-url").value.trim(),
          model: $("tr-model").value.trim(),
          api_key: $("tr-api-key").value.trim(),
          region: $("tr-region").value.trim(),
          default_target_lang: $("tr-default-lang").value,
          system_prompt: $("tr-system-prompt").value.trim(),
          is_default: $("tr-is-default").checked,
        }),
      });
      toast(`已加密保存翻译引擎「${name}」`);
      resetTranslatorForm();
      await loadTranslationWorkspace();
    } catch (e) {
      toast("保存失败：" + e.message);
    } finally {
      btn.disabled = false;
    }
  });

  $("btn-tr-cancel-edit").addEventListener("click", resetTranslatorForm);
  $("btn-refresh-translators").addEventListener("click", loadTranslationWorkspace);
  $("btn-refresh-tr-sources").addEventListener("click", loadTranslationWorkspace);
  const debouncedRenderTrSources = debounce(renderTranslateSourcesList, 120);
  $("tr-sources-search").addEventListener("input", (e) => {
    state.trSourceQuery = e.target.value;
    debouncedRenderTrSources();
  });
  document.querySelectorAll("[data-tr-sfilter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.trSourceFilter = btn.dataset.trSfilter;
      document.querySelectorAll("[data-tr-sfilter]").forEach((b) => b.classList.toggle("active", b === btn));
      renderTranslateSourcesList();
    });
  });
  selectTrProvider("llm");

  // ============================================================================
  // Tab 5: Curated Collections / Virtual Feeds (精选合集)
  // ============================================================================
  async function loadSourcesForPicker() {
    try {
      const res = await api("/api/v1/sources");
      state.sources = res.sources || [];
      $("dock-sources-count").textContent = state.sources.length;
      const box = $("vf-source-picker");
      if (!state.sources.length) {
        box.innerHTML = `<span class="hint-sm">暂无可选订阅源（保存后默认汇总全部未来订阅）</span>`;
        return;
      }
      box.innerHTML = state.sources
        .map(
          (s) => `<label class="pick-chip"><input type="checkbox" value="${esc(s.id)}" />${esc(s.name)}</label>`
        )
        .join("");
    } catch {}
  }

  async function loadVirtualFeeds() {
    try {
      const res = await api("/api/v1/vfeeds");
      const list = res.virtual_feeds || [];
      $("vfeeds-list").innerHTML = list.length
        ? list
            .map((vf) => {
              const u = `${state.publicURL}/vfeeds/${vf.slug}.xml`;
              const srcScope = (vf.source_ids || []).length ? `精选 ${vf.source_ids.length} 个订阅源` : "汇总全部订阅源";
              const inc = (vf.include_keywords || []).map((k) => `<span class="pill pill-ok">+ ${esc(k)}</span>`).join(" ");
              const exc = (vf.exclude_keywords || []).map((k) => `<span class="pill pill-err">- ${esc(k)}</span>`).join(" ");
              return `<div class="list-row" style="flex-direction:column;align-items:stretch;">
                <div class="flex-between">
                  <div>
                    <strong>${esc(vf.name)}</strong>
                    <span class="pill pill-info">${esc(srcScope)}</span>
                  </div>
                  <div class="btn-row">
                    <button class="btn btn-sm btn-primary" data-vcopy="${esc(u)}" type="button">复制 RSS</button>
                    <a class="btn btn-sm btn-glass" href="${esc(u)}" target="_blank" rel="noopener noreferrer">预览</a>
                    <button class="btn btn-sm btn-danger" data-vdel="${vf.id}" type="button">删除</button>
                  </div>
                </div>
                ${inc || exc ? `<div class="btn-row" style="margin-top:6px;">${inc} ${exc}</div>` : `<div class="hint-sm">保留全部文章并自动去重</div>`}
              </div>`;
            })
            .join("")
        : `<div class="empty-state"><strong>暂无精选合集</strong><span>在左侧挑选订阅源与关键词，定制你的专属主题频道</span></div>`;
      $("vfeeds-list").querySelectorAll("[data-vcopy]").forEach((b) =>
        b.addEventListener("click", () => copyText(b.dataset.vcopy, "精选合集 RSS 链接"))
      );
      $("vfeeds-list").querySelectorAll("[data-vdel]").forEach((b) =>
        b.addEventListener("click", async () => {
          if (!confirm("确认删除此精选合集？")) return;
          b.disabled = true;
          try {
            await api(`/api/v1/vfeeds/${b.dataset.vdel}`, { method: "DELETE" });
            toast("合集已删除");
            loadVirtualFeeds();
            loadHealthAndStats();
          } catch (e) {
            toast("删除失败：" + e.message);
            b.disabled = false;
          }
        })
      );
    } catch {}
  }

  $("btn-refresh-vfeeds").addEventListener("click", loadVirtualFeeds);
  $("btn-create-vf").addEventListener("click", async () => {
    const name = $("vf-name").value.trim();
    if (!name) return toast("请给合集起一个名字");
    const btn = $("btn-create-vf");
    btn.disabled = true;
    const splitCSV = (s) => s.split(/[,，]/).map((x) => x.trim()).filter(Boolean);
    const chosenIds = Array.from($("vf-source-picker").querySelectorAll("input:checked")).map((el) => el.value);
    try {
      const res = await api("/api/v1/vfeeds", {
        method: "POST",
        body: JSON.stringify({
          name,
          source_ids: chosenIds,
          include_keywords: splitCSV($("vf-include").value),
          exclude_keywords: splitCSV($("vf-exclude").value),
          deduplicate: true,
          max_items: 50,
        }),
      });
      toast("精选合集已生成！已复制 RSS 链接");
      copyText(res.feed_urls.rss, "精选合集 RSS");
      $("vf-name").value = "";
      $("vf-include").value = "";
      $("vf-exclude").value = "";
      loadVirtualFeeds();
      loadHealthAndStats();
    } catch (e) {
      toast("创建失败：" + e.message);
    } finally {
      btn.disabled = false;
    }
  });

  // ============================================================================
  // Tab 5: Accounts & Security Vault (账号与安全 · Platform-Friendly Guided UI)
  // ============================================================================
  const VAULT_GUIDES = {
    "x.com": {
      guide: "<strong>X (Twitter) 加速配置：</strong>推荐使用浏览器伴侣扩展一键同步 <code>auth_token + ct0</code> Cookie（启用 1C1G 轻量直连 GraphQL）；也可在下方选填官方 API Token 或自建 Nitter/Bridge 镜像池（全部字段均按需选填）。",
      labelPlaceholder: "例如：我的 X 账号 + 加速镜像",
      cookiePlaceholder: "auth_token=...; ct0=...",
    },
    "mp.weixin.qq.com": {
      guide: "<strong>微信公众号配置：</strong>登录个人公众号后台 <code>mp.weixin.qq.com</code>，使用伴侣扩展一键同步即可自动填入 Cookie 与 Token；也可手动粘贴后台网址里的 <code>token</code> 数字。",
      labelPlaceholder: "例如：个人微信公众平台凭据",
      cookiePlaceholder: "slave_sid=...; slave_user=...; data_ticket=...",
    },
    "xiaohongshu.com": {
      guide: "<strong>小红书配置：</strong>浏览器登录 <code>xiaohongshu.com</code> 后使用伴侣扩展一键同步 <code>web_session</code> 与 <code>a1</code> Cookie，搭配住宅代理出口效果更佳。",
      labelPlaceholder: "例如：小红书登录态",
      cookiePlaceholder: "web_session=...; a1=...",
    },
    "zhihu.com": {
      guide: "<strong>知乎配置：</strong>浏览器登录 <code>zhihu.com</code> 后用伴侣扩展同步 <code>z_c0</code> Cookie，即可长期稳定获取知乎专栏与答主最新回答。",
      labelPlaceholder: "例如：知乎登录态",
      cookiePlaceholder: "z_c0=...; d_c0=...",
    },
    custom: {
      guide: "<strong>任意网站自定义凭据：</strong>为付费专栏、企业内网或需登录的新闻站点加密保存专属 Cookie、请求头或代理出口。",
      labelPlaceholder: "例如：我的网站订阅账号",
      cookiePlaceholder: "session_id=...; token=...",
    },
  };

  function selectVaultPlatform(plat) {
    state.vaultPlat = plat;
    document.querySelectorAll("[data-vplat]").forEach((b) => b.classList.toggle("active", b.dataset.vplat === plat));
    const meta = VAULT_GUIDES[plat] || VAULT_GUIDES.custom;
    $("vault-plat-guide").innerHTML = meta.guide;
    $("cred-label").placeholder = meta.labelPlaceholder;
    $("cred-cookies").placeholder = meta.cookiePlaceholder;

    const isCustom = plat === "custom";
    $("vault-domain-row").classList.toggle("hidden", !isCustom);
    $("cred-domain").value = isCustom ? "" : plat;
    $("vault-x-extras").classList.toggle("hidden", plat !== "x.com");
    $("vault-wx-extras").classList.toggle("hidden", plat !== "mp.weixin.qq.com");
    $("vault-custom-headers").classList.toggle("hidden", !isCustom);
  }

  document.querySelectorAll("[data-vplat]").forEach((btn) => {
    btn.addEventListener("click", () => selectVaultPlatform(btn.dataset.vplat));
  });
  selectVaultPlatform("x.com");

  async function loadCredentials() {
    try {
      const res = await api("/api/v1/credentials");
      const list = res.credentials || [];
      $("creds-list").innerHTML = list.length
        ? list
            .map(
              (c) => `<div class="list-row">
                <div style="min-width:0;">
                  <strong>${esc(c.domain)}</strong> <span class="pill pill-ok">已加密保护</span>
                  <div class="hint-sm">${esc(c.label || "账号凭据")} · 更新于 ${esc(formatRelTime(c.updated_at))}</div>
                </div>
                <button class="btn btn-sm btn-danger" data-cdel="${c.id}" type="button">移除</button>
              </div>`
            )
            .join("")
        : `<div class="empty-state"><strong>暂无已保存的凭据</strong><span>不需要登录的网站与公开 X 列表可直接使用，无需添加任何凭据</span></div>`;
      $("creds-list").querySelectorAll("[data-cdel]").forEach((b) =>
        b.addEventListener("click", async () => {
          if (!confirm("确认移除此域名的加密凭据？")) return;
          b.disabled = true;
          try {
            await api(`/api/v1/credentials/${b.dataset.cdel}`, { method: "DELETE" });
            toast("已移除凭据");
            loadCredentials();
            loadSocialStatus();
          } catch (e) {
            toast("移除失败：" + e.message);
            b.disabled = false;
          }
        })
      );
    } catch {}
  }

  $("btn-refresh-creds").addEventListener("click", loadCredentials);
  $("btn-save-cred").addEventListener("click", async () => {
    const domain = $("cred-domain").value.trim();
    if (!domain) return toast("请输入目标网站域名");

    let headersObj = {};
    if (state.vaultPlat === "x.com") {
      const b = $("cred-x-bearer").value.trim();
      const br = $("cred-x-bridge").value.trim();
      const tapi = $("cred-x-tapi").value.trim();
      if (b) headersObj["X-Bearer-Token"] = b;
      if (br) headersObj["X-Bridge-URL"] = br;
      if (tapi) headersObj["X-API-Key"] = tapi;
    } else if (state.vaultPlat === "mp.weixin.qq.com") {
      const wt = $("cred-wx-token").value.trim();
      if (wt) headersObj["X-WeChat-Token"] = wt;
    } else if (state.vaultPlat === "custom") {
      const rawHdr = $("cred-headers").value.trim();
      if (rawHdr) {
        try {
          headersObj = JSON.parse(rawHdr);
        } catch {
          return toast("自定义请求头必须是合法 JSON 格式");
        }
      }
    }

    const btn = $("btn-save-cred");
    btn.disabled = true;
    try {
      const res = await api("/api/v1/credentials", {
        method: "POST",
        body: JSON.stringify({
          domain,
          label: $("cred-label").value.trim() || `${domain} 加密配置`,
          cookies: $("cred-cookies").value.trim(),
          headers: Object.keys(headersObj).length ? headersObj : undefined,
          proxy_url: $("cred-proxy").value.trim(),
        }),
      });
      const revived = res.revived_sources ? `，已自动唤醒 ${res.revived_sources} 个暂停源` : "";
      toast(`已加密保存 ${domain} 的配置${revived}！`);
      $("cred-cookies").value = "";
      $("cred-x-bearer").value = "";
      $("cred-x-bridge").value = "";
      $("cred-x-tapi").value = "";
      $("cred-wx-token").value = "";
      $("cred-headers").value = "";
      $("cred-proxy").value = "";
      loadCredentials();
      loadSocialStatus();
    } catch (e) {
      toast("保存失败：" + e.message);
    } finally {
      btn.disabled = false;
    }
  });

  // ============================================================================
  // Tab 6: Full-Text Search & Activity Timeline (检索与动态)
  // ============================================================================
  async function runSearch() {
    const q = $("search-q").value.trim();
    if (!q) return toast("请输入要搜索的关键词");
    try {
      const res = await api(`/api/v1/search?q=${encodeURIComponent(q)}&limit=24`);
      const items = res.items || [];
      if (!items.length) {
        $("search-results").innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><strong>未找到与「${esc(q)}」相关的文章</strong><span>试试更换更简短的关键词</span></div>`;
        return;
      }
      $("search-results").innerHTML = items
        .map((it, i) => {
          const excerpt = (it.summary || it.content_text || "").replace(/\s+/g, " ").trim().slice(0, 120);
          return `<article class="article-card" style="cursor:pointer;" data-read-idx="${i}">
            <div class="article-title">${esc(it.title)}</div>
            ${excerpt ? `<div class="article-excerpt">${esc(excerpt)}</div>` : ""}
            <div class="article-foot">
              <span>${esc(it.author || "")}${it.author ? " · " : ""}${esc(formatRelTime(it.published_at))}</span>
              <span class="pill pill-info">点击阅读</span>
            </div>
          </article>`;
        })
        .join("");
      $("search-results").querySelectorAll("[data-read-idx]").forEach((card) => {
        card.addEventListener("click", () => openSingleItemReader(items[Number(card.dataset.readIdx)]));
      });
    } catch (e) {
      toast("检索失败：" + e.message);
    }
  }
  $("btn-search").addEventListener("click", runSearch);
  $("search-q").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runSearch();
  });

  function renderLogs() {
    const f = state.logFilter;
    const filtered = state.logs.filter((l) => {
      if (f === "new") return (l.items_new || 0) > 0;
      if (f === "err") return l.status === "error" || l.status === "auth_expired";
      return true;
    });
    if (!filtered.length) {
      $("logs-list").innerHTML = `<div class="empty-state"><strong>暂无符合条件的动态记录</strong><span>系统后台会自动为你持续检查更新</span></div>`;
      return;
    }
    $("logs-list").innerHTML = filtered
      .map((l) => {
        const st = humanStatus(l.status);
        const srcLabel = l.source_name || `订阅源 ${String(l.source_id || "").slice(0, 8)}`;
        const summary =
          l.status === "not_modified"
            ? "内容无变化，命中 304 零流量缓存"
            : l.status === "ok" || l.status === "healed"
            ? `扫描 ${l.items_found} 篇，新增入库 ${l.items_new} 篇`
            : "本次更新遇到异常";
        return `<div class="activity-row">
          <span class="dot ${st.dot}" style="margin-top:6px;"></span>
          <div class="activity-body">
            <div class="activity-head">
              <strong>${esc(srcLabel)}</strong>
              <span class="activity-time">${esc(formatRelTime(l.created_at))} · ${l.latency_ms || 0}ms</span>
            </div>
            <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <span class="pill ${st.cls}">${esc(st.label)}</span>
              <span class="pill pill-muted">${esc(humanLevel(l.level))}</span>
              <span class="hint-sm" style="margin:0;">${esc(summary)}</span>
            </div>
            ${l.error_msg ? `<div class="source-err-box mt-12">${esc(l.error_msg)}</div>` : ""}
          </div>
        </div>`;
      })
      .join("");
  }

  async function loadLogs() {
    try {
      const res = await api("/api/v1/logs?limit=50");
      state.logs = res.logs || [];
      renderLogs();
    } catch {}
  }
  $("btn-refresh-logs").addEventListener("click", loadLogs);
  document.querySelectorAll("[data-lfilter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.logFilter = btn.dataset.lfilter;
      document.querySelectorAll("[data-lfilter]").forEach((b) => b.classList.toggle("active", b === btn));
      renderLogs();
    });
  });

  // ============================================================================
  // Visual Custom Subscription Studio (主页自定义订阅 · 可视化点选与自动框选引擎)
  // ============================================================================
  const VS_FIELD_META = {
    title: {
      label: "标题",
      color: "#006fff",
      bg: "rgba(0, 111, 255, 0.12)",
      hud: "点击网页中任意一篇文章的「标题」，系统将自动识别并框选页面全部同类条目。",
    },
    summary: {
      label: "简介",
      color: "#00a86b",
      bg: "rgba(0, 168, 107, 0.12)",
      hud: "点击已框选条目内的任意「简介 / 摘要」文字，系统将自动提取所有条目的简介。",
    },
    image: {
      label: "图片",
      color: "#7c3aed",
      bg: "rgba(124, 58, 237, 0.12)",
      hud: "点击条目内的封面图片或缩略图（自动兼容懒加载与背景图），批量提取所有封面。",
    },
    published_at: {
      label: "日期",
      color: "#d97706",
      bg: "rgba(217, 119, 6, 0.12)",
      hud: "点击条目内的发布日期或时间（自动识别中英文日期与相对时间），批量提取时间线。",
    },
    author: {
      label: "作者",
      color: "#0891b2",
      bg: "rgba(8, 145, 178, 0.12)",
      hud: "点击条目内的作者或来源名称，自动为每篇 RSS 文章标注作者。",
    },
    link: {
      label: "链接",
      color: "#e11d48",
      bg: "rgba(225, 29, 72, 0.12)",
      hud: "系统默认跟随标题链接；如需指定独立跳转链接，点击任意条目内的目标链接即可覆盖。",
    },
  };

  const VS_HASH_CLASS_RE = /^(?:css|sc|jsx|styled|_)[-_]?[a-z0-9]{4,}$|^[a-z]{1,2}[0-9a-f]{5,}$/i;
  const VS_UTILITY_CLASS_RE =
    /^(?:flex|grid|block|inline|hidden|relative|absolute|fixed|sticky|container|wrapper|row|col|clearfix|m[trblxy]?-\d|p[trblxy]?-\d|w-|h-|min-|max-|text-|bg-|border|rounded|shadow|gap-|space-|items-|justify-|overflow-|z-|hover|focus|active|selected|first|last|odd|even|open|closed|dark|light|group|peer|rssbar-)/i;
  const VS_ITEM_HINT_RE = /(?:item|card|post|entry|article|story|athing|box-row|list-item|news|feed|result|topic|thread|paper|blog|update)/i;
  const VS_VALID_IDENT_RE = /^[A-Za-z_-][A-Za-z0-9_-]*$/;

  const vs = {
    open: false,
    sessionId: "",
    url: "",
    finalUrl: "",
    title: "",
    description: "",
    levelUsed: "L1",
    activeField: "title",
    itemSelector: "",
    fields: {},
    linkManual: false,
    suggested: null,
    containerChain: [],
    containerIdx: -1,
    anchorElement: null,
    items: [],
    recipeYAML: "",
    rssXML: "",
    previewTab: "cards",
    mobilePane: "canvas",
    previewTimer: null,
    previewSeq: 0,
    previewAbort: null,
    snapshotSeq: 0,
    snapshotAbort: null,
    lateTimers: [],
    repaintTimer: null,
    hoverRaf: 0,
    hoverTarget: null,
    createdRssUrl: "",
  };

  function vsSafeQueryAll(root, sel) {
    if (!root || !sel) return [];
    try {
      return Array.from(root.querySelectorAll(sel));
    } catch {
      return [];
    }
  }

  function vsSafeQueryOne(root, sel) {
    if (!root) return null;
    const s = String(sel || "").trim();
    if (!s || s === "." || s === ":scope") return root;
    try {
      return root.querySelector(s);
    } catch {
      return null;
    }
  }

  function vsSemanticClasses(el) {
    if (!el || !el.classList) return [];
    const out = [];
    for (const c of Array.from(el.classList)) {
      if (!VS_VALID_IDENT_RE.test(c)) continue;
      if (VS_HASH_CLASS_RE.test(c) || VS_UTILITY_CLASS_RE.test(c)) continue;
      out.push(c);
    }
    // Prefer item-hint classes first
    out.sort((a, b) => (VS_ITEM_HINT_RE.test(b) ? 1 : 0) - (VS_ITEM_HINT_RE.test(a) ? 1 : 0));
    return out;
  }

  function vsTagSelector(el) {
    if (!el || !el.tagName) return "";
    const tag = el.tagName.toLowerCase();
    const cls = vsSemanticClasses(el);
    return cls.length ? `${tag}.${cls[0]}` : tag;
  }

  function vsClosestSignificantParent(el) {
    let p = el ? el.parentElement : null;
    while (p && /^(tbody|thead|tfoot)$/i.test(p.tagName)) {
      p = p.parentElement;
    }
    return p;
  }

  function vsBuildRelativeSelector(container, target) {
    if (!container || !target) return "";
    if (target === container) return ".";

    const tag = target.tagName.toLowerCase();
    const cls = vsSemanticClasses(target);

    // 1. Direct tag.class
    if (cls.length) {
      const c1 = `${tag}.${cls[0]}`;
      if (vsSafeQueryOne(container, c1) === target) return c1;
      if (cls.length > 1) {
        const c2 = `${tag}.${cls[0]}.${cls[1]}`;
        if (vsSafeQueryOne(container, c2) === target) return c2;
      }
    }

    // 2. Semantic parent + tag (skipping tbody/thead so Go/Python lxml matches identically)
    const p = vsClosestSignificantParent(target);
    if (p && p !== container && container.contains(p)) {
      const pTag = p.tagName.toLowerCase();
      const pCls = vsSemanticClasses(p);
      if (pCls.length) {
        const comb = p === target.parentElement ? " > " : " ";
        const cand = `${pTag}.${pCls[0]}${comb}${cls.length ? `${tag}.${cls[0]}` : tag}`;
        if (vsSafeQueryOne(container, cand) === target) return cand;
      }
      if (/^h[1-6]$/.test(pTag)) {
        const cand = `${pTag} ${tag}`;
        if (vsSafeQueryOne(container, cand) === target) return cand;
      }
    }

    // 3. Plain tag if first/unique inside container
    if (vsSafeQueryOne(container, tag) === target) return tag;

    // 4. Short path with :nth-of-type fallback (never emits tbody/thead)
    const parts = [];
    let cur = target;
    let guard = 0;
    while (cur && cur !== container && container.contains(cur) && guard < 5) {
      guard++;
      const t = cur.tagName.toLowerCase();
      if (/^(tbody|thead|tfoot)$/.test(t)) {
        cur = cur.parentElement;
        continue;
      }
      const c = vsSemanticClasses(cur);
      let seg = c.length ? `${t}.${c[0]}` : t;
      if (!c.length && cur.parentElement) {
        const sameSibs = Array.from(cur.parentElement.children).filter((ch) => ch.tagName === cur.tagName);
        if (sameSibs.length > 1) {
          const idx = sameSibs.indexOf(cur) + 1;
          seg = `${t}:nth-of-type(${idx})`;
        }
      }
      parts.unshift(seg);
      const joined = parts.join(" ");
      if (vsSafeQueryOne(container, joined) === target) return joined;
      cur = cur.parentElement;
    }
    return parts.join(" ") || tag;
  }

  function vsParentScopePrefix(anc) {
    const p = vsClosestSignificantParent(anc);
    if (!p || /^(body|html)$/i.test(p.tagName)) return { prefix: "", idPrefix: "", direct: false };
    const direct = p === anc.parentElement;
    const comb = direct ? " > " : " ";

    // Check up to 3 ancestor levels for a clean semantic #id (prevents leaking into unrelated sidebars/comments!)
    let idPrefix = "";
    let cur = p;
    for (let hop = 0; hop < 3 && cur && !/^(body|html)$/i.test(cur.tagName); hop++) {
      const aid = cur.getAttribute("id") || "";
      if (aid && VS_VALID_IDENT_RE.test(aid) && !VS_HASH_CLASS_RE.test(aid)) {
        idPrefix = `#${aid}${hop === 0 && direct ? " > " : " "}`;
        break;
      }
      cur = vsClosestSignificantParent(cur);
    }

    const pCls = vsSemanticClasses(p);
    let prefix = "";
    if (pCls.length) {
      prefix = `${p.tagName.toLowerCase()}.${pCls[0]}${comb}`;
    } else if (/^(ul|ol|main|section|table)$/i.test(p.tagName)) {
      prefix = `${p.tagName.toLowerCase()}${comb}`;
    }
    return { prefix, idPrefix, direct };
  }

  function vsHasNestedOverlap(nodes) {
    if (nodes.length < 2) return false;
    const sample = nodes.slice(0, 6);
    for (let i = 0; i < sample.length; i++) {
      for (let j = 0; j < sample.length; j++) {
        if (i !== j && sample[i].contains(sample[j])) return true;
      }
    }
    return false;
  }

  function vsBuildContainerCandidates(doc, clickedEl) {
    const candidates = [];
    const seenSel = new Set();
    let cur = clickedEl;
    let depth = 0;

    while (cur && cur.tagName && !/^(body|html)$/i.test(cur.tagName) && depth < 9) {
      depth++;
      const tag = cur.tagName.toLowerCase();
      if (/^(tbody|thead|tfoot)$/.test(tag)) {
        cur = cur.parentElement;
        continue;
      }
      // Reject huge page-level containers containing too many distinct links
      const linkCount = cur.querySelectorAll("a[href]").length;
      if (linkCount > 22) {
        cur = cur.parentElement;
        continue;
      }

      const semCls = vsSemanticClasses(cur);
      const { prefix, idPrefix } = vsParentScopePrefix(cur);
      const rawSels = [];
      if (semCls.length) {
        if (idPrefix) rawSels.push(`${idPrefix}${tag}.${semCls[0]}`);
        if (prefix) rawSels.push(`${prefix}${tag}.${semCls[0]}`);
        rawSels.push(`${tag}.${semCls[0]}`);
        if (semCls.length > 1) rawSels.push(`${tag}.${semCls[0]}.${semCls[1]}`);
      }
      if (idPrefix) rawSels.push(`${idPrefix}${tag}`);
      if (prefix) rawSels.push(`${prefix}${tag}`);
      if (tag === "article") rawSels.push("article");

      let bestForLevel = null;
      for (const sel of rawSels) {
        if (!sel || seenSel.has(sel)) continue;
        const matches = vsSafeQueryAll(doc, sel);
        if (matches.length < 2 || matches.length > 150) continue;
        if (!matches.includes(cur)) continue;
        if (vsHasNestedOverlap(matches)) continue;

        const relTitle = vsBuildRelativeSelector(cur, clickedEl);
        let hits = 0;
        const distinctText = new Set();
        const checkSample = matches.slice(0, 25);
        for (const m of checkSample) {
          const found = vsSafeQueryOne(m, relTitle);
          const txt = found ? (found.textContent || "").replace(/\s+/g, " ").trim() : "";
          if (txt.length >= 2) {
            hits++;
            distinctText.add(txt.toLowerCase());
          }
        }
        const hitRatio = hits / Math.max(1, checkSample.length);
        if (hits < 2 || hitRatio < 0.45 || distinctText.size < 2) continue;

        // Compute structural card quality score
        let score = Math.min(matches.length, 35) * 1.6 + hitRatio * 14;
        if (tag === "article") score += 15;
        else if (tag === "li") score += 9;
        else if (tag === "tr") score += semCls.length ? 11 : -4;
        else if (tag === "section") score += 5;

        if (semCls.some((c) => VS_ITEM_HINT_RE.test(c))) score += 14;
        if (cur.tagName === "A" || cur.querySelector("a[href]")) score += 6;
        if (cur.querySelector("p")) score += 5;
        if (cur.querySelector("img, picture")) score += 5;
        if (cur.querySelector("time")) score += 4;
        if (cur.children.length >= 2) score += 4;

        // Strong bonus when ALL matches share the same list parent (prevents leaking into sidebars/comments!)
        const parentEl = cur.parentElement;
        if (parentEl) {
          const sibMatches = matches.filter((m) => m.parentElement === parentEl).length;
          const sibRatio = sibMatches / Math.max(1, matches.length);
          if (sibMatches >= 2) {
            score += 18 * sibRatio;
            if (sibRatio < 0.75) score -= 12 * (1 - sibRatio);
          }
        }
        // Mildly prefer cleaner shorter selectors on ties
        score -= sel.length * 0.04;

        if (!bestForLevel || score > bestForLevel.score) {
          bestForLevel = {
            selector: sel,
            element: cur,
            count: matches.length,
            relTitle,
            score,
            depth,
          };
        }
      }

      if (bestForLevel) {
        seenSel.add(bestForLevel.selector);
        candidates.push(bestForLevel);
      }
      cur = cur.parentElement;
    }

    return candidates;
  }

  function vsNormalizePickedElement(el, field) {
    if (!el || !el.tagName) return null;
    if (/^(html|body)$/i.test(el.tagName)) return null;
    if (el.id === "rssbar-vs-overlay-root" || el.closest("#rssbar-vs-overlay-root")) return null;

    if (field === "image") {
      if (el.tagName === "IMG") return el;
      const innerImg = el.querySelector("img");
      if (innerImg) return innerImg;
      const pic = el.closest("picture, figure");
      if (pic && pic.querySelector("img")) return pic.querySelector("img");
      return el;
    }
    if (field === "link") {
      if (el.tagName === "A" && el.getAttribute("href")) return el;
      const upA = el.closest("a[href]");
      if (upA) return upA;
      const downA = el.querySelector("a[href]");
      if (downA) return downA;
      return el;
    }
    if (field === "published_at") {
      const tm = el.closest("time");
      if (tm) return tm;
      return el;
    }
    if (field === "title") {
      // If user clicked an inline formatting wrapper inside <a> or <h1..h4>, climb up to the semantic title node.
      const elLen = (el.textContent || "").trim().length;
      if (/^(span|b|i|strong|em|mark|font|small)$/i.test(el.tagName)) {
        const up = el.closest("a[href], h1, h2, h3, h4");
        if (up) {
          const upLen = (up.textContent || "").trim().length;
          if (upLen <= elLen * 1.45 + 16) return up;
        }
      }
    }
    return el;
  }

  function vsResolveLinkForCard(card, titleEl) {
    if (titleEl) {
      if (titleEl.tagName === "A" && titleEl.getAttribute("href")) {
        return { path: vsBuildRelativeSelector(card, titleEl), attr: "href" };
      }
      const innerA = titleEl.querySelector("a[href]");
      if (innerA) {
        return { path: vsBuildRelativeSelector(card, innerA), attr: "href" };
      }
      const upA = titleEl.closest("a[href]");
      if (upA && (upA === card || card.contains(upA))) {
        return { path: vsBuildRelativeSelector(card, upA), attr: "href" };
      }
    }
    if (card.tagName === "A" && card.getAttribute("href")) {
      return { path: ".", attr: "href" };
    }
    const anyA = card.querySelector("a[href]");
    if (anyA) {
      return { path: vsBuildRelativeSelector(card, anyA), attr: "href" };
    }
    return null;
  }

  function vsExtractImageFromEl(el) {
    if (!el) return "";
    const targets = [el];
    if (el.tagName !== "IMG") {
      const inner = el.querySelector("img");
      if (inner) targets.push(inner);
    }
    const attrs = ["data-src", "data-original", "data-lazy-src", "data-actualsrc", "src", "poster"];
    for (const t of targets) {
      for (const a of attrs) {
        const v = (t.getAttribute(a) || "").trim();
        if (v && !v.startsWith("data:image/svg") && !v.startsWith("data:image/gif;base64,R0lGOD")) {
          return v;
        }
      }
      const style = t.getAttribute("style") || "";
      const m = style.match(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/i);
      if (m && m[1]) return m[1];
    }
    return "";
  }

  function vsExtractClientPreviewItems(doc) {
    if (!doc || !vs.itemSelector) return [];
    const cards = vsSafeQueryAll(doc, vs.itemSelector);
    const out = [];
    const seen = new Set();
    for (const card of cards.slice(0, 35)) {
      const tRule = vs.fields.title;
      const tEl = tRule ? vsSafeQueryOne(card, tRule.path) : card.querySelector("h1, h2, h3, h4, a");
      const title = tEl ? (tEl.textContent || "").replace(/\s+/g, " ").trim() : "";
      if (!title) continue;

      let href = "";
      const lRule = vs.fields.link || vs.fields.title;
      const lEl = lRule ? vsSafeQueryOne(card, lRule.path) : null;
      if (lEl) {
        if (lEl.getAttribute("href")) href = lEl.getAttribute("href");
        else if (lEl.querySelector("a[href]")) href = lEl.querySelector("a[href]").getAttribute("href");
        else {
          const upA = lEl.closest("a[href]");
          if (upA && (upA === card || card.contains(upA))) href = upA.getAttribute("href");
        }
      }
      if (!href) {
        const fallbackA = card.tagName === "A" ? card : card.querySelector("a[href]");
        if (fallbackA) href = fallbackA.getAttribute("href") || "";
      }
      if (href && !/^https?:\/\//i.test(href) && vs.finalUrl) {
        try {
          href = new URL(href, vs.finalUrl).toString();
        } catch {}
      }

      const key = `${(href || "").toLowerCase()}|${title.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const sEl = vs.fields.summary ? vsSafeQueryOne(card, vs.fields.summary.path) : null;
      const summary = sEl ? (sEl.textContent || "").replace(/\s+/g, " ").trim() : "";

      const aEl = vs.fields.author ? vsSafeQueryOne(card, vs.fields.author.path) : null;
      const author = aEl ? (aEl.textContent || "").replace(/\s+/g, " ").trim() : "";

      const dEl = vs.fields.published_at ? vsSafeQueryOne(card, vs.fields.published_at.path) : null;
      let pub = "";
      if (dEl) {
        pub = (vs.fields.published_at.attr ? dEl.getAttribute(vs.fields.published_at.attr) : "") || dEl.getAttribute("datetime") || (dEl.textContent || "").replace(/\s+/g, " ").trim();
      }

      const iEl = vs.fields.image ? vsSafeQueryOne(card, vs.fields.image.path) : null;
      let image = iEl ? vsExtractImageFromEl(iEl) : "";
      if (image && !/^https?:\/\//i.test(image) && vs.finalUrl) {
        try {
          image = new URL(image, vs.finalUrl).toString();
        } catch {}
      }

      out.push({
        title,
        canonical_url: href,
        summary,
        content_text: summary,
        author,
        image_url: image,
        published_at: pub,
      });
    }
    return out;
  }

  function vsEnsureOverlayRoot(doc) {
    if (!doc || !doc.body) return null;
    let root = doc.getElementById("rssbar-vs-overlay-root");
    if (!root) {
      root = doc.createElement("div");
      root.id = "rssbar-vs-overlay-root";
      doc.body.appendChild(root);
    }
    return root;
  }

  function vsDrawHoverBox(el) {
    const iframe = $("vs-iframe");
    if (!iframe || !iframe.contentDocument || !iframe.contentWindow) return;
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    const root = vsEnsureOverlayRoot(doc);
    if (!root) return;

    root.querySelectorAll(".rssbar-ov-hover, .rssbar-ov-tooltip").forEach((n) => n.remove());
    if (!el || !el.getBoundingClientRect) return;

    const norm = vsNormalizePickedElement(el, vs.activeField);
    if (!norm) return;
    const rect = norm.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const meta = VS_FIELD_META[vs.activeField] || VS_FIELD_META.title;
    const box = doc.createElement("div");
    box.className = "rssbar-ov-box rssbar-ov-hover";
    box.style.left = `${rect.left + win.scrollX - 2}px`;
    box.style.top = `${rect.top + win.scrollY - 2}px`;
    box.style.width = `${rect.width + 4}px`;
    box.style.height = `${rect.height + 4}px`;
    box.style.borderColor = meta.color;
    box.style.backgroundColor = meta.bg;
    root.appendChild(box);

    const previewTxt =
      vs.activeField === "image"
        ? vsExtractImageFromEl(norm) ? "图片元素" : norm.tagName.toLowerCase()
        : (norm.textContent || "").replace(/\s+/g, " ").trim().slice(0, 42);
    const tip = doc.createElement("div");
    tip.className = "rssbar-ov-tooltip";
    tip.textContent = `点击设为【${meta.label}】${previewTxt ? ` · ${previewTxt}` : ""}`;
    const tipTop = Math.max(4, rect.top + win.scrollY - 30);
    const tipLeft = Math.max(4, Math.min(rect.left + win.scrollX, Math.max(4, doc.documentElement.scrollWidth - 330)));
    tip.style.left = `${tipLeft}px`;
    tip.style.top = `${tipTop}px`;
    root.appendChild(tip);
  }

  function vsPaintOverlays() {
    const iframe = $("vs-iframe");
    if (!iframe || !iframe.contentDocument || !iframe.contentWindow) return;
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    const root = vsEnsureOverlayRoot(doc);
    if (!root) return;

    if (!vs.itemSelector) {
      root.querySelectorAll(".rssbar-ov-item, .rssbar-ov-field").forEach((n) => n.remove());
      return;
    }

    // Phase 1: Batch all layout reads (getBoundingClientRect) BEFORE any DOM mutations to avoid layout thrashing
    const scrollX = win.scrollX;
    const scrollY = win.scrollY;
    const cards = vsSafeQueryAll(doc, vs.itemSelector);
    const maxBoxes = Math.min(cards.length, 60);
    const activeFieldNames = ["title", "summary", "image", "published_at", "author", "link"].filter((fname) => {
      const rule = vs.fields[fname];
      if (!rule || !rule.path) return false;
      if (fname === "link" && vs.fields.title && rule.path === vs.fields.title.path && !vs.linkManual) return false;
      return true;
    });

    const measurements = [];
    for (let i = 0; i < maxBoxes; i++) {
      const card = cards[i];
      const rect = card.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;
      const fieldRects = [];
      for (const fname of activeFieldNames) {
        const fEl = vsSafeQueryOne(card, vs.fields[fname].path);
        if (!fEl || !fEl.getBoundingClientRect) continue;
        const fr = fEl.getBoundingClientRect();
        if (fr.width < 2 || fr.height < 2) continue;
        fieldRects.push({
          fname,
          left: fr.left + scrollX - 1,
          top: fr.top + scrollY - 1,
          width: fr.width + 2,
          height: fr.height + 2,
        });
      }
      measurements.push({
        idx: i,
        left: rect.left + scrollX - 2,
        top: rect.top + scrollY - 2,
        width: rect.width + 4,
        height: rect.height + 4,
        fields: fieldRects,
      });
    }

    // Phase 2: Single batched DOM write via DocumentFragment
    root.querySelectorAll(".rssbar-ov-item, .rssbar-ov-field").forEach((n) => n.remove());
    const frag = doc.createDocumentFragment();
    for (const m of measurements) {
      const box = doc.createElement("div");
      box.className = "rssbar-ov-box rssbar-ov-item";
      box.style.left = `${m.left}px`;
      box.style.top = `${m.top}px`;
      box.style.width = `${m.width}px`;
      box.style.height = `${m.height}px`;

      const badge = doc.createElement("span");
      badge.className = "rssbar-ov-item-badge";
      badge.textContent = `#${m.idx + 1}`;
      box.appendChild(badge);
      frag.appendChild(box);

      for (const fr of m.fields) {
        const meta = VS_FIELD_META[fr.fname];
        const fbox = doc.createElement("div");
        fbox.className = "rssbar-ov-box rssbar-ov-field";
        fbox.style.left = `${fr.left}px`;
        fbox.style.top = `${fr.top}px`;
        fbox.style.width = `${fr.width}px`;
        fbox.style.height = `${fr.height}px`;
        fbox.style.borderColor = meta.color;
        fbox.style.backgroundColor = meta.bg;

        if (m.idx < 3) {
          const ftag = doc.createElement("span");
          ftag.className = "rssbar-ov-field-tag";
          ftag.style.backgroundColor = meta.color;
          ftag.textContent = meta.label;
          fbox.appendChild(ftag);
        }
        frag.appendChild(fbox);
      }
    }
    root.appendChild(frag);
  }

  function vsScheduleRepaint() {
    clearTimeout(vs.repaintTimer);
    vs.repaintTimer = setTimeout(vsPaintOverlays, 50);
  }

  function vsUpdateToolbarUI() {
    const meta = VS_FIELD_META[vs.activeField] || VS_FIELD_META.title;
    $("vs-hud-dot").style.background = meta.color;

    const iframe = $("vs-iframe");
    const doc = iframe && iframe.contentDocument;
    const matchCount = doc && vs.itemSelector ? vsSafeQueryAll(doc, vs.itemSelector).length : vs.items.length;

    if (matchCount > 0) {
      $("vs-hud-text").textContent = `当前正在选取【${meta.label}】— ${meta.hud}（已框选 ${matchCount} 个条目）`;
      $("vs-match-pill").textContent = `已框选 ${matchCount} 条`;
      $("vs-match-pill").className = "pill pill-ok";
    } else {
      $("vs-hud-text").textContent = meta.hud;
      $("vs-match-pill").textContent = "等待点选";
      $("vs-match-pill").className = "pill pill-info";
    }

    document.querySelectorAll("[data-vs-field]").forEach((btn) => {
      const f = btn.dataset.vsField;
      const isAct = f === vs.activeField;
      const hasVal = Boolean(vs.fields[f] && vs.fields[f].path);
      btn.classList.toggle("active", isAct);
      btn.classList.toggle("has-value", hasVal);
      const chk = btn.querySelector(`[data-fcheck="${f}"]`);
      if (chk) chk.textContent = hasVal ? "✓" : "";
      const clr = btn.querySelector(`[data-fclear="${f}"]`);
      if (clr) clr.classList.toggle("hidden", !hasVal);
    });

    // Scope adjust buttons
    const hasChain = vs.containerChain.length > 1 && vs.containerIdx >= 0;
    $("btn-vs-shrink").disabled = !(hasChain && vs.containerIdx > 0);
    $("btn-vs-expand").disabled = !(hasChain && vs.containerIdx < vs.containerChain.length - 1);

    // Keep manual selector inputs synced
    $("vs-sel-item").value = vs.itemSelector || "";
    $("vs-sel-title").value = (vs.fields.title && vs.fields.title.path) || "";
    $("vs-sel-link").value = (vs.fields.link && vs.fields.link.path) || "";
    $("vs-sel-summary").value = (vs.fields.summary && vs.fields.summary.path) || "";
    $("vs-sel-image").value = (vs.fields.image && vs.fields.image.path) || "";
    $("vs-sel-date").value = (vs.fields.published_at && vs.fields.published_at.path) || "";
    $("vs-sel-author").value = (vs.fields.author && vs.fields.author.path) || "";

    // Confirm button state + mobile preview badge
    const validCount = vs.items.length;
    if ($("vs-mobile-preview-badge")) $("vs-mobile-preview-badge").textContent = validCount;
    $("btn-vs-confirm").disabled = validCount === 0;
    $("vs-confirm-label").textContent =
      validCount > 0 ? `确认生成 RSS 订阅（${validCount} 条）` : "请先在左侧点选条目";
  }

  function vsRenderPreviewSidebar() {
    const cardsBox = $("vs-preview-cards");
    if (!vs.items.length) {
      cardsBox.innerHTML = `<div class="empty-state">
        <strong>尚未匹配到条目</strong>
        <span>点击左侧网页任意文章标题，或点击顶部「智能自动框选」即可实时生成 RSS 预览。</span>
      </div>`;
    } else {
      cardsBox.innerHTML = vs.items
        .slice(0, 25)
        .map((it) => {
          const href = safeHref(it.canonical_url);
          const excerpt = (it.summary || "").replace(/\s+/g, " ").trim().slice(0, 120);
          const thumb =
            it.image_url && /^https?:\/\//i.test(it.image_url)
              ? `<img class="vs-rss-thumb" src="${esc(it.image_url)}" alt="" referrerpolicy="no-referrer" loading="lazy" />`
              : "";
          const dateText = it.published_at ? formatRelTime(it.published_at) : "";
          let domainText = "";
          if (it.canonical_url) {
            try {
              domainText = new URL(it.canonical_url).hostname.replace(/^www\./, "");
            } catch {}
          }
          return `<article class="vs-rss-card">
            ${thumb}
            <div class="vs-rss-card-body">
              <a class="vs-rss-card-title" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(it.title || "无标题")}</a>
              ${excerpt ? `<div class="vs-rss-card-excerpt">${esc(excerpt)}</div>` : ""}
              <div class="vs-rss-card-meta">
                ${it.author ? `<span>👤 ${esc(it.author)}</span>` : ""}
                ${dateText ? `<span>🕒 ${esc(dateText)}</span>` : ""}
                ${domainText ? `<span>🔗 ${esc(domainText)}</span>` : ""}
              </div>
            </div>
          </article>`;
        })
        .join("");
    }

    $("vs-preview-xml").textContent =
      vs.rssXML || "<!-- 选取条目并完成校验后，将在此展示标准 RSS 2.0 XML 输出 -->";
    vsUpdateToolbarUI();
  }

  async function vsSyncServerPreview(immediate = false) {
    clearTimeout(vs.previewTimer);
    if (!vs.itemSelector) {
      vs.items = [];
      vs.recipeYAML = "";
      vs.rssXML = "";
      $("vs-sync-pill").textContent = "等待选取";
      $("vs-sync-pill").className = "pill pill-muted";
      vsRenderPreviewSidebar();
      return;
    }

    // Immediate optimistic client-side extraction for 0ms visual feedback
    const iframe = $("vs-iframe");
    if (iframe && iframe.contentDocument) {
      const localItems = vsExtractClientPreviewItems(iframe.contentDocument);
      if (localItems.length) {
        vs.items = localItems;
        vsRenderPreviewSidebar();
      }
    }

    const runServer = async () => {
      if (vs.previewAbort) {
        try {
          vs.previewAbort.abort();
        } catch {}
      }
      const ctrl = new AbortController();
      vs.previewAbort = ctrl;
      const seq = ++vs.previewSeq;
      $("vs-sync-pill").textContent = "服务端校验中…";
      $("vs-sync-pill").className = "pill pill-info";
      try {
        const res = await api("/api/v1/visual/preview", {
          method: "POST",
          signal: ctrl.signal,
          body: JSON.stringify({
            session_id: vs.sessionId,
            url: vs.url,
            name: $("vs-feed-name").value.trim() || vs.title,
            description: vs.description,
            item_selector: vs.itemSelector,
            fields: vs.fields,
            full_text: $("vs-opt-fulltext").checked,
            proxy_media: $("vs-opt-proxy").checked,
            max_items: 30,
          }),
        });
        if (!vs.open || seq !== vs.previewSeq) return;
        if (!res.ok) {
          vs.items = [];
          vs.recipeYAML = "";
          vs.rssXML = "";
          $("vs-sync-pill").textContent = "校验异常";
          $("vs-sync-pill").className = "pill pill-err";
          vsRenderPreviewSidebar();
          toast(res.error || "规则校验失败");
          return;
        }
        vs.items = res.items || [];
        vs.recipeYAML = res.recipe_yaml || "";
        vs.rssXML = res.rss_xml || "";
        const warnEl = $("vs-warning-banner");
        if (res.warnings && res.warnings.length) {
          warnEl.textContent = res.warnings.join(" ");
          warnEl.classList.remove("hidden");
        } else {
          warnEl.classList.add("hidden");
        }
        $("vs-sync-pill").textContent = `已校验 · ${vs.items.length} 条`;
        $("vs-sync-pill").className = vs.items.length ? "pill pill-ok" : "pill pill-warn";
        vsRenderPreviewSidebar();
      } catch (e) {
        if ((e && e.name === "AbortError") || !vs.open || seq !== vs.previewSeq) return;
        vs.items = [];
        vs.recipeYAML = "";
        vs.rssXML = "";
        $("vs-sync-pill").textContent = "校验失败";
        $("vs-sync-pill").className = "pill pill-err";
        vsRenderPreviewSidebar();
      }
    };

    if (immediate) {
      await runServer();
    } else {
      vs.previewTimer = setTimeout(runServer, 200);
    }
  }

  function vsTryAutoExpandForSecondary(doc, clickedEl) {
    const cards = vsSafeQueryAll(doc, vs.itemSelector);
    if (!cards.length) return null;

    // Find closest existing card by climbing LCA from clickedEl
    let anc = clickedEl.parentElement;
    let guard = 0;
    while (anc && !/^(body|html)$/i.test(anc.tagName) && guard < 6) {
      guard++;
      const containedCards = cards.filter((c) => anc.contains(c));
      if (containedCards.length === 1) {
        // Found a clean single-item wrapper enclosing BOTH the existing card and the clicked secondary element!
        const origCard = containedCards[0];
        const origTitleEl = vs.fields.title ? vsSafeQueryOne(origCard, vs.fields.title.path) : origCard;
        const cands = vsBuildContainerCandidates(doc, origTitleEl || origCard);
        const matchCand = cands.find((c) => c.element === anc);
        if (matchCand) {
          return { newCand: matchCand, origCard, allCands: cands };
        }
      } else if (containedCards.length > 1) {
        break; // Reached the list container holding multiple cards — stop!
      }
      anc = anc.parentElement;
    }
    return null;
  }

  function vsRebaseFieldsToCard(oldCard, newCard) {
    const nextFields = {};
    for (const [k, rule] of Object.entries(vs.fields)) {
      if (!rule || !rule.path) continue;
      const oldEl = vsSafeQueryOne(oldCard, rule.path);
      if (oldEl && (oldEl === newCard || newCard.contains(oldEl))) {
        nextFields[k] = Object.assign({}, rule, { path: vsBuildRelativeSelector(newCard, oldEl) });
      }
    }
    return nextFields;
  }

  function vsHandleCanvasClick(rawEl) {
    const iframe = $("vs-iframe");
    if (!iframe || !iframe.contentDocument) return;
    const doc = iframe.contentDocument;
    const el = vsNormalizePickedElement(rawEl, vs.activeField);
    if (!el) return;

    $("vs-created-bar").classList.add("hidden");

    const currentCards = vs.itemSelector ? vsSafeQueryAll(doc, vs.itemSelector) : [];
    const containingCard = currentCards.find((c) => c === el || c.contains(el)) || null;

    if (vs.activeField === "title" || !vs.itemSelector) {
      if (!containingCard || !vs.itemSelector) {
        const cands = vsBuildContainerCandidates(doc, el);
        if (!cands.length) {
          return toast("未检测到重复条目结构，请尝试点击文章列表中的标题链接。");
        }
        // Pick highest-scoring repeating container
        let bestIdx = 0;
        for (let i = 1; i < cands.length; i++) {
          if (cands[i].score > cands[bestIdx].score) bestIdx = i;
        }
        const best = cands[bestIdx];
        vs.containerChain = cands;
        vs.containerIdx = bestIdx;
        vs.anchorElement = el;
        vs.itemSelector = best.selector;
        vs.fields = { title: { path: best.relTitle } };
        vs.linkManual = false;
        const autoLink = vsResolveLinkForCard(best.element, el);
        if (autoLink) vs.fields.link = autoLink;
        toast(`已自动框选 ${best.count} 条内容！可继续点选「简介 / 图片 / 日期」，或直接生成 RSS`);
      } else {
        vs.anchorElement = el;
        vs.fields.title = { path: vsBuildRelativeSelector(containingCard, el) };
        if (!vs.linkManual) {
          const autoLink = vsResolveLinkForCard(containingCard, el);
          if (autoLink) vs.fields.link = autoLink;
        }
        toast("已更新标题选取规则");
      }
      vsPaintOverlays();
      vsSyncServerPreview(false);
      return;
    }

    // Secondary field picking (summary, image, published_at, author, link)
    let targetCard = containingCard;
    if (!targetCard) {
      const expanded = vsTryAutoExpandForSecondary(doc, el);
      if (expanded) {
        vs.fields = vsRebaseFieldsToCard(expanded.origCard, expanded.newCand.element);
        vs.itemSelector = expanded.newCand.selector;
        vs.containerChain = expanded.allCands;
        vs.containerIdx = expanded.allCands.indexOf(expanded.newCand);
        targetCard = expanded.newCand.element;
        toast(`已自动扩大条目框以包含【${VS_FIELD_META[vs.activeField].label}】（共 ${expanded.newCand.count} 条）`);
      } else {
        return toast(`该元素不在当前蓝色条目框内，请点击条目框内元素，或点击上方「+ 扩大」范围。`);
      }
    }

    const relPath = vsBuildRelativeSelector(targetCard, el);
    const rule = { path: relPath };
    if (vs.activeField === "link") {
      rule.attr = "href";
      vs.linkManual = true;
    } else if (vs.activeField === "published_at" && el.hasAttribute("datetime")) {
      rule.attr = "datetime";
    }
    vs.fields[vs.activeField] = rule;
    toast(`已框选全部条目的【${VS_FIELD_META[vs.activeField].label}】`);
    vsPaintOverlays();
    vsSyncServerPreview(false);
  }

  function vsAdjustContainerScope(delta) {
    const iframe = $("vs-iframe");
    if (!iframe || !iframe.contentDocument) return;
    const nextIdx = vs.containerIdx + delta;
    if (nextIdx < 0 || nextIdx >= vs.containerChain.length) return;
    const prevCand = vs.containerChain[vs.containerIdx];
    const nextCand = vs.containerChain[nextIdx];
    if (!prevCand || !nextCand) return;

    const rebased = {};
    for (const [k, rule] of Object.entries(vs.fields)) {
      if (!rule || !rule.path) continue;
      const oldEl = vsSafeQueryOne(prevCand.element, rule.path);
      if (oldEl && (oldEl === nextCand.element || nextCand.element.contains(oldEl))) {
        rebased[k] = Object.assign({}, rule, { path: vsBuildRelativeSelector(nextCand.element, oldEl) });
      }
    }
    if (!rebased.title && vs.anchorElement && nextCand.element.contains(vs.anchorElement)) {
      rebased.title = { path: vsBuildRelativeSelector(nextCand.element, vs.anchorElement) };
    }
    if (!rebased.link) {
      const autoLink = vsResolveLinkForCard(nextCand.element, vs.anchorElement);
      if (autoLink) rebased.link = autoLink;
    }

    vs.containerIdx = nextIdx;
    vs.itemSelector = nextCand.selector;
    vs.fields = rebased;
    toast(`条目框范围已${delta > 0 ? "扩大" : "缩小"}（${nextCand.selector} · ${nextCand.count} 条）`);
    vsPaintOverlays();
    vsSyncServerPreview(false);
  }

  function vsApplySuggestedSelection() {
    if (!vs.suggested || !vs.suggested.item_selector) {
      return toast("未能自动推测列表结构，请直接在左侧网页点选任意文章标题。");
    }
    vs.itemSelector = vs.suggested.item_selector;
    vs.fields = JSON.parse(JSON.stringify(vs.suggested.fields || {}));
    vs.linkManual = false;
    vs.items = vs.suggested.items || [];
    vs.recipeYAML = vs.suggested.recipe_yaml || "";
    vs.rssXML = vs.suggested.rss_xml || "";

    // Build scope chain from first matched card's title so +/- scope buttons work immediately
    const iframe = $("vs-iframe");
    if (iframe && iframe.contentDocument) {
      const cards = vsSafeQueryAll(iframe.contentDocument, vs.itemSelector);
      if (cards.length) {
        const titleEl = vs.fields.title ? vsSafeQueryOne(cards[0], vs.fields.title.path) : cards[0];
        vs.anchorElement = titleEl || cards[0];
        const cands = vsBuildContainerCandidates(iframe.contentDocument, vs.anchorElement);
        vs.containerChain = cands;
        vs.containerIdx = cands.findIndex((c) => c.selector === vs.itemSelector || c.element === cards[0]);
      }
    }

    $("vs-sync-pill").textContent = `已智能框选 · ${vs.items.length} 条`;
    $("vs-sync-pill").className = vs.items.length ? "pill pill-ok" : "pill pill-warn";
    vsPaintOverlays();
    vsRenderPreviewSidebar();
    toast(`智能自动框选完成（${vs.items.length} 条）！可直接点击网页元素补充或调整字段`);
  }

  function vsBindIframeDocument() {
    const iframe = $("vs-iframe");
    if (!iframe || !iframe.contentDocument || !iframe.contentWindow) return;
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    if (doc._rssbarBound) return;
    doc._rssbarBound = true;

    vsEnsureOverlayRoot(doc);

    doc.addEventListener(
      "mousemove",
      (e) => {
        const target = e.target;
        if (target === vs.hoverTarget) return;
        vs.hoverTarget = target;
        if (vs.hoverRaf) cancelAnimationFrame(vs.hoverRaf);
        vs.hoverRaf = requestAnimationFrame(() => vsDrawHoverBox(target));
      },
      true
    );

    doc.addEventListener(
      "mouseleave",
      () => {
        vs.hoverTarget = null;
        vsDrawHoverBox(null);
      },
      true
    );

    doc.addEventListener(
      "click",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        vsHandleCanvasClick(e.target);
      },
      true
    );

    // Block form submission / mousedown navigation quirks
    doc.addEventListener(
      "submit",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
      },
      true
    );

    win.addEventListener("resize", vsScheduleRepaint, { passive: true });
    doc.addEventListener("load", vsScheduleRepaint, true);

    // Repaint once late stylesheets/fonts settle (tracked so closeVisualStudio clears them)
    vs.lateTimers.forEach((t) => clearTimeout(t));
    vs.lateTimers = [
      setTimeout(vsPaintOverlays, 180),
      setTimeout(vsPaintOverlays, 700),
      setTimeout(vsPaintOverlays, 1600),
    ];
  }

  function vsSetMobilePane(pane) {
    vs.mobilePane = pane === "preview" ? "preview" : "canvas";
    const ws = $("vs-workspace");
    if (ws) {
      ws.classList.toggle("vs-mobile-canvas", vs.mobilePane === "canvas");
      ws.classList.toggle("vs-mobile-preview", vs.mobilePane === "preview");
    }
    document.querySelectorAll("[data-vs-mpane]").forEach((b) => {
      b.classList.toggle("active", b.dataset.vsMpane === vs.mobilePane);
    });
    if (vs.mobilePane === "canvas") vsScheduleRepaint();
  }

  function vsSetActiveField(field) {
    if (!VS_FIELD_META[field]) return;
    vs.activeField = field;
    vsUpdateToolbarUI();
  }

  function vsSetPreviewTab(tab) {
    vs.previewTab = tab;
    document.querySelectorAll("[data-vs-ptab]").forEach((b) => b.classList.toggle("active", b.dataset.vsPtab === tab));
    ["cards", "xml", "selectors"].forEach((t) => {
      const el = $(`vs-pane-${t}`);
      if (el) el.classList.toggle("active", t === tab);
    });
  }

  function vsResetSelection() {
    clearTimeout(vs.previewTimer);
    vs.previewSeq++;
    if (vs.previewAbort) {
      try {
        vs.previewAbort.abort();
      } catch {}
      vs.previewAbort = null;
    }
    vs.itemSelector = "";
    vs.fields = {};
    vs.linkManual = false;
    vs.containerChain = [];
    vs.containerIdx = -1;
    vs.anchorElement = null;
    vs.items = [];
    vs.recipeYAML = "";
    vs.rssXML = "";
    vs.activeField = "title";
    $("vs-created-bar").classList.add("hidden");
    $("vs-sync-pill").textContent = "等待选取";
    $("vs-sync-pill").className = "pill pill-muted";
    vsPaintOverlays();
    vsRenderPreviewSidebar();
  }

  async function openVisualStudio(rawUrl) {
    let url = String(rawUrl || "").trim();
    if (!url) return toast("请先输入想要可视化自定义订阅的网页链接");
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;

    if (vs.snapshotAbort) {
      try {
        vs.snapshotAbort.abort();
      } catch {}
    }
    vs.lateTimers.forEach((t) => clearTimeout(t));
    vs.lateTimers = [];

    const snapCtrl = new AbortController();
    vs.snapshotAbort = snapCtrl;
    const snapSeq = ++vs.snapshotSeq;

    vs.open = true;
    vs.url = url;
    vs.suggested = null;
    vsResetSelection();
    vsSetMobilePane("canvas");
    $("visual-studio").classList.remove("hidden");
    document.body.style.overflow = "hidden";
    $("vs-url-input").value = url;
    $("vs-feed-name").value = "";
    $("vs-warning-banner").classList.add("hidden");
    $("vs-error-state").classList.add("hidden");
    $("vs-loading").classList.remove("hidden");
    $("vs-loading-text").textContent = `正在安全抓取并构建可视化画布：${url}`;
    const iframeEl = $("vs-iframe");
    iframeEl.onload = null;
    iframeEl.src = "about:blank";

    try {
      const res = await api("/api/v1/visual/snapshot", {
        method: "POST",
        signal: snapCtrl.signal,
        body: JSON.stringify({ url, auto_suggest: true }),
      });
      if (!vs.open || snapSeq !== vs.snapshotSeq) return;

      if (!res.ok) {
        $("vs-loading").classList.add("hidden");
        $("vs-error-state").classList.remove("hidden");
        $("vs-error-state").innerHTML = `
          <strong style="color:var(--err-text);font-size:15px;">无法加载该网页的可视化画布</strong>
          <div style="max-width:460px;">${esc(res.error || "目标网页返回异常")}</div>
          <div class="btn-row">
            <button id="vs-err-retry" class="btn btn-sm btn-primary" type="button">重试加载</button>
            <button id="vs-err-close" class="btn btn-sm btn-glass" type="button">返回面板</button>
          </div>`;
        $("vs-err-retry").addEventListener("click", () => openVisualStudio($("vs-url-input").value));
        $("vs-err-close").addEventListener("click", closeVisualStudio);
        return;
      }

      vs.sessionId = res.session_id;
      vs.url = res.url || url;
      vs.finalUrl = res.final_url || url;
      vs.title = res.title || "";
      vs.description = res.description || "";
      vs.levelUsed = res.level_used || "L1";
      vs.suggested = res.suggested_item_selector
        ? {
            item_selector: res.suggested_item_selector,
            fields: res.suggested_fields || {},
            items: res.suggested_items || [],
            recipe_yaml: res.suggested_recipe_yaml || "",
            rss_xml: res.suggested_rss_xml || "",
          }
        : null;

      $("vs-url-input").value = vs.finalUrl;
      $("vs-feed-name").value = vs.title || vs.finalUrl;
      $("vs-level-badge").textContent = `${humanLevel(vs.levelUsed)} · ${res.latency_ms || 0}ms`;
      $("vs-level-badge").classList.remove("hidden");

      if (res.warnings && res.warnings.length) {
        $("vs-warning-banner").textContent = res.warnings.join(" ");
        $("vs-warning-banner").classList.remove("hidden");
      }

      const iframe = $("vs-iframe");
      iframe.onload = () => {
        if (!vs.open || snapSeq !== vs.snapshotSeq) return;
        $("vs-loading").classList.add("hidden");
        vsBindIframeDocument();
        // If auto-suggestion found clean items, pre-populate visual boxes so user immediately sees results and can tweak!
        if (vs.suggested && vs.suggested.items && vs.suggested.items.length >= 2) {
          vsApplySuggestedSelection();
        } else {
          vsUpdateToolbarUI();
        }
      };
      iframe.src = res.frame_url;
    } catch (e) {
      if ((e && e.name === "AbortError") || !vs.open || snapSeq !== vs.snapshotSeq) return;
      $("vs-loading").classList.add("hidden");
      $("vs-error-state").classList.remove("hidden");
      $("vs-error-state").innerHTML = `
        <strong style="color:var(--err-text);font-size:15px;">加载画布失败</strong>
        <div>${esc(e.message)}</div>
        <button id="vs-err-close2" class="btn btn-sm btn-glass" type="button">返回面板</button>`;
      $("vs-err-close2").addEventListener("click", closeVisualStudio);
    }
  }

  function closeVisualStudio() {
    vs.open = false;
    vs.snapshotSeq++;
    vs.previewSeq++;
    if (vs.snapshotAbort) {
      try {
        vs.snapshotAbort.abort();
      } catch {}
      vs.snapshotAbort = null;
    }
    if (vs.previewAbort) {
      try {
        vs.previewAbort.abort();
      } catch {}
      vs.previewAbort = null;
    }
    clearTimeout(vs.previewTimer);
    clearTimeout(vs.repaintTimer);
    if (vs.hoverRaf) cancelAnimationFrame(vs.hoverRaf);
    vs.hoverRaf = 0;
    vs.lateTimers.forEach((t) => clearTimeout(t));
    vs.lateTimers = [];
    vs.anchorElement = null;
    vs.containerChain = [];
    vs.hoverTarget = null;
    $("visual-studio").classList.add("hidden");
    const iframe = $("vs-iframe");
    if (iframe) {
      iframe.onload = null;
      iframe.src = "about:blank";
    }
    document.body.style.overflow = "";
  }

  async function confirmVisualSubscribe() {
    if (!vs.itemSelector) return toast("请先在左侧网页点选至少一个条目标题");
    const btn = $("btn-vs-confirm");
    btn.disabled = true;
    $("vs-confirm-label").textContent = "正在编译抗改版指纹并创建 RSS…";
    try {
      // Guarantee authoritative server-compiled fingerprinted Recipe YAML & items
      await vsSyncServerPreview(true);
      if (!vs.recipeYAML || !vs.items.length) {
        toast("当前选择器未提取到有效条目，请调整框选后再确认");
        return;
      }
      const name = $("vs-feed-name").value.trim() || vs.title || vs.url;
      const created = await api("/api/v1/sources", {
        method: "POST",
        body: JSON.stringify({
          name,
          description: vs.description || "",
          url: vs.url,
          site_url: vs.finalUrl || vs.url,
          current_level: vs.levelUsed || "L1",
          recipe_yaml: vs.recipeYAML,
          full_text: $("vs-opt-fulltext").checked,
          proxy_media: $("vs-opt-proxy").checked,
          initial_items: vs.items,
        }),
      });
      vs.createdRssUrl = created.feed_urls.rss;
      $("vs-created-url").textContent = vs.createdRssUrl;
      $("vs-created-bar").classList.remove("hidden");
      toast(`已成功创建「${name}」并复制 RSS 订阅链接！`);
      copyText(vs.createdRssUrl, " 自定义 RSS 链接");
      loadHealthAndStats();
      loadSources();
    } catch (e) {
      toast("创建订阅失败：" + e.message);
    } finally {
      vsUpdateToolbarUI();
    }
  }

  // Homepage Custom Visual Subscription bindings
  if ($("btn-open-visual")) {
    $("btn-open-visual").addEventListener("click", () => openVisualStudio($("custom-visual-url").value));
  }
  if ($("custom-visual-url")) {
    $("custom-visual-url").addEventListener("keydown", (e) => {
      if (e.key === "Enter") openVisualStudio($("custom-visual-url").value);
    });
  }
  document.querySelectorAll("[data-visual-url]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("custom-visual-url").value = btn.dataset.visualUrl;
      openVisualStudio(btn.dataset.visualUrl);
    });
  });
  if ($("btn-disc-to-visual")) {
    $("btn-disc-to-visual").addEventListener("click", () => {
      const target = (state.lastDiscover && state.lastDiscover.site_url) || $("disc-url").value.trim();
      openVisualStudio(target);
    });
  }

  // Visual Studio internal bindings
  $("btn-vs-close").addEventListener("click", closeVisualStudio);
  $("btn-vs-reload").addEventListener("click", () => openVisualStudio($("vs-url-input").value));
  $("vs-url-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") openVisualStudio($("vs-url-input").value);
  });
  $("btn-vs-auto").addEventListener("click", vsApplySuggestedSelection);
  $("btn-vs-reset").addEventListener("click", () => {
    vsResetSelection();
    toast("已清空框选，可重新点选任意文章标题");
  });
  $("btn-vs-shrink").addEventListener("click", () => vsAdjustContainerScope(-1));
  $("btn-vs-expand").addEventListener("click", () => vsAdjustContainerScope(1));
  $("btn-vs-confirm").addEventListener("click", confirmVisualSubscribe);
  $("btn-vs-copy-rss").addEventListener("click", () => copyText(vs.createdRssUrl, " RSS 链接"));
  $("btn-vs-copy-xml").addEventListener("click", () => copyText(vs.rssXML || "", " RSS 2.0 XML"));

  document.querySelectorAll("[data-vs-field]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const clr = e.target.closest("[data-fclear]");
      if (clr) {
        e.stopPropagation();
        const f = clr.dataset.fclear;
        delete vs.fields[f];
        if (f === "link") vs.linkManual = false;
        if (f === "title") {
          vsResetSelection();
          return;
        }
        vsPaintOverlays();
        vsSyncServerPreview(false);
        return;
      }
      vsSetActiveField(btn.dataset.vsField);
    });
  });

  document.querySelectorAll("[data-vs-ptab]").forEach((btn) => {
    btn.addEventListener("click", () => vsSetPreviewTab(btn.dataset.vsPtab));
  });
  document.querySelectorAll("[data-vs-mpane]").forEach((btn) => {
    btn.addEventListener("click", () => vsSetMobilePane(btn.dataset.vsMpane));
  });

  $("btn-vs-apply-selectors").addEventListener("click", () => {
    const itemSel = $("vs-sel-item").value.trim();
    if (!itemSel) return toast("条目容器选择器 (item_selector) 不能为空");
    vs.itemSelector = itemSel;
    const nextFields = {};
    const pairs = [
      ["title", "vs-sel-title", ""],
      ["link", "vs-sel-link", "href"],
      ["summary", "vs-sel-summary", ""],
      ["image", "vs-sel-image", ""],
      ["published_at", "vs-sel-date", ""],
      ["author", "vs-sel-author", ""],
    ];
    for (const [k, id, defaultAttr] of pairs) {
      const val = $(id).value.trim();
      if (val) {
        nextFields[k] = defaultAttr ? { path: val, attr: defaultAttr } : { path: val };
      }
    }
    vs.fields = nextFields;
    vs.linkManual = Boolean(nextFields.link);
    vsPaintOverlays();
    vsSyncServerPreview(true);
    toast("已应用自定义选择器并刷新框选与预览");
  });

  $("vs-feed-name").addEventListener("change", () => {
    if (vs.itemSelector) vsSyncServerPreview(false);
  });
  $("vs-opt-proxy").addEventListener("change", () => {
    if (vs.itemSelector) vsSyncServerPreview(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && vs.open) closeVisualStudio();
  });

  // ============================================================================
  // External RSS / Atom / JSON Feed & OPML Import + Processing Pipeline Studio
  // ============================================================================
  function makeClientSlug(raw) {
    return String(raw || "")
      .toLowerCase()
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/[^a-z0-9-]+/g, "")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
  }

  function humanFeedFormat(ft, ver) {
    const t = String(ft || "rss").toLowerCase();
    if (t === "atom") return ver ? `Atom ${ver}` : "Atom 1.0";
    if (t === "json") return ver ? `JSON Feed ${ver}` : "JSON Feed";
    return ver ? `RSS ${ver}` : "RSS 2.0";
  }

  async function quickAddGoogleTranslatorFromImporter() {
    try {
      await api("/api/v1/translators", {
        method: "POST",
        body: JSON.stringify({
          name: "Google 免密快速翻译",
          provider: "google",
          default_target_lang: "zh-CN",
          is_default: state.translators.length === 0,
        }),
      });
      await loadTranslatorsQuiet();
      toast("已一键启用「Google 免密快速翻译」，可直接导入并生成译文 RSS！");
    } catch (e) {
      toast("添加失败：" + e.message);
    }
  }

  function refreshRSSImportTranslatorControls() {
    const langHTML = buildLangOptionsHTML("zh-CN");
    const engHTML = [
      `<option value="">默认引擎${state.translators.length ? "" : "（请先配置）"}</option>`,
      ...state.translators.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}${t.is_default ? " (默认)" : ""}</option>`),
    ].join("");

    ["rss-imp-tr-lang", "rss-batch-tr-lang"].forEach((id) => {
      const sel = $(id);
      if (sel && !sel.options.length) sel.innerHTML = langHTML;
    });
    ["rss-imp-tr-engine", "rss-batch-tr-engine"].forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = engHTML;
      if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
    });

    const quickHTML = state.translators.length
      ? `<span class="pill pill-ok">已就绪 ${state.translators.length} 个翻译引擎</span>
         <button class="btn btn-sm btn-glass" data-rss-goto-tr="1" type="button">管理 / 添加更多 API</button>`
      : `<span class="pill pill-warn">尚未配置翻译引擎</span>
         <button class="btn btn-sm btn-primary" data-rss-quick-google="1" type="button">一键启用 Google 免密翻译</button>
         <button class="btn btn-sm btn-glass" data-rss-goto-tr="1" type="button">导入 DeepSeek / DeepL API</button>`;

    ["rss-imp-tr-quickbar", "rss-batch-tr-quickbar"].forEach((id) => {
      const bar = $(id);
      if (!bar) return;
      bar.innerHTML = quickHTML;
      bar.querySelectorAll("[data-rss-quick-google]").forEach((b) =>
        b.addEventListener("click", quickAddGoogleTranslatorFromImporter)
      );
      bar.querySelectorAll("[data-rss-goto-tr]").forEach((b) =>
        b.addEventListener("click", () => switchTab("translate"))
      );
    });
  }

  async function loadTranslatorsQuiet() {
    try {
      const res = await api("/api/v1/translators");
      state.translators = res.translators || [];
      refreshRSSImportTranslatorControls();
    } catch {
      refreshRSSImportTranslatorControls();
    }
  }

  function setRSSImportMode(mode) {
    state.rssImportMode = mode === "batch" ? "batch" : "single";
    document.querySelectorAll("[data-rss-imp-mode]").forEach((b) =>
      b.classList.toggle("active", b.dataset.rssImpMode === state.rssImportMode)
    );
    if ($("rss-imp-pane-single")) $("rss-imp-pane-single").classList.toggle("hidden", state.rssImportMode !== "single");
    if ($("rss-imp-pane-batch")) $("rss-imp-pane-batch").classList.toggle("hidden", state.rssImportMode !== "batch");
  }

  function setRSSTrMode(mode) {
    state.rssTrMode = mode === "translated_only" ? "translated_only" : "bilingual";
    document.querySelectorAll("[data-rss-tr-mode]").forEach((b) =>
      b.classList.toggle("active", b.dataset.rssTrMode === state.rssTrMode)
    );
  }

  function setRSSBatchTrMode(mode) {
    state.rssBatchTrMode = mode === "translated_only" ? "translated_only" : "bilingual";
    document.querySelectorAll("[data-batch-tr-mode]").forEach((b) =>
      b.classList.toggle("active", b.dataset.batchTrMode === state.rssBatchTrMode)
    );
  }

  function updateRSSSlugPreview() {
    const box = $("rss-imp-slug-preview");
    if (!box) return;
    const manualSlug = makeClientSlug($("rss-imp-slug").value);
    const titleSlug = makeClientSlug($("rss-imp-name").value);
    const serverSlug = makeClientSlug(state.rssProbe && state.rssProbe.suggested_slug);
    const clean = manualSlug || titleSlug || serverSlug || "feed-自动生成";
    const base = String(state.publicURL || window.location.origin).replace(/\/+$/, "");
    box.innerHTML = `<span>新 RSS 订阅链接预览：</span><code>${esc(`${base}/feeds/${clean}.xml`)}</code><span class="hint-sm" style="margin:0;">（同时自动提供 .atom 与 .json 格式）</span>`;
  }

  function jumpToRSSImporter(opts = {}) {
    switchTab("discover");
    setRSSImportMode(opts.mode || "single");
    if (opts.preEnableTranslate && $("rss-imp-tr-enable")) {
      $("rss-imp-tr-enable").checked = true;
      $("rss-imp-tr-panel").classList.remove("hidden");
      refreshRSSImportTranslatorControls();
    }
    const card = $("rss-import-card");
    if (card && typeof card.scrollIntoView === "function") {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    setTimeout(() => {
      const inp = opts.mode === "batch" ? $("rss-batch-text") : $("rss-imp-url");
      if (inp) inp.focus();
    }, 240);
  }

  function parseOptionalRSSHeaders() {
    const raw = ($("rss-imp-headers") ? $("rss-imp-headers").value : "").trim();
    if (!raw) return undefined;
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
    } catch {}
    toast("自定义请求头必须是合法 JSON 对象");
    return null;
  }

  async function runRSSProbe(overrideUrl) {
    const rawUrl = (overrideUrl !== undefined ? String(overrideUrl) : $("rss-imp-url").value).trim();
    if (!rawUrl) return toast("请先粘贴要导入的 RSS / Atom / JSON Feed 链接");
    if (overrideUrl !== undefined) $("rss-imp-url").value = rawUrl;

    const customHeaders = parseOptionalRSSHeaders();
    if (customHeaders === null) return;
    const customProxy = ($("rss-imp-proxy-url") ? $("rss-imp-proxy-url").value : "").trim();

    const btn = $("btn-rss-probe");
    btn.disabled = true;
    btn.textContent = "正在解析 RSS…";
    $("rss-imp-created").classList.add("hidden");

    try {
      const res = await api("/api/v1/rss/probe", {
        method: "POST",
        body: JSON.stringify({
          url: rawUrl,
          headers: customHeaders,
          proxy_url: customProxy || undefined,
        }),
      });

      if (!res.ok) {
        toast("解析失败：" + (res.error || "无法读取该 RSS 链接"));
        return;
      }

      state.rssProbe = res;
      $("rss-imp-workspace").classList.remove("hidden");
      $("rss-imp-name").value = res.title || res.feed_url || rawUrl;
      $("rss-imp-slug").value = res.suggested_slug || makeClientSlug(res.title) || "";
      updateRSSSlugPreview();

      const noteLine = (res.notes || [])[0] || "";
      const dupHTML = res.existing_source
        ? `<span class="pill pill-warn">已导入过「${esc(res.existing_source.name)}」</span>
           <button class="btn btn-sm btn-glass" id="btn-rss-copy-existing" type="button">复制已有新 RSS</button>`
        : "";
      $("rss-imp-meta").innerHTML = `
        <span class="pill pill-ok">${esc(humanFeedFormat(res.feed_type, res.feed_version))}</span>
        <span class="pill pill-info">${esc(humanLevel(res.level_used))}</span>
        <span class="pill pill-muted">${res.item_count} 篇文章 · ${res.latency_ms || 0}ms</span>
        ${dupHTML}
        ${noteLine ? `<span class="hint-sm" style="margin:0;">${esc(noteLine)}</span>` : ""}
      `;
      if ($("btn-rss-copy-existing") && res.existing_source) {
        $("btn-rss-copy-existing").addEventListener("click", () =>
          copyText(res.existing_source.rss_url, " 已有 RSSBar 订阅链接")
        );
      }

      // Render multi-feed candidate switcher when a website exposed multiple official feeds
      const cands = res.discovered_feeds || [];
      const candBar = $("rss-imp-candidates");
      if (cands.length > 1) {
        candBar.classList.remove("hidden");
        candBar.innerHTML =
          `<span>检测到多个官方 RSS 源，可点击切换：</span>` +
          cands
            .map((c, idx) => {
              const active = c.url === res.feed_url;
              const lbl = c.title || `${String(c.type || "RSS").toUpperCase()} #${idx + 1}`;
              return `<button class="rss-cand-btn ${active ? "active" : ""}" data-rss-cand-url="${esc(c.url)}" type="button">${esc(lbl)} <span style="opacity:.7;">(${esc(String(c.type || "rss").toUpperCase())})</span></button>`;
            })
            .join("");
        candBar.querySelectorAll("[data-rss-cand-url]").forEach((b) =>
          b.addEventListener("click", () => runRSSProbe(b.dataset.rssCandUrl))
        );
      } else {
        candBar.classList.add("hidden");
        candBar.innerHTML = "";
      }

      $("rss-imp-preview-list").innerHTML = renderArticleCards(
        (res.preview_items || []).slice(0, 8),
        "该 RSS 源当前暂无历史条目（仍可正常导入，新文章发布后将自动拉取与加工）。"
      );
      refreshRSSImportTranslatorControls();
      toast(`解析成功！识别到 ${res.item_count} 篇文章，可按需开启翻译后生成新 RSS`);
    } catch (e) {
      toast("解析失败：" + e.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> 解析并预览 RSS`;
    }
  }

  async function confirmRSSImport() {
    const p = state.rssProbe;
    const targetUrl = (p && p.feed_url) || $("rss-imp-url").value.trim();
    if (!targetUrl) return toast("请先解析有效的 RSS 链接");

    const customHeaders = parseOptionalRSSHeaders();
    if (customHeaders === null) return;

    const trEnabled = $("rss-imp-tr-enable").checked;
    if (trEnabled && !state.translators.length) {
      toast("请先点击「一键启用 Google 免密翻译」或在「智能翻译」中导入翻译 API");
      return;
    }

    const customProxy = ($("rss-imp-proxy-url") ? $("rss-imp-proxy-url").value : "").trim();
    const btn = $("btn-rss-import-confirm");
    btn.disabled = true;
    btn.textContent = trEnabled && $("rss-imp-tr-now").checked ? "正在导入并实时翻译生成新 RSS…" : "正在导入并生成新 RSS…";

    try {
      const payload = {
        url: targetUrl,
        name: $("rss-imp-name").value.trim() || (p && p.title) || targetUrl,
        slug: makeClientSlug($("rss-imp-slug").value),
        description: (p && p.description) || "",
        site_url: (p && p.site_url) || targetUrl,
        icon_url: (p && p.icon_url) || "",
        level_used: (p && p.level_used) || "L0",
        full_text: $("rss-imp-fulltext").checked,
        proxy_media: $("rss-imp-proxy").checked,
        poll_minutes: Number($("rss-imp-poll").value || 0),
        headers: customHeaders,
        egress_profile: customProxy ? `proxy:${customProxy}` : "direct",
        initial_items: (p && p.preview_items) || [],
        translation: trEnabled
          ? {
              enabled: true,
              translator_id: $("rss-imp-tr-engine").value,
              target_lang: $("rss-imp-tr-lang").value || "zh-CN",
              mode: state.rssTrMode,
              translate_body: $("rss-imp-tr-scope").value === "1",
              translate_now: $("rss-imp-tr-now").checked,
              translate_limit: 10,
            }
          : { enabled: false },
      };

      const res = await api("/api/v1/rss/import", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const src = res.source;
      const urls = res.feed_urls || {};
      const trRes = res.translation_result;
      let trBadge = `<span class="pill pill-muted">原文直出</span>`;
      if (res.translation && res.translation.enabled) {
        const modeLbl = res.translation.mode === "translated_only" ? "仅译文" : "双语对照";
        if (trRes && trRes.translated > 0) {
          trBadge = `<span class="pill pill-ok">✓ 已翻译 ${trRes.translated} 篇 · ${modeLbl} (${esc(res.translation.target_lang)})</span>`;
        } else if (res.translation_error) {
          trBadge = `<span class="pill pill-warn">已开启${modeLbl}（即时翻译提示：${esc(res.translation_error)}）</span>`;
        } else {
          trBadge = `<span class="pill pill-info">已开启 ${modeLbl} · ${esc(res.translation.target_lang)}</span>`;
        }
      }

      const createdBox = $("rss-imp-created");
      createdBox.classList.remove("hidden");
      createdBox.innerHTML = `
        <div class="flex-between">
          <div class="btn-row" style="gap:8px;">
            <strong style="color:var(--ok-text);font-size:14.5px;">✓ 已导入「${esc(src.name)}」并生成全新 RSS 链接</strong>
            <span class="pill pill-muted">已入库 ${res.items_imported || 0} 篇</span>
            ${trBadge}
          </div>
          <div class="btn-row">
            <button class="btn btn-sm btn-primary" id="btn-rss-created-read" type="button">在线阅读新订阅</button>
            <button class="btn btn-sm btn-glass" id="btn-rss-created-tr" type="button">去智能翻译微调</button>
            <button class="btn btn-sm btn-glass" id="btn-rss-created-sources" type="button">去我的订阅</button>
          </div>
        </div>
        <div class="rss-created-link-row">
          <span class="pill pill-info">RSS 2.0</span>
          <code>${esc(urls.rss || "")}</code>
          <button class="btn btn-sm btn-primary" data-copy-new-rss="${esc(urls.rss || "")}" data-copy-lbl=" 新 RSS 2.0 链接" type="button">复制新 RSS</button>
          <button class="btn btn-sm btn-glass" data-copy-new-rss="${esc(urls.atom || "")}" data-copy-lbl=" Atom 链接" type="button">复制 Atom</button>
          <button class="btn btn-sm btn-glass" data-copy-new-rss="${esc(urls.json || "")}" data-copy-lbl=" JSON Feed 链接" type="button">复制 JSON</button>
          <a class="btn btn-sm btn-glass" href="${esc(safeHref(urls.rss || ""))}" target="_blank" rel="noopener noreferrer">查看 XML</a>
        </div>
      `;

      createdBox.querySelectorAll("[data-copy-new-rss]").forEach((b) =>
        b.addEventListener("click", () => copyText(b.dataset.copyNewRss, b.dataset.copyLbl))
      );
      if ($("btn-rss-created-read")) {
        $("btn-rss-created-read").addEventListener("click", async () => {
          await loadSources();
          openItemsModal(src.id);
        });
      }
      if ($("btn-rss-created-tr")) {
        $("btn-rss-created-tr").addEventListener("click", () => switchTab("translate"));
      }
      if ($("btn-rss-created-sources")) {
        $("btn-rss-created-sources").addEventListener("click", () => switchTab("sources"));
      }

      if (urls.rss) copyText(urls.rss, " 全新 RSS 链接");
      toast(`导入成功！已自动复制「${src.name}」的新 RSS 链接`);
      loadHealthAndStats();
      loadSources();
    } catch (e) {
      toast("导入失败：" + e.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> 确认导入并生成新 RSS 链接`;
    }
  }

  async function parseRSSBatchInput() {
    const content = ($("rss-batch-text").value || "").trim();
    if (!content) return toast("请先上传 OPML 文件或粘贴至少一个 RSS 链接");
    const btn = $("btn-rss-batch-parse");
    btn.disabled = true;
    btn.textContent = "解析中…";
    $("rss-batch-results").classList.add("hidden");
    try {
      const res = await api("/api/v1/rss/opml/parse", {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      state.rssBatchParsed = res.feeds || [];
      $("rss-batch-preview").classList.remove("hidden");
      $("rss-batch-summary").innerHTML = `
        <span class="pill pill-info">${res.format === "opml" ? "OPML 订阅列表" : "纯文本 RSS 列表"}</span>
        <span class="pill pill-ok">共识别 ${res.total} 个订阅</span>
        ${res.existing_count ? `<span class="pill pill-warn">其中 ${res.existing_count} 个已存在</span>` : ""}
      `;
      $("rss-batch-checklist").innerHTML = state.rssBatchParsed
        .map((f, idx) => {
          const disabled = Boolean(f.self_loop);
          const checked = !disabled && !f.already_exists;
          return `<label class="rss-batch-row">
            <div class="rss-batch-row-left">
              <input type="checkbox" data-batch-idx="${idx}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""} />
              <div class="rss-batch-meta">
                <div class="rss-batch-title">
                  <span>${esc(f.name || f.url)}</span>
                  ${f.category ? `<span class="pill pill-muted">${esc(f.category)}</span>` : ""}
                  ${f.already_exists ? `<span class="pill pill-warn">已存在</span>` : ""}
                  ${f.self_loop ? `<span class="pill pill-err">本机循环链接已禁止</span>` : ""}
                </div>
                <div class="rss-batch-url">${esc(f.url)}</div>
              </div>
            </div>
            ${f.existing_rss_url ? `<button class="btn btn-sm btn-glass" data-batch-copy-ex="${esc(f.existing_rss_url)}" type="button">复制已有 RSS</button>` : ""}
          </label>`;
        })
        .join("");

      $("rss-batch-checklist").querySelectorAll("[data-batch-copy-ex]").forEach((b) =>
        b.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          copyText(b.dataset.batchCopyEx, " 已有 RSS 链接");
        })
      );
      refreshRSSImportTranslatorControls();
      toast(`已解析 ${res.total} 个 RSS 订阅源，勾选后点击批量导入`);
    } catch (e) {
      toast("解析失败：" + e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "解析订阅列表";
    }
  }

  async function submitRSSBatchImport() {
    const selected = [];
    $("rss-batch-checklist").querySelectorAll("[data-batch-idx]:checked").forEach((cb) => {
      const f = state.rssBatchParsed[Number(cb.dataset.batchIdx)];
      if (f) selected.push(f);
    });
    if (!selected.length) return toast("请至少勾选一个要导入的 RSS 链接");

    const trEnabled = $("rss-batch-tr-enable").checked;
    if (trEnabled && !state.translators.length) {
      toast("请先点击「一键启用 Google 免密翻译」或在「智能翻译」中导入翻译 API");
      return;
    }

    const btn = $("btn-rss-batch-submit");
    btn.disabled = true;
    const CHUNK_SIZE = 100;
    const totalChunks = Math.ceil(selected.length / CHUNK_SIZE);
    const agg = { imported: 0, skipped: 0, failed: 0, translation_queued: 0, results: [] };
    try {
      const trPayload = trEnabled
        ? {
            enabled: true,
            translator_id: $("rss-batch-tr-engine").value,
            target_lang: $("rss-batch-tr-lang").value || "zh-CN",
            mode: state.rssBatchTrMode,
            translate_body: $("rss-batch-tr-scope").value === "1",
            translate_now: true,
          }
        : { enabled: false };

      for (let i = 0; i < selected.length; i += CHUNK_SIZE) {
        const chunkIdx = Math.floor(i / CHUNK_SIZE) + 1;
        const slice = selected.slice(i, i + CHUNK_SIZE);
        btn.textContent =
          totalChunks > 1
            ? `正在批量导入第 ${chunkIdx}/${totalChunks} 批（共 ${selected.length} 个）…`
            : `正在批量导入 ${selected.length} 个 RSS 源…`;
        const res = await api("/api/v1/rss/import/batch", {
          method: "POST",
          body: JSON.stringify({
            feeds: slice.map((f) => ({
              url: f.url,
              name: f.name,
              site_url: f.site_url || "",
              description: f.description || "",
              category: f.category || "",
            })),
            skip_existing: $("rss-batch-skip-dup").checked,
            full_text: $("rss-batch-fulltext").checked,
            proxy_media: $("rss-batch-proxy").checked,
            translation: trPayload,
          }),
        });
        agg.imported += res.imported || 0;
        agg.skipped += res.skipped || 0;
        agg.failed += res.failed || 0;
        agg.translation_queued += res.translation_queued || 0;
        if (Array.isArray(res.results)) agg.results.push(...res.results);
      }

      const box = $("rss-batch-results");
      box.classList.remove("hidden");
      const rowsHTML = agg.results
        .map((r) => {
          const stPill =
            r.status === "imported"
              ? `<span class="pill pill-ok">导入成功 · ${r.items_imported || 0} 篇</span>`
              : r.status === "skipped"
              ? `<span class="pill pill-warn">已跳过</span>`
              : `<span class="pill pill-err">失败</span>`;
          const newUrl = r.feed_urls && r.feed_urls.rss ? r.feed_urls.rss : "";
          return `<div class="rss-batch-row">
            <div class="rss-batch-meta">
              <div class="rss-batch-title"><span>${esc(r.name || r.url)}</span>${stPill}</div>
              <div class="rss-batch-url">${newUrl ? `新链接：<code>${esc(newUrl)}</code>` : esc(r.error || r.url)}</div>
            </div>
            ${newUrl ? `<button class="btn btn-sm btn-primary" data-batch-new-copy="${esc(newUrl)}" type="button">复制新 RSS</button>` : ""}
          </div>`;
        })
        .join("");

      box.innerHTML = `
        <div class="divider"></div>
        <div class="flex-between mb-16">
          <div class="btn-row">
            <strong>批量导入完成</strong>
            <span class="pill pill-ok">成功 ${agg.imported}</span>
            ${agg.skipped ? `<span class="pill pill-warn">跳过 ${agg.skipped}</span>` : ""}
            ${agg.failed ? `<span class="pill pill-err">失败 ${agg.failed}</span>` : ""}
            ${agg.translation_queued ? `<span class="pill pill-info">已为 ${agg.translation_queued} 个源启动后台自动翻译</span>` : ""}
          </div>
          <button class="btn btn-sm btn-primary" id="btn-batch-export-opml" type="button">导出全部新链接 OPML</button>
        </div>
        <div class="rss-batch-list">${rowsHTML}</div>
      `;
      if ($("btn-batch-export-opml")) {
        $("btn-batch-export-opml").addEventListener("click", downloadOPML);
      }
      box.querySelectorAll("[data-batch-new-copy]").forEach((b) =>
        b.addEventListener("click", () => copyText(b.dataset.batchNewCopy, " 新 RSS 链接"))
      );
      toast(`批量导入完成：成功 ${agg.imported} 个，跳过 ${agg.skipped} 个${agg.failed ? `，失败 ${agg.failed} 个` : ""}`);
      loadHealthAndStats();
      loadSources();
    } catch (e) {
      toast("批量导入失败：" + e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "批量导入所选并生成新 RSS";
    }
  }

  // Wire External RSS Import Studio bindings
  document.querySelectorAll("[data-rss-imp-mode]").forEach((b) =>
    b.addEventListener("click", () => setRSSImportMode(b.dataset.rssImpMode))
  );
  document.querySelectorAll("[data-rss-tr-mode]").forEach((b) =>
    b.addEventListener("click", () => setRSSTrMode(b.dataset.rssTrMode))
  );
  document.querySelectorAll("[data-batch-tr-mode]").forEach((b) =>
    b.addEventListener("click", () => setRSSBatchTrMode(b.dataset.batchTrMode))
  );
  document.querySelectorAll("[data-rss-sample]").forEach((b) =>
    b.addEventListener("click", () => runRSSProbe(b.dataset.rssSample))
  );
  if ($("btn-rss-probe")) $("btn-rss-probe").addEventListener("click", () => runRSSProbe());
  if ($("rss-imp-url")) {
    $("rss-imp-url").addEventListener("keydown", (e) => {
      if (e.key === "Enter") runRSSProbe();
    });
  }
  if ($("rss-imp-name")) $("rss-imp-name").addEventListener("input", updateRSSSlugPreview);
  if ($("rss-imp-slug")) $("rss-imp-slug").addEventListener("input", updateRSSSlugPreview);
  if ($("rss-imp-tr-enable")) {
    $("rss-imp-tr-enable").addEventListener("change", () => {
      $("rss-imp-tr-panel").classList.toggle("hidden", !$("rss-imp-tr-enable").checked);
      refreshRSSImportTranslatorControls();
    });
  }
  if ($("rss-batch-tr-enable")) {
    $("rss-batch-tr-enable").addEventListener("change", () => {
      $("rss-batch-tr-panel").classList.toggle("hidden", !$("rss-batch-tr-enable").checked);
      refreshRSSImportTranslatorControls();
    });
  }
  if ($("btn-rss-import-confirm")) $("btn-rss-import-confirm").addEventListener("click", confirmRSSImport);
  if ($("btn-rss-imp-reset")) {
    $("btn-rss-imp-reset").addEventListener("click", () => {
      state.rssProbe = null;
      $("rss-imp-url").value = "";
      $("rss-imp-workspace").classList.add("hidden");
      $("rss-imp-created").classList.add("hidden");
    });
  }
  if ($("btn-rss-pick-opml") && $("rss-opml-file")) {
    $("btn-rss-pick-opml").addEventListener("click", () => $("rss-opml-file").click());
    $("rss-opml-file").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      $("rss-opml-filename").textContent = `已选择文件：${file.name}（${(file.size / 1024).toFixed(1)} KB）`;
      const reader = new FileReader();
      reader.onload = () => {
        $("rss-batch-text").value = String(reader.result || "");
        parseRSSBatchInput();
      };
      reader.readAsText(file, "utf-8");
      e.target.value = "";
    });
  }
  if ($("btn-rss-batch-parse")) $("btn-rss-batch-parse").addEventListener("click", parseRSSBatchInput);
  if ($("btn-rss-batch-clear")) {
    $("btn-rss-batch-clear").addEventListener("click", () => {
      state.rssBatchParsed = [];
      $("rss-batch-text").value = "";
      $("rss-batch-preview").classList.add("hidden");
      $("rss-batch-results").classList.add("hidden");
    });
  }
  if ($("btn-batch-sel-new")) {
    $("btn-batch-sel-new").addEventListener("click", () => {
      $("rss-batch-checklist").querySelectorAll("[data-batch-idx]").forEach((cb) => {
        const f = state.rssBatchParsed[Number(cb.dataset.batchIdx)];
        if (!cb.disabled && f) cb.checked = !f.already_exists;
      });
    });
  }
  if ($("btn-batch-sel-all")) {
    $("btn-batch-sel-all").addEventListener("click", () => {
      $("rss-batch-checklist").querySelectorAll("[data-batch-idx]").forEach((cb) => {
        if (!cb.disabled) cb.checked = true;
      });
    });
  }
  if ($("btn-batch-sel-none")) {
    $("btn-batch-sel-none").addEventListener("click", () => {
      $("rss-batch-checklist").querySelectorAll("[data-batch-idx]").forEach((cb) => {
        cb.checked = false;
      });
    });
  }
  if ($("btn-rss-batch-submit")) $("btn-rss-batch-submit").addEventListener("click", submitRSSBatchImport);
  if ($("btn-sources-jump-import")) {
    $("btn-sources-jump-import").addEventListener("click", () => jumpToRSSImporter({ mode: "single" }));
  }
  if ($("btn-tr-jump-import")) {
    $("btn-tr-jump-import").addEventListener("click", () => jumpToRSSImporter({ mode: "single", preEnableTranslate: true }));
  }

  // ============================================================================
  // Bootstrap
  // ============================================================================
  // Auto-hide any client-side broken/unrenderable preview or reader images without leaving empty boxes
  document.addEventListener(
    "error",
    (e) => {
      const el = e.target;
      if (!el || el.tagName !== "IMG") return;
      if (!el.closest("#disc-preview-list, #x-preview-cards, #rss-imp-preview-list, #vs-preview-cards, #modal-body")) return;
      const parent = el.parentElement;
      el.remove();
      if (parent && /^(P|FIGURE|PICTURE)$/.test(parent.tagName) && !parent.textContent.trim() && !parent.querySelector("img,video,audio")) {
        parent.remove();
      }
    },
    true
  );

  function bootstrap() {
    loadHealthAndStats();
    loadPresets();
    loadSources();
    loadTranslatorsQuiet();
  }
  bootstrap();
})();
