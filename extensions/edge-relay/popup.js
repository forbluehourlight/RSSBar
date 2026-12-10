const $ = (id) => document.getElementById(id);

chrome.storage.local.get(["vpsUrl", "token", "sourceId"], (cfg) => {
  if (cfg.vpsUrl) $("vps-url").value = cfg.vpsUrl;
  if (cfg.token) $("token").value = cfg.token;
  if (cfg.sourceId) $("source-id").value = cfg.sourceId;
});

function saveConfig() {
  const vpsUrl = $("vps-url").value.trim().replace(/\/+$/, "");
  const token = $("token").value.trim();
  const sourceId = $("source-id").value.trim();
  chrome.storage.local.set({ vpsUrl, token, sourceId });
  return { vpsUrl, token, sourceId };
}

$("btn-sync-cookie").addEventListener("click", async () => {
  const { vpsUrl, token } = saveConfig();
  if (!vpsUrl) return ($("status").textContent = "请先填写 VPS Core URL");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const u = new URL(tab.url);
    const cookies = await chrome.cookies.getAll({ url: tab.url });
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await fetch(`${vpsUrl}/api/v1/credentials`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        domain: u.hostname,
        label: `Edge Relay (${new Date().toLocaleDateString()})`,
        cookies: cookieHeader,
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    $("status").textContent = `已加密同步 ${u.hostname} 的 ${cookies.length} 条 Cookie 至 VPS 保险箱！`;
  } catch (err) {
    $("status").textContent = `同步失败: ${err.message}`;
  }
});

$("btn-push-page").addEventListener("click", async () => {
  const { vpsUrl, token, sourceId } = saveConfig();
  if (!vpsUrl || !sourceId) return ($("status").textContent = "请填写 VPS URL 与 Push Source ID");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [{ result: items }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const seen = new Set();
        const out = [];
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
    $("status").textContent = `推送成功！采集 ${data.items_received} 条，新增入库 ${data.items_inserted} 条。`;
  } catch (err) {
    $("status").textContent = `推送失败: ${err.message}`;
  }
});
