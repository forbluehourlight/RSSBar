(() => {
  const state = {
    token: localStorage.getItem("rssbar_admin_token") || "",
    publicURL: window.location.origin,
    lastDiscover: null,
    sources: [],
  };

  const $ = (id) => document.getElementById(id);

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (state.token) headers["Authorization"] = "Bearer " + state.token;
    const res = await fetch(path, Object.assign({}, opts, { headers }));
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      openAuthModal("需要管理员 Token 才能调用接口");
      throw new Error("unauthorized");
    }
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function copyText(txt, label) {
    navigator.clipboard.writeText(txt).then(() => toast(`已复制${label || "链接"}`)).catch(() => toast(txt));
  }

  // --- Tabs ---
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $("tab-" + btn.dataset.tab).classList.add("active");
      if (btn.dataset.tab === "social") loadSocialStatus();
      if (btn.dataset.tab === "sources") loadSources();
      if (btn.dataset.tab === "vfeeds") loadVirtualFeeds();
      if (btn.dataset.tab === "vault") loadCredentials();
      if (btn.dataset.tab === "search") loadLogs();
    });
  });

  // --- Modal ---
  function openModal(title, html) {
    $("modal-title").textContent = title;
    $("modal-body").innerHTML = html;
    $("modal-backdrop").classList.remove("hidden");
  }
  function closeModal() {
    $("modal-backdrop").classList.add("hidden");
  }
  $("modal-close").addEventListener("click", closeModal);
  $("modal-backdrop").addEventListener("click", (e) => {
    if (e.target === $("modal-backdrop")) closeModal();
  });

  function openAuthModal(note = "") {
    openModal(
      "设置 Admin API Token",
      `<p class="hint">${esc(note || "如果服务端配置了 RSSBAR_ADMIN_TOKEN，请在此填入。")}</p>
       <div class="form-row"><label>Bearer Token</label><input id="m-token" type="password" value="${esc(state.token)}" /></div>
       <button id="m-save-token" class="btn btn-primary">保存并刷新</button>`
    );
    $("m-save-token").addEventListener("click", () => {
      state.token = $("m-token").value.trim();
      localStorage.setItem("rssbar_admin_token", state.token);
      closeModal();
      bootstrap();
    });
  }
  $("btn-auth").addEventListener("click", () => openAuthModal());

  // --- Health & Stats ---
  async function loadHealthAndStats() {
    try {
      const h = await fetch("/health").then((r) => r.json());
      if (h.public_url) state.publicURL = h.public_url;
      $("st-mem").textContent = `${(h.go_alloc_mb || 0).toFixed(1)} MB`;
      const httpsPill = $("https-pill");
      if (httpsPill) {
        if (window.location.protocol === "https:" || h.panel_https_only) {
          httpsPill.textContent = h.panel_https_only ? "HTTPS 仅加密面板" : "HTTPS 已加密";
          httpsPill.className = "pill pill-ok";
        } else {
          httpsPill.className = "pill pill-muted hidden";
        }
      }
      const workerOk = h.worker && h.worker.status === "ok";
      const pill = $("health-pill");
      if (workerOk) {
        const levels = (h.worker.available_levels || []).join("/");
        const llm = h.worker.llm_configured ? `AI:${h.worker.llm_model}` : "零LLM确定性模式";
        pill.textContent = `Core OK · Worker(${h.worker.profile}) [${levels}] · ${llm}`;
        pill.className = "pill pill-ok";
      } else {
        pill.textContent = "Core OK · Worker 未连接 (仅 L0/SMTP 可用)";
        pill.className = "pill pill-warn";
      }
    } catch {
      $("health-pill").textContent = "Core 连接异常";
      $("health-pill").className = "pill pill-err";
    }

    try {
      const st = await api("/api/v1/stats");
      $("st-sources").textContent = st.total_sources ?? 0;
      $("st-health").textContent = `${st.healthy_sources ?? 0} / ${st.error_sources ?? 0}`;
      $("st-items").textContent = st.total_items ?? 0;
      $("st-304").textContent = `${((st.not_modified_rate_24h || 0) * 100).toFixed(0)}%`;
    } catch {
      // ignore if unauthorized before token is set
    }
  }

  // --- Discover ---
  $("btn-discover").addEventListener("click", async () => {
    const url = $("disc-url").value.trim();
    if (!url) return toast("请输入目标网址");
    const btn = $("btn-discover");
    btn.disabled = true;
    btn.textContent = "探测与合成中…";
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
      const notes = (res.validation_notes || []).map((n) => `<li>${esc(n)}</li>`).join("");
      $("disc-meta").innerHTML = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <span class="pill pill-info">Tier: ${esc(res.level_used)}</span>
          <span class="pill pill-ok">策略: ${esc(res.strategy)}</span>
          <span class="pill pill-muted">${res.used_ai ? "AI 闭环合成" : "协议/启发式零Token"}</span>
        </div>
        ${res.error ? `<div class="pill pill-err">${esc(res.error)}</div>` : ""}
        ${notes ? `<ul class="item-list">${notes}</ul>` : ""}
      `;
      const preview = (res.preview_items || [])
        .map(
          (it) => `<li><a href="${esc(it.canonical_url)}" target="_blank">${esc(it.title)}</a>
          <div class="item-sub">${esc(it.published_at || "")} ${esc(it.summary ? "· " + it.summary.slice(0, 90) : "")}</div></li>`
        )
        .join("");
      $("disc-preview-list").innerHTML = preview || "<li>未提取到预览条目，可微调 Recipe 或补充 AI Hint。</li>";
      toast("探测完成！");
    } catch (err) {
      toast("探测失败: " + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "智能探测并预览";
    }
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
      toast("已创建订阅源！");
      copyText(res.feed_urls.rss, " RSS 链接");
      loadHealthAndStats();
      loadSources();
    } catch (err) {
      toast("保存失败: " + err.message);
    }
  });

  // --- Newsletter & Push ---
  $("btn-create-nl").addEventListener("click", async () => {
    const name = $("nl-name").value.trim();
    if (!name) return toast("请输入 Newsletter 名称");
    try {
      const res = await api("/api/v1/sources/newsletter", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      const box = $("nl-created");
      box.classList.remove("hidden");
      box.innerHTML = `
        <div><strong>专属收件地址：</strong><code>${esc(res.inbound_address)}</code></div>
        <div style="margin-top:4px;"><strong>RSS 链接：</strong><a href="${esc(res.feed_urls.rss)}" target="_blank">${esc(res.feed_urls.rss)}</a></div>
        <div style="margin-top:8px;"><button class="btn btn-sm btn-ghost" id="btn-send-test-nl">发送一封测试邮件</button></div>
      `;
      $("btn-send-test-nl").addEventListener("click", async () => {
        await api(`/api/v1/sources/${res.source.id}/test-email`, { method: "POST", body: JSON.stringify({}) });
        toast("测试邮件已入库为 RSS 条目！");
        loadHealthAndStats();
      });
      $("nl-name").value = "";
      loadHealthAndStats();
    } catch (err) {
      toast("创建失败: " + err.message);
    }
  });

  $("btn-create-push").addEventListener("click", async () => {
    const name = $("push-name").value.trim();
    if (!name) return toast("请输入 Push 源名称");
    try {
      const res = await api("/api/v1/sources/push", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      const box = $("push-created");
      box.classList.remove("hidden");
      box.innerHTML = `
        <div><strong>Ingest URL：</strong><code>${esc(res.ingest_url)}</code></div>
        <div><strong>Push Token：</strong><code>${esc(res.push_token)}</code></div>
        <div style="margin-top:4px;"><strong>RSS 链接：</strong><a href="${esc(res.feed_urls.rss)}" target="_blank">${esc(res.feed_urls.rss)}</a></div>
      `;
      $("push-name").value = "";
      loadHealthAndStats();
    } catch (err) {
      toast("创建失败: " + err.message);
    }
  });

  // --- Presets ---
  async function loadPresets() {
    try {
      const res = await api("/api/v1/presets");
      const list = res.presets || [];
      if (!list.length) {
        $("presets-list").innerHTML = `<span class="hint">暂无本地预设（可放入 recipes/*.yaml）</span>`;
        return;
      }
      $("presets-list").innerHTML = list
        .map(
          (p, i) => `
          <div class="preset-row">
            <div>
              <strong>${esc(p.name)}</strong>
              <span class="pill pill-info">${esc(p.min_level)} · ${esc(p.strategy)}</span>
              <div class="item-sub">${esc(p.description || p.url)}</div>
            </div>
            <button class="btn btn-sm btn-primary" data-preset="${i}">导入</button>
          </div>`
        )
        .join("");
      document.querySelectorAll("[data-preset]").forEach((btn) => {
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
            toast(`已导入 ${p.name}，后台抓取中`);
            copyText(created.feed_urls.rss, " RSS 链接");
            loadHealthAndStats();
          } catch (err) {
            toast("导入失败: " + err.message);
          }
        });
      });
    } catch {
      $("presets-list").innerHTML = `<span class="hint">设置 Token 后查看预设</span>`;
    }
  }

  // --- Sources List ---
  async function loadSources() {
    try {
      const res = await api("/api/v1/sources");
      state.publicURL = res.public_url || window.location.origin;
      state.sources = res.sources || [];
      if (!state.sources.length) {
        $("sources-container").innerHTML = `<p class="hint">尚未添加任何信息源，请先到「一键建源」添加。</p>`;
        return;
      }
      $("sources-container").innerHTML = state.sources
        .map((s) => {
          const stClass =
            s.last_status === "error" || s.last_status === "auth_expired"
              ? "pill-err"
              : s.last_status === "healed"
              ? "pill-warn"
              : "pill-ok";
          const rssUrl = `${state.publicURL}/feeds/${s.slug}.xml`;
          const atomUrl = `${state.publicURL}/feeds/${s.slug}.atom`;
          const jsonUrl = `${state.publicURL}/feeds/${s.slug}.json`;
          return `
            <div class="source-item">
              <div class="source-top">
                <div class="source-title">
                  <span>${esc(s.name)}</span>
                  <span class="pill pill-info">${esc(s.current_level)}</span>
                  <span class="pill ${stClass}">${esc(s.last_status)}</span>
                  <span class="pill pill-muted">${s.item_count} 条</span>
                  ${!s.enabled ? `<span class="pill pill-warn">已暂停</span>` : ""}
                  ${s.full_text ? `<span class="pill pill-muted">全文</span>` : ""}
                </div>
                <div class="source-actions">
                  <button class="btn btn-sm btn-ghost" data-copy="${esc(rssUrl)}">复制 RSS</button>
                  <button class="btn btn-sm btn-ghost" data-copy="${esc(jsonUrl)}">JSON</button>
                  <a class="btn btn-sm btn-ghost" href="${esc(atomUrl)}" target="_blank">Atom</a>
                  <button class="btn btn-sm btn-ghost" data-items="${s.id}">条目</button>
                  ${
                    s.type === "web"
                      ? `<button class="btn btn-sm btn-primary" data-fetch="${s.id}">立即抓取</button>
                         <button class="btn btn-sm btn-warn" data-heal="${s.id}">规则自愈</button>
                         <button class="btn btn-sm btn-ghost" data-recipe="${s.id}">Recipe v${s.recipe_version}</button>`
                      : ""
                  }
                  ${
                    s.type === "newsletter"
                      ? `<button class="btn btn-sm btn-primary" data-test-nl="${s.id}">发测试邮件</button>`
                      : ""
                  }
                  ${
                    s.type === "push"
                      ? `<button class="btn btn-sm btn-primary" data-push-info="${s.id}">Push 接入</button>`
                      : ""
                  }
                  <button class="btn btn-sm btn-ghost" data-settings="${s.id}">设置</button>
                  <button class="btn btn-sm btn-danger" data-del="${s.id}">删除</button>
                </div>
              </div>
              <div class="source-meta">
                ${s.inbound_address ? `收件箱: <code>${esc(s.inbound_address)}</code> · ` : ""}
                ${s.url ? `来源: ${esc(s.url)} · ` : ""}
                耗时: ${s.last_latency_ms}ms · 下次轮询间隔: ${Math.round((s.poll_interval_sec || 1800) / 60)}m
                ${s.last_error ? `<div style="color:#f87171;margin-top:4px;">最近错误: ${esc(s.last_error)}</div>` : ""}
              </div>
            </div>`;
        })
        .join("");

      $("sources-container").querySelectorAll("[data-copy]").forEach((b) =>
        b.addEventListener("click", () => copyText(b.dataset.copy, "订阅链接"))
      );
      $("sources-container").querySelectorAll("[data-fetch]").forEach((b) =>
        b.addEventListener("click", async () => {
          b.disabled = true;
          try {
            const out = await api(`/api/v1/sources/${b.dataset.fetch}/fetch`, { method: "POST" });
            toast(`抓取完成: ${out.status} (新增 ${out.items_new} 条 / ${out.latency_ms}ms)`);
            loadSources();
            loadHealthAndStats();
          } catch (e) {
            toast("抓取失败: " + e.message);
          } finally {
            b.disabled = false;
          }
        })
      );
      $("sources-container").querySelectorAll("[data-heal]").forEach((b) =>
        b.addEventListener("click", async () => {
          b.disabled = true;
          toast("正在触发规则自愈闭环…");
          try {
            const out = await api(`/api/v1/sources/${b.dataset.heal}/heal`, { method: "POST" });
            const mode = out.used_ai ? "AI" : "确定性";
            toast(out.healed ? `${mode}自愈成功！升级至 Recipe v${out.new_version}` : `自愈未成功: ${out.error || ""}`);
            loadSources();
            loadHealthAndStats();
          } catch (e) {
            toast("自愈失败: " + e.message);
          } finally {
            b.disabled = false;
          }
        })
      );
      $("sources-container").querySelectorAll("[data-items]").forEach((b) =>
        b.addEventListener("click", () => openItemsModal(b.dataset.items))
      );
      $("sources-container").querySelectorAll("[data-recipe]").forEach((b) =>
        b.addEventListener("click", () => openRecipeModal(b.dataset.recipe))
      );
      $("sources-container").querySelectorAll("[data-settings]").forEach((b) =>
        b.addEventListener("click", () => openSettingsModal(b.dataset.settings))
      );
      $("sources-container").querySelectorAll("[data-test-nl]").forEach((b) =>
        b.addEventListener("click", async () => {
          await api(`/api/v1/sources/${b.dataset.testNl}/test-email`, { method: "POST", body: JSON.stringify({}) });
          toast("测试邮件已投递并入库！");
          loadSources();
          loadHealthAndStats();
        })
      );
      $("sources-container").querySelectorAll("[data-push-info]").forEach((b) =>
        b.addEventListener("click", () => openPushInfoModal(b.dataset.pushInfo))
      );
      $("sources-container").querySelectorAll("[data-del]").forEach((b) =>
        b.addEventListener("click", async () => {
          if (!confirm("确认删除此订阅源及其归档条目？")) return;
          await api(`/api/v1/sources/${b.dataset.del}`, { method: "DELETE" });
          toast("已删除");
          loadSources();
          loadHealthAndStats();
        })
      );
    } catch (e) {
      $("sources-container").innerHTML = `<p class="hint">加载失败：${esc(e.message)}</p>`;
    }
  }
  $("btn-refresh-sources").addEventListener("click", loadSources);

  function openSettingsModal(sourceID) {
    const src = state.sources.find((x) => x.id === sourceID);
    if (!src) return;
    const pollMin = Math.max(5, Math.round((src.poll_interval_sec || 1800) / 60));
    openModal(
      `订阅源设置 · ${src.name}`,
      `<div class="form-row"><label>名称</label><input id="ms-name" type="text" value="${esc(src.name)}" /></div>
       <div class="form-row"><label>出口代理策略（direct / residential / proxy:socks5://...）</label><input id="ms-egress" type="text" value="${esc(src.egress_profile || "direct")}" /></div>
       <div class="form-row"><label>基础轮询间隔（分钟，自适应调度会以此为基线浮动）</label><input id="ms-poll" type="text" value="${pollMin}" /></div>
       <div class="checkbox-row">
         <label><input id="ms-enabled" type="checkbox" ${src.enabled ? "checked" : ""} /> 启用自动抓取</label>
         <label><input id="ms-fulltext" type="checkbox" ${src.full_text ? "checked" : ""} /> 全文补全</label>
         <label><input id="ms-autoheal" type="checkbox" ${src.auto_heal ? "checked" : ""} /> AI 自动自愈</label>
         <label><input id="ms-proxy" type="checkbox" ${src.proxy_media ? "checked" : ""} /> 图片防盗链反代</label>
       </div>
       <button id="ms-save" class="btn btn-primary">保存设置</button>`
    );
    $("ms-save").addEventListener("click", async () => {
      try {
        const mins = Math.max(1, parseInt($("ms-poll").value, 10) || 30);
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
        toast("设置已更新");
        closeModal();
        loadSources();
      } catch (e) {
        toast("更新失败: " + e.message);
      }
    });
  }

  function openPushInfoModal(sourceID) {
    const src = state.sources.find((x) => x.id === sourceID);
    if (!src) return;
    const ingestURL = `${state.publicURL}/api/v1/ingest/${src.id}`;
    const snippet = `curl -X POST "${ingestURL}" \\\n  -H "Authorization: Bearer ${src.push_token}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"items":[{"title":"测试推送条目","canonical_url":"https://example.com/1","summary":"来自边缘扩展或外部适配器"}]}'`;
    openModal(
      `Push 源接入指南 · ${src.name}`,
      `<div class="form-row"><label>Source ID（用于 Edge Companion 浏览器扩展）</label><input type="text" readonly value="${esc(src.id)}" /></div>
       <div class="form-row"><label>Push Token</label><input type="text" readonly value="${esc(src.push_token)}" /></div>
       <div class="form-row"><label>Webhook / Curl 示例</label><textarea rows="6" readonly class="code-area">${esc(snippet)}</textarea></div>`
    );
  }

  async function openItemsModal(sourceID) {
    const res = await api(`/api/v1/sources/${sourceID}/items?limit=30`);
    const rows = (res.items || [])
      .map(
        (it) => `<li><a href="${esc(it.canonical_url)}" target="_blank">${esc(it.title)}</a>
          <div class="item-sub">${esc(it.published_at)} ${it.author ? "· " + esc(it.author) : ""}</div>
          <div class="item-sub">${esc((it.summary || it.content_text || "").slice(0, 140))}</div></li>`
      )
      .join("");
    openModal("已归档条目（最近 30 条）", `<ul class="item-list">${rows || "<li>暂无条目</li>"}</ul>`);
  }

  async function openRecipeModal(sourceID) {
    const src = state.sources.find((x) => x.id === sourceID);
    const vers = await api(`/api/v1/sources/${sourceID}/recipes`);
    const verButtons = (vers.versions || [])
      .map(
        (v) => `<div class="preset-row">
          <div><strong>v${v.version}</strong> <span class="pill pill-muted">${esc(v.reason)}</span> <span class="item-sub">${esc(v.created_at)}</span></div>
          <button class="btn btn-sm btn-ghost" data-rb="${v.version}">回滚到此版本</button>
        </div>`
      )
      .join("");
    openModal(
      `Recipe 编辑器 · ${src ? src.name : ""}`,
      `<div class="form-row"><label>当前声明式 Recipe (YAML)</label>
        <textarea id="m-recipe-yaml" rows="12" class="code-area">${esc(src ? src.recipe_yaml : "")}</textarea></div>
       <button id="m-save-recipe" class="btn btn-primary">校验并保存为新版本</button>
       <div class="divider"></div>
       <h4>历史版本与一键回滚</h4>
       <div class="presets-list">${verButtons || "<span class='hint'>暂无历史记录</span>"}</div>`
    );
    $("m-save-recipe").addEventListener("click", async () => {
      try {
        const res = await api(`/api/v1/sources/${sourceID}/recipe`, {
          method: "PUT",
          body: JSON.stringify({ recipe_yaml: $("m-recipe-yaml").value, reason: "manual_ui" }),
        });
        toast(`已保存为 Recipe v${res.version}`);
        closeModal();
        loadSources();
      } catch (e) {
        toast("YAML 校验失败: " + e.message);
      }
    });
    document.querySelectorAll("[data-rb]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const v = btn.dataset.rb;
        await api(`/api/v1/sources/${sourceID}/recipes/${v}/rollback`, { method: "POST" });
        toast(`已回滚至 v${v}`);
        closeModal();
        loadSources();
      })
    );
  }

  // --- Virtual Feeds ---
  async function loadVirtualFeeds() {
    try {
      const res = await api("/api/v1/vfeeds");
      const list = res.virtual_feeds || [];
      $("vfeeds-list").innerHTML = list.length
        ? list
            .map((vf) => {
              const u = `${state.publicURL}/vfeeds/${vf.slug}.xml`;
              return `<div class="source-item">
                <div class="source-top">
                  <strong>${esc(vf.name)}</strong>
                  <div class="source-actions">
                    <button class="btn btn-sm btn-ghost" data-vcopy="${esc(u)}">复制 RSS</button>
                    <button class="btn btn-sm btn-danger" data-vdel="${vf.id}">删除</button>
                  </div>
                </div>
                <div class="source-meta">包含: ${esc((vf.include_keywords || []).join(", ") || "全部")} · 排除: ${esc((vf.exclude_keywords || []).join(", ") || "无")}</div>
              </div>`;
            })
            .join("")
        : `<p class="hint">暂无虚拟聚合源</p>`;
      $("vfeeds-list").querySelectorAll("[data-vcopy]").forEach((b) =>
        b.addEventListener("click", () => copyText(b.dataset.vcopy, "虚拟源链接"))
      );
      $("vfeeds-list").querySelectorAll("[data-vdel]").forEach((b) =>
        b.addEventListener("click", async () => {
          await api(`/api/v1/vfeeds/${b.dataset.vdel}`, { method: "DELETE" });
          toast("已删除");
          loadVirtualFeeds();
        })
      );
    } catch {}
  }

  $("btn-create-vf").addEventListener("click", async () => {
    const name = $("vf-name").value.trim();
    if (!name) return toast("请输入名称");
    const splitCSV = (s) => s.split(/[,，]/).map((x) => x.trim()).filter(Boolean);
    try {
      const res = await api("/api/v1/vfeeds", {
        method: "POST",
        body: JSON.stringify({
          name,
          include_keywords: splitCSV($("vf-include").value),
          exclude_keywords: splitCSV($("vf-exclude").value),
          deduplicate: true,
          max_items: 50,
        }),
      });
      toast("虚拟聚合源已创建！");
      copyText(res.feed_urls.rss, "虚拟源 RSS");
      $("vf-name").value = "";
      loadVirtualFeeds();
    } catch (e) {
      toast("创建失败: " + e.message);
    }
  });

  // --- Credentials Vault ---
  async function loadCredentials() {
    try {
      const res = await api("/api/v1/credentials");
      const list = res.credentials || [];
      $("creds-list").innerHTML = list.length
        ? list
            .map(
              (c) => `<div class="preset-row">
                <div><strong>${esc(c.domain)}</strong> <span class="pill pill-ok">AES-256-GCM</span>
                <div class="item-sub">${esc(c.label || "已加密凭据")} · 更新于 ${esc(c.updated_at)}</div></div>
                <button class="btn btn-sm btn-danger" data-cdel="${c.id}">删除</button>
              </div>`
            )
            .join("")
        : `<p class="hint">暂无托管凭据</p>`;
      $("creds-list").querySelectorAll("[data-cdel]").forEach((b) =>
        b.addEventListener("click", async () => {
          await api(`/api/v1/credentials/${b.dataset.cdel}`, { method: "DELETE" });
          toast("已删除加密凭据");
          loadCredentials();
        })
      );
    } catch {}
  }

  $("btn-save-cred").addEventListener("click", async () => {
    const domain = $("cred-domain").value.trim();
    if (!domain) return toast("请输入域名");
    let headersObj = undefined;
    const rawHdr = $("cred-headers") ? $("cred-headers").value.trim() : "";
    if (rawHdr) {
      try {
        headersObj = JSON.parse(rawHdr);
      } catch {
        return toast("自定义 Header 必须是合法 JSON");
      }
    }
    try {
      const res = await api("/api/v1/credentials", {
        method: "POST",
        body: JSON.stringify({
          domain,
          label: $("cred-label").value.trim(),
          cookies: $("cred-cookies").value.trim(),
          headers: headersObj,
          proxy_url: $("cred-proxy").value.trim(),
        }),
      });
      const revived = res.revived_sources ? `（已自动唤醒 ${res.revived_sources} 个暂停源）` : "";
      toast(`已加密保存 ${domain} 的凭据${revived}`);
      $("cred-domain").value = "";
      $("cred-cookies").value = "";
      if ($("cred-headers")) $("cred-headers").value = "";
      $("cred-proxy").value = "";
      loadCredentials();
    } catch (e) {
      toast("保存失败: " + e.message);
    }
  });

  // --- Social Walled-Garden & Federated Platforms ---
  async function loadSocialStatus() {
    try {
      const res = await api("/api/v1/social/status");
      const plats = res.platforms || [];
      $("social-status-grid").innerHTML = plats
        .map((p) => {
          let badge = `<span class="pill pill-muted">未配置凭据</span>`;
          if (p.auth_expired_count > 0) badge = `<span class="pill pill-err">登录态已过期 (${p.auth_expired_count})</span>`;
          else if (p.has_credential) badge = `<span class="pill pill-ok">已就绪</span>`;
          return `<div class="stat-card">
            <span class="stat-label">${esc(p.name)}</span>
            <div style="margin:6px 0;">${badge} <span class="pill pill-info">${p.source_count} 源</span></div>
            <span class="stat-label">${esc(p.credential_note || p.domain)}</span>
          </div>`;
        })
        .join("");
      $("social-infra-notes").textContent =
        `默认住宅出口代理：${res.default_proxy_set ? "已启用" : "未配置（可在 .env 设置 DEFAULT_RESIDENTIAL_PROXY 或启用 --profile tailscale）"} · ` +
        `HITL 登录态过期告警 Webhook：${res.alert_webhook_enabled ? "已启用" : "未配置（可在 .env 设置 RSSBAR_ALERT_WEBHOOK_URL）"}`;
    } catch {}
  }
  if ($("btn-refresh-social")) $("btn-refresh-social").addEventListener("click", loadSocialStatus);

  async function quickSocialDiscoverAndSubscribe(targetURL, fallbackName, fullText = false, preferFallbackName = false) {
    toast("正在通过专属社交适配器探测…");
    try {
      const d = await api("/api/v1/discover", {
        method: "POST",
        body: JSON.stringify({ url: targetURL, full_text: fullText, proxy_media: true }),
      });
      const resolvedName = preferFallbackName ? (fallbackName || d.name) : (d.name || fallbackName);
      if (d.error && !(d.preview_items && d.preview_items.length)) {
        // Still switch to Discover tab with pre-filled Recipe so user sees exact auth guidance & can save after syncing cookies.
        document.querySelector('[data-tab="discover"]').click();
        $("disc-url").value = targetURL;
        state.lastDiscover = d;
        $("discover-result").classList.remove("hidden");
        $("save-name").value = resolvedName;
        $("save-recipe").value = d.recipe_yaml || "";
        $("disc-meta").innerHTML = `<div class="pill pill-err">${esc(d.error)}</div>`;
        $("disc-preview-list").innerHTML = "<li>同步对应平台 Cookie 到「凭据保险箱」后点击保存即可自动开始拉取。</li>";
        return toast(d.auth_expired ? "需要同步登录态 Cookie" : "探测提示：" + d.error);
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
      toast(`订阅成功（${(d.preview_items || []).length} 条）！已复制 RSS 链接`);
      copyText(created.feed_urls.rss, " RSS 链接");
      loadSocialStatus();
      loadHealthAndStats();
    } catch (e) {
      toast("订阅失败: " + e.message);
    }
  }

  if ($("btn-soc-x")) {
    $("btn-soc-x").addEventListener("click", () => {
      let v = $("soc-x-input").value.trim();
      if (!v) return toast("请输入 X 用户名或链接");
      if (!v.startsWith("http")) v = "https://x.com/" + v.replace(/^@/, "");
      quickSocialDiscoverAndSubscribe(v, v);
    });
  }
  if ($("btn-soc-bsky")) {
    $("btn-soc-bsky").addEventListener("click", () => {
      let v = $("soc-bsky-input").value.trim();
      if (!v) return toast("请输入 Bluesky Handle");
      if (!v.startsWith("http")) v = "https://bsky.app/profile/" + v.replace(/^@/, "");
      quickSocialDiscoverAndSubscribe(v, v);
    });
  }
  if ($("btn-soc-xhs")) {
    $("btn-soc-xhs").addEventListener("click", () => {
      let v = $("soc-xhs-input").value.trim();
      if (!v) return toast("请输入小红书主页链接或用户 ID");
      if (!v.startsWith("http")) v = "https://www.xiaohongshu.com/user/profile/" + v;
      quickSocialDiscoverAndSubscribe(v, "小红书订阅");
    });
  }
  if ($("btn-soc-zhihu")) {
    $("btn-soc-zhihu").addEventListener("click", () => {
      let v = $("soc-zhihu-input").value.trim();
      if (!v) return toast("请输入知乎专栏或主页链接");
      if (!v.startsWith("http://") && !v.startsWith("https://")) v = "https://" + v;
      quickSocialDiscoverAndSubscribe(v, "知乎订阅");
    });
  }
  if ($("btn-soc-zhihu-hot")) {
    $("btn-soc-zhihu-hot").addEventListener("click", () => {
      quickSocialDiscoverAndSubscribe("https://www.zhihu.com/hot", "知乎热榜");
    });
  }
  if ($("btn-wx-search")) {
    $("btn-wx-search").addEventListener("click", async () => {
      const q = $("wx-search-q").value.trim();
      if (!q) return toast("请输入公众号名称");
      $("wx-search-results").innerHTML = `<span class="hint">搜索中…</span>`;
      try {
        const res = await api("/api/v1/social/wechat/search", {
          method: "POST",
          body: JSON.stringify({ query: q }),
        });
        if (!res.ok) {
          $("wx-search-results").innerHTML = `<div class="pill pill-err">${esc(res.error || "搜索失败")}</div>`;
          return;
        }
        const accs = res.accounts || [];
        if (!accs.length) {
          $("wx-search-results").innerHTML = `<span class="hint">未找到匹配的公众号</span>`;
          return;
        }
        $("wx-search-results").innerHTML = accs
          .map(
            (a, idx) => `<div class="preset-row">
              <div><strong>${esc(a.nickname)}</strong> <span class="pill pill-muted">${esc(a.alias || a.fakeid.slice(0, 10))}</span>
              <div class="item-sub">${esc(a.signature || "")}</div></div>
              <button class="btn btn-sm btn-primary" data-wx-sub="${idx}">订阅</button>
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
        $("wx-search-results").innerHTML = `<div class="pill pill-err">${esc(e.message)}</div>`;
      }
    });
  }

  // --- Search & Logs ---
  $("btn-search").addEventListener("click", async () => {
    const q = $("search-q").value.trim();
    if (!q) return;
    try {
      const res = await api(`/api/v1/search?q=${encodeURIComponent(q)}`);
      $("search-results").innerHTML = (res.items || []).length
        ? res.items
            .map(
              (it) => `<li><a href="${esc(it.canonical_url)}" target="_blank">${esc(it.title)}</a>
                <div class="item-sub">${esc(it.published_at)} · ${esc((it.summary || "").slice(0, 120))}</div></li>`
            )
            .join("")
        : "<li>未匹配到相关文章</li>";
    } catch (e) {
      toast("检索失败: " + e.message);
    }
  });

  async function loadLogs() {
    try {
      const res = await api("/api/v1/logs?limit=40");
      $("logs-list").innerHTML = (res.logs || []).length
        ? res.logs
            .map(
              (l) => `<div class="log-row">
                [${esc(l.created_at)}] <strong>${esc(l.level)}</strong>
                <span class="pill ${l.status === "error" || l.status === "auth_expired" ? "pill-err" : l.status === "healed" ? "pill-warn" : "pill-ok"}">${esc(l.status)}</span>
                found=${l.items_found} new=${l.items_new} (${l.latency_ms}ms)
                ${l.error_msg ? `<div style="color:#f87171">${esc(l.error_msg)}</div>` : ""}
              </div>`
            )
            .join("")
        : `<span class="hint">暂无抓取日志</span>`;
    } catch {}
  }
  $("btn-refresh-logs").addEventListener("click", loadLogs);

  function bootstrap() {
    loadHealthAndStats();
    loadPresets();
  }
  bootstrap();
})();
