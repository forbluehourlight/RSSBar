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
    logs: [],
    logFilter: "all",
  };

  const $ = (id) => document.getElementById(id);

  // ============================================================================
  // Theme Switcher (Daylight Liquid Glass <-> Obsidian Liquid Glass)
  // ============================================================================
  function applyTheme(theme) {
    const t = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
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
    const u = String(url || "").trim();
    if (u.startsWith("https://") || u.startsWith("http://") || u.startsWith("/")) return u;
    return "#";
  }

  function sanitizeReaderHTML(rawHtml) {
    if (!rawHtml) return "";
    try {
      const doc = new DOMParser().parseFromString(String(rawHtml), "text/html");
      doc.querySelectorAll("script, iframe, object, embed, style, form, input, button, meta, link").forEach((el) => el.remove());
      doc.querySelectorAll("*").forEach((el) => {
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim().toLowerCase();
          if (name.startsWith("on") || ((name === "href" || name === "src" || name === "poster") && val.startsWith("javascript:"))) {
            el.removeAttribute(attr.name);
          }
        }
        if (el.tagName === "A") {
          el.setAttribute("target", "_blank");
          el.setAttribute("rel", "noopener noreferrer");
        }
        if (el.tagName === "IMG") {
          el.setAttribute("loading", "lazy");
          el.setAttribute("referrerpolicy", "no-referrer");
        }
        if (el.tagName === "VIDEO") {
          el.setAttribute("preload", "none");
          el.setAttribute("referrerpolicy", "no-referrer");
        }
      });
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

  function detectSourceBadge(src) {
    const hay = `${src.url || ""} ${src.recipe_yaml || ""}`.toLowerCase();
    if (src.type === "newsletter") return { txt: "✉", bg: "#4f46e5", isOpt: false };
    if (src.type === "push") return { txt: "⚡", bg: "#0284c7", isOpt: false };
    if (hay.includes("x.com") || hay.includes("twitter.com") || (hay.includes("social_adapter") && hay.includes("x:"))) {
      return { txt: "𝕏", bg: "#181c22", isOpt: true };
    }
    if (hay.includes("mp.weixin.qq.com") || hay.includes("wechat://")) {
      return { txt: "微", bg: "#07b359", isOpt: true };
    }
    if (hay.includes("xiaohongshu.com")) {
      return { txt: "红", bg: "#e8324b", isOpt: true };
    }
    if (hay.includes("zhihu.com")) {
      return { txt: "知", bg: "#006fff", isOpt: true };
    }
    if (hay.includes("bsky.app")) {
      return { txt: "🦋", bg: "#0284e8", isOpt: true };
    }
    const ch = (src.name || "R").trim().slice(0, 1).toUpperCase();
    return { txt: ch, bg: "#006fff", isOpt: false };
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
    $("modal-title").textContent = title;
    $("modal-body").innerHTML = html;
    $("modal-backdrop").classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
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
    openModal(
      "管理安全密钥 (Admin Token)",
      `<p class="hint">${esc(note || "填入部署时生成的 RSSBAR_ADMIN_TOKEN（保存在本地浏览器，不会明文暴露）。")}</p>
       <div class="form-row"><label>管理员密钥 (Bearer Token)</label><input id="m-token" type="password" value="${esc(state.token)}" placeholder="输入管理密钥…" /></div>
       <div class="btn-row">
         <button id="m-save-token" class="btn btn-primary" type="button">保存并重新连接</button>
         <button id="m-clear-token" class="btn btn-glass" type="button">清除本地缓存</button>
       </div>`
    );
    $("m-save-token").addEventListener("click", () => {
      state.token = $("m-token").value.trim();
      localStorage.setItem("rssbar_admin_token", state.token);
      closeModal();
      bootstrap();
    });
    $("m-clear-token").addEventListener("click", () => {
      state.token = "";
      localStorage.removeItem("rssbar_admin_token");
      closeModal();
      toast("已清除本地密钥");
    });
  }
  $("btn-auth").addEventListener("click", () => openAuthModal());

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
          initial_items: d.preview_items || [],
        }),
      });
      toast("订阅源创建成功！已自动复制 RSS 链接");
      copyText(res.feed_urls.rss, " RSS 订阅链接");
      loadHealthAndStats();
      loadSources();
    } catch (err) {
      toast("保存失败：" + err.message);
    }
  });

  // Newsletter & Push Quick-Create
  $("btn-create-nl").addEventListener("click", async () => {
    const name = $("nl-name").value.trim();
    if (!name) return toast("请输入简报名称");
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
        await api(`/api/v1/sources/${res.source.id}/test-email`, { method: "POST", body: JSON.stringify({}) });
        toast("测试邮件已入库为 RSS 文章！");
        loadHealthAndStats();
      });
      $("nl-name").value = "";
      loadHealthAndStats();
    } catch (err) {
      toast("创建失败：" + err.message);
    }
  });

  $("btn-create-push").addEventListener("click", async () => {
    const name = $("push-name").value.trim();
    if (!name) return toast("请输入推送通道名称");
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
    } catch (err) {
      toast("创建失败：" + err.message);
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
          } catch (err) {
            toast("导入失败：" + err.message);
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
      const u = new URL(raw);
      if (state.xMode === "profile" || state.xMode === "list") {
        if (noRt && !u.searchParams.has("exclude_retweets")) u.searchParams.set("exclude_retweets", "1");
        if (mediaOnly && !u.searchParams.has("media_only")) u.searchParams.set("media_only", "1");
      }
      return u.toString();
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
    } catch (e) {
      toast("保存失败：" + e.message);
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
      if (f === "ok" && (s.last_status === "error" || s.last_status === "auth_expired")) return false;
      if (f === "attention" && s.last_status !== "error" && s.last_status !== "auth_expired" && s.enabled) return false;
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
        const rssUrl = `${state.publicURL}/feeds/${s.slug}.xml`;
        const pollMin = Math.round((s.poll_interval_sec || 1800) / 60);
        return `<div class="glass glass-interactive source-card">
          <div class="source-head">
            <div class="source-avatar" style="background:${badge.bg};">${esc(badge.txt)}</div>
            <div class="source-info">
              <div class="source-name">
                <span>${esc(s.name)}</span>
                <span class="pill ${st.cls}"><span class="dot ${st.dot}"></span>${esc(st.label)}</span>
                ${!s.enabled ? `<span class="pill pill-warn">已暂停</span>` : ""}
              </div>
              <div class="source-url" title="${esc(s.url || s.inbound_address || "")}">${esc(s.inbound_address || s.url || "推送通道")}</div>
            </div>
          </div>

          <div class="source-stats-line">
            <span>📄 ${s.item_count} 篇</span>
            <span>⚡ ${esc(humanLevel(s.current_level))}</span>
            <span>⏱ ${s.last_latency_ms || 0}ms</span>
            <span>🔄 每 ${pollMin} 分钟</span>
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
        await api(`/api/v1/sources/${b.dataset.testNl}/test-email`, { method: "POST", body: JSON.stringify({}) });
        toast("测试邮件已入库为最新文章！");
        loadSources();
        loadHealthAndStats();
      })
    );
    box.querySelectorAll("[data-del]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("确认删除此订阅源及其归档内容？")) return;
        await api(`/api/v1/sources/${b.dataset.del}`, { method: "DELETE" });
        toast("订阅源已删除");
        loadSources();
        loadHealthAndStats();
      })
    );
  }

  async function loadSources() {
    try {
      const res = await api("/api/v1/sources");
      state.publicURL = res.public_url || window.location.origin;
      state.sources = res.sources || [];
      $("dock-sources-count").textContent = state.sources.length;
      renderSources();
    } catch (e) {
      $("sources-container").innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
    }
  }

  $("btn-refresh-sources").addEventListener("click", loadSources);
  $("sources-search").addEventListener("input", (e) => {
    state.sourceQuery = e.target.value;
    renderSources();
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

  async function openItemsModal(sourceID) {
    const src = state.sources.find((x) => x.id === sourceID);
    openModal(`在线阅读 · ${src ? src.name : ""}`, `<div class="empty-state">正在加载已收录内容…</div>`);
    try {
      const res = await api(`/api/v1/sources/${sourceID}/items?limit=25`);
      const items = res.items || [];
      if (!items.length) {
        $("modal-body").innerHTML = `<div class="empty-state"><strong>暂无已收录文章</strong><span>可点击卡片上的「立即更新」拉取最新内容</span></div>`;
        return;
      }
      $("modal-body").innerHTML = items
        .map((it) => {
          const safeHTML = it.content_html ? sanitizeReaderHTML(it.content_html) : `<p>${esc(it.summary || it.content_text || "")}</p>`;
          return `<article class="reader-article">
            <h4><a href="${esc(safeHref(it.canonical_url))}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a></h4>
            <div class="hint-sm">${esc(it.author || "")}${it.author ? " · " : ""}${esc(formatRelTime(it.published_at))} · <a href="${esc(safeHref(it.canonical_url))}" target="_blank" rel="noopener noreferrer">查看原文 ↗</a></div>
            <div class="reader-content">${safeHTML}</div>
          </article>`;
        })
        .join("");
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

  function openSettingsModal(sourceID) {
    const src = state.sources.find((x) => x.id === sourceID);
    if (!src) return;
    const pollMin = Math.max(5, Math.round((src.poll_interval_sec || 1800) / 60));
    openModal(
      `订阅设置 · ${src.name}`,
      `<div class="form-row"><label>显示名称</label><input id="ms-name" type="text" value="${esc(src.name)}" /></div>
       <div class="form-row"><label>检查更新间隔（分钟）</label><input id="ms-poll" type="number" min="5" max="1440" value="${pollMin}" /></div>
       <div class="switch-group mb-16">
         <label class="toggle-pill"><input id="ms-enabled" type="checkbox" ${src.enabled ? "checked" : ""} /> 开启自动更新</label>
         <label class="toggle-pill"><input id="ms-fulltext" type="checkbox" ${src.full_text ? "checked" : ""} /> 自动抓取全文</label>
         <label class="toggle-pill"><input id="ms-proxy" type="checkbox" ${src.proxy_media ? "checked" : ""} /> 防盗链图片中转</label>
         <label class="toggle-pill"><input id="ms-autoheal" type="checkbox" ${src.auto_heal ? "checked" : ""} /> 网页改版自动修复</label>
       </div>
       <details class="glass-disclosure mb-16">
         <summary>🌐 网络出口策略（可选）</summary>
         <div class="form-row"><label>出口模式（direct 直连 / residential 住宅代理 / proxy:socks5://...）</label><input id="ms-egress" type="text" value="${esc(src.egress_profile || "direct")}" /></div>
       </details>
       <div class="btn-row">
         <button id="ms-save" class="btn btn-primary" type="button">保存设置</button>
         ${src.type === "web" ? `<button id="ms-heal" class="btn btn-warn" type="button">尝试自动修复规则</button>` : ""}
       </div>`
    );
    $("ms-save").addEventListener("click", async () => {
      try {
        const mins = Math.max(5, parseInt($("ms-poll").value, 10) || 30);
        await api(`/api/v1/sources/${sourceID}`, {
          method: "PUT",
          body: JSON.stringify({
            name: $("ms-name").value.trim(),
            egress_profile: $("ms-egress").value.trim() || "direct",
            poll_interval_sec: mins * 60,
            enabled: $("ms-enabled").checked,
            full_text: $("ms-fulltext").checked,
            auto_heal: $("ms-autoheal").checked,
            proxy_media: $("ms-proxy").checked,
          }),
        });
        toast("订阅设置已更新");
        closeModal();
        loadSources();
      } catch (e) {
        toast("保存失败：" + e.message);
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
      }
    });
    $("modal-body").querySelectorAll("[data-rb]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const v = btn.dataset.rb;
        await api(`/api/v1/sources/${sourceID}/recipes/${v}/rollback`, { method: "POST" });
        toast(`已回滚至规则 v${v}`);
        closeModal();
        loadSources();
      })
    );
  }

  // ============================================================================
  // Tab 4: Curated Collections / Virtual Feeds (精选合集)
  // ============================================================================
  async function loadSourcesForPicker() {
    try {
      if (!state.sources.length) {
        const res = await api("/api/v1/sources");
        state.sources = res.sources || [];
      }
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
          await api(`/api/v1/vfeeds/${b.dataset.vdel}`, { method: "DELETE" });
          toast("合集已删除");
          loadVirtualFeeds();
          loadHealthAndStats();
        })
      );
    } catch {}
  }

  $("btn-refresh-vfeeds").addEventListener("click", loadVirtualFeeds);
  $("btn-create-vf").addEventListener("click", async () => {
    const name = $("vf-name").value.trim();
    if (!name) return toast("请给合集起一个名字");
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
          await api(`/api/v1/credentials/${b.dataset.cdel}`, { method: "DELETE" });
          toast("已移除凭据");
          loadCredentials();
          loadSocialStatus();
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
    } else {
      const rawHdr = $("cred-headers").value.trim();
      if (rawHdr) {
        try {
          headersObj = JSON.parse(rawHdr);
        } catch {
          return toast("自定义请求头必须是合法 JSON 格式");
        }
      }
    }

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
  // Bootstrap
  // ============================================================================
  function bootstrap() {
    loadHealthAndStats();
    loadPresets();
  }
  bootstrap();
})();
