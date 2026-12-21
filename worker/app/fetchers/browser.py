from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import Any, Optional

import httpx

from app.config import Settings
from app.fetchers.http_tls import FetchedPage, detect_block_or_spa, fetch_l1_tls
from app.netutil import is_blocked_host_fast, validate_public_http_url

logger = logging.getLogger("rssbar.fetcher.browser")

LEVEL_ORDER = {"L0": 0, "L1": 1, "L2": 2, "L3a": 3, "L3b": 4}
BLOCKED_RESOURCE_TYPES = {"image", "media", "font", "stylesheet"}
MAX_XHR_PAYLOADS = 20
MAX_XHR_TOTAL_BYTES = 2 * 1024 * 1024


class BrowserPool:
    """
    Bounded, anti-OOM L2 (Lightpanda CDP) and L3 (Patchright / Camoufox) browser controller.
    - Enforces MAX_BROWSER_CONCURRENCY semaphore to protect small VPS RAM.
    - Reuses persistent L3 Chromium across isolated BrowserContexts and recycles after `browser_recycle_after` tasks.
    - Blocks SSRF private/internal requests and caps intercepted XHR payloads & wait timeouts.
    """

    def __init__(self, settings: Settings):
        self.settings = settings
        self._sem = asyncio.Semaphore(settings.max_browser_concurrency)
        self._tasks_run = 0
        self._pw: Any = None
        self._browser: Any = None
        self._browser_proxy: str = ""
        self._browser_uses: int = 0

    async def _recycle_patchright(self) -> None:
        if self._browser is not None:
            try:
                await self._browser.close()
            except Exception:
                pass
            self._browser = None
        if self._pw is not None:
            try:
                await self._pw.stop()
            except Exception:
                pass
            self._pw = None
        self._browser_uses = 0
        self._browser_proxy = ""

    async def close(self) -> None:
        await self._recycle_patchright()

    async def fetch_l2_lightpanda(
        self,
        url: str,
        *,
        wait_selector: str = "",
        xhr_pattern: str = "",
        timeout: float = 20.0,
    ) -> FetchedPage:
        """
        Connects directly to a Lightpanda Zig headless browser over CDP WebSocket (~14MB/page).
        Zero Playwright dependency required in lite/standard builds.
        """
        cdp_base = self.settings.lightpanda_cdp_url
        if not cdp_base:
            raise RuntimeError("LIGHTPANDA_CDP_URL is not configured")
        await validate_public_http_url(url)

        import websockets

        ws_url = cdp_base
        if cdp_base.startswith("http://") or cdp_base.startswith("https://"):
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(f"{cdp_base.rstrip('/')}/json/version")
                r.raise_for_status()
                ws_url = r.json().get("webSocketDebuggerUrl", cdp_base)

        xhr_regex = re.compile(xhr_pattern) if xhr_pattern else None
        xhr_payloads: list[dict[str, Any]] = []
        xhr_bytes = 0
        pending_cmd_urls: dict[int, str] = {}
        msg_id = 0

        async with self._sem:
            async with websockets.connect(ws_url, max_size=16 * 1024 * 1024) as ws:
                async def send_cmd(method: str, params: Optional[dict[str, Any]] = None) -> int:
                    nonlocal msg_id
                    msg_id += 1
                    await ws.send(json.dumps({"id": msg_id, "method": method, "params": params or {}}))
                    return msg_id

                await send_cmd("Page.enable")
                await send_cmd("Network.enable")
                await send_cmd("Runtime.enable")
                await send_cmd("Page.navigate", {"url": url})

                deadline = asyncio.get_running_loop().time() + timeout
                loaded = False
                while asyncio.get_running_loop().time() < deadline:
                    remaining = max(0.2, deadline - asyncio.get_running_loop().time())
                    try:
                        raw = await asyncio.wait_for(ws.recv(), timeout=min(1.5, remaining))
                    except asyncio.TimeoutError:
                        if loaded:
                            break
                        continue
                    data = json.loads(raw)
                    method = data.get("method", "")
                    params = data.get("params", {})

                    if method == "Network.responseReceived":
                        resp_obj = params.get("response", {})
                        mime = (resp_obj.get("mimeType") or "").lower()
                        req_url = resp_obj.get("url", "")
                        if "json" in mime and (not xhr_regex or xhr_regex.search(req_url)):
                            req_id = params.get("requestId", "")
                            if req_id:
                                cmd_id = await send_cmd("Network.getResponseBody", {"requestId": req_id})
                                pending_cmd_urls[cmd_id] = req_url
                    elif method == "Page.loadEventFired":
                        loaded = True
                        if wait_selector:
                            # Poll wait_selector up to 5s via Runtime.evaluate
                            sel_deadline = asyncio.get_running_loop().time() + 5.0
                            while asyncio.get_running_loop().time() < sel_deadline:
                                check_id = await send_cmd(
                                    "Runtime.evaluate",
                                    {
                                        "expression": f"Boolean(document.querySelector({json.dumps(wait_selector)}))",
                                        "returnByValue": True,
                                    },
                                )
                                try:
                                    r_raw = await asyncio.wait_for(ws.recv(), timeout=1.0)
                                    r_obj = json.loads(r_raw)
                                    if r_obj.get("id") == check_id and (r_obj.get("result", {}).get("result", {}) or {}).get("value") is True:
                                        break
                                except asyncio.TimeoutError:
                                    pass
                                await asyncio.sleep(0.3)
                        else:
                            await asyncio.sleep(0.8)
                        break
                    elif "id" in data and isinstance(data.get("result"), dict) and "body" in data["result"]:
                        body_txt = data["result"].get("body", "")
                        actual_xhr_url = pending_cmd_urls.pop(data["id"], url)
                        if (
                            body_txt
                            and len(xhr_payloads) < MAX_XHR_PAYLOADS
                            and xhr_bytes + len(body_txt) <= MAX_XHR_TOTAL_BYTES
                            and body_txt.lstrip().startswith(("{", "["))
                        ):
                            try:
                                parsed = json.loads(body_txt)
                                xhr_payloads.append({"url": actual_xhr_url, "data": parsed})
                                xhr_bytes += len(body_txt)
                            except Exception:
                                pass

                eval_id = await send_cmd(
                    "Runtime.evaluate",
                    {"expression": "document.documentElement.outerHTML", "returnByValue": True},
                )
                html = ""
                end_eval = asyncio.get_running_loop().time() + 5.0
                while asyncio.get_running_loop().time() < end_eval:
                    raw = await asyncio.wait_for(ws.recv(), timeout=3.0)
                    data = json.loads(raw)
                    if data.get("id") == eval_id:
                        html = (data.get("result", {}).get("result", {}) or {}).get("value", "") or ""
                        break

        status_code = 200 if html else 502
        blocked, needs_js = detect_block_or_spa(status_code, {}, html)
        return FetchedPage(
            url=url,
            final_url=url,
            status_code=status_code,
            level_used="L2",
            content_type="text/html",
            html=html,
            xhr_payloads=xhr_payloads,
            blocked_reason=blocked,
            needs_js=needs_js,
        )

    async def fetch_l3_stealth(
        self,
        url: str,
        *,
        headers: Optional[dict[str, str]] = None,
        cookies: str = "",
        proxy_url: str = "",
        wait_selector: str = "",
        xhr_pattern: str = "",
        timeout: float = 30.0,
    ) -> FetchedPage:
        """
        L3a (Patchright stealth Chromium) or L3b (Camoufox patched Firefox) with strict
        memory hygiene, media blocking, and XHR/GraphQL JSON network interception.
        """
        if not self.settings.browser_enabled:
            raise RuntimeError("L3 stealth browser is disabled in lite profile (enable BROWSER_ENABLED=true)")
        await validate_public_http_url(url)

        xhr_regex = re.compile(xhr_pattern) if xhr_pattern else None
        xhr_payloads: list[dict[str, Any]] = []

        async with self._sem:
            self._tasks_run += 1
            engine = self.settings.browser_engine
            level_label = "L3b" if engine == "camoufox" else "L3a"

            if engine == "camoufox":
                from camoufox.async_api import AsyncCamoufox  # type: ignore

                launch_kwargs: dict[str, Any] = {"headless": True}
                if proxy_url:
                    launch_kwargs["proxy"] = {"server": proxy_url}
                async with AsyncCamoufox(**launch_kwargs) as browser:
                    page = await browser.new_page()
                    return await self._drive_playwright_page(
                        page, url, level_label, headers, cookies, wait_selector, xhr_regex, xhr_payloads, timeout
                    )
            else:
                # Default L3a: Persistent Patchright Chromium with isolated BrowserContext per fetch
                # and periodic recycling (`browser_recycle_after`) to avoid cold-start spikes & memory drift.
                from patchright.async_api import async_playwright  # type: ignore

                recycle_limit = max(1, int(self.settings.browser_recycle_after or 30))
                if (
                    self._browser is None
                    or self._browser_proxy != proxy_url
                    or self._browser_uses >= recycle_limit
                    or (hasattr(self._browser, "is_connected") and not self._browser.is_connected())
                ):
                    await self._recycle_patchright()
                    self._pw = await async_playwright().start()
                    launch_kwargs = {
                        "headless": True,
                        "args": [
                            "--disable-dev-shm-usage",
                            "--no-sandbox",
                            "--disable-gpu",
                            "--disable-extensions",
                        ],
                    }
                    if proxy_url:
                        launch_kwargs["proxy"] = {"server": proxy_url}
                    self._browser = await self._pw.chromium.launch(**launch_kwargs)
                    self._browser_proxy = proxy_url
                    self._browser_uses = 0

                self._browser_uses += 1
                context = await self._browser.new_context(
                    extra_http_headers=headers or {},
                    viewport={"width": 1280, "height": 800},
                )
                try:
                    page = await context.new_page()
                    return await self._drive_playwright_page(
                        page, url, level_label, headers, cookies, wait_selector, xhr_regex, xhr_payloads, timeout
                    )
                finally:
                    try:
                        await context.close()
                    except Exception:
                        pass

    async def _drive_playwright_page(
        self,
        page: Any,
        url: str,
        level_label: str,
        headers: Optional[dict[str, str]],
        cookies: str,
        wait_selector: str,
        xhr_regex: Optional[re.Pattern[str]],
        xhr_payloads: list[dict[str, Any]],
        timeout: float,
    ) -> FetchedPage:
        # Block heavy visual assets AND private/internal SSRF requests inside Chromium!
        async def route_filter(route: Any) -> None:
            if route.request.resource_type in BLOCKED_RESOURCE_TYPES or is_blocked_host_fast(route.request.url):
                await route.abort()
            else:
                await route.continue_()

        await page.route("**/*", route_filter)

        if cookies:
            from urllib.parse import urlparse

            parsed = urlparse(url)
            host = (parsed.hostname or "").lower()
            # Scope BYOC cookies to the registrable site (e.g. `.xiaohongshu.com`) so first-party API subdomains
            # (edith.xiaohongshu.com, api.x.com...) receive the session exactly as in a real browser.
            cookie_domain = host
            if host.count(".") >= 1 and not host.replace(".", "").isdigit():
                from app.netutil import _registrable_domain

                cookie_domain = "." + _registrable_domain(host)
            cookie_objs = []
            for pair in cookies.split(";"):
                if "=" in pair:
                    k, v = pair.strip().split("=", 1)
                    cookie_objs.append({"name": k.strip(), "value": v.strip(), "domain": cookie_domain, "path": "/"})
            if cookie_objs:
                await page.context.add_cookies(cookie_objs)

        xhr_total_bytes = 0

        async def on_response(resp: Any) -> None:
            nonlocal xhr_total_bytes
            try:
                if len(xhr_payloads) >= MAX_XHR_PAYLOADS or xhr_total_bytes >= MAX_XHR_TOTAL_BYTES:
                    return
                ct = (resp.headers.get("content-type") or "").lower()
                if "json" not in ct:
                    return
                if xhr_regex and not xhr_regex.search(resp.url):
                    return
                if resp.status >= 400:
                    return
                body = await asyncio.wait_for(resp.text(), timeout=2.5)
                if len(body) > 512 * 1024 or xhr_total_bytes + len(body) > MAX_XHR_TOTAL_BYTES:
                    return
                data = json.loads(body)
                xhr_payloads.append({"url": resp.url, "data": data})
                xhr_total_bytes += len(body)
            except Exception:
                pass

        xhr_tasks: list[asyncio.Task[Any]] = []
        page.on("response", lambda r: xhr_tasks.append(asyncio.create_task(on_response(r))) if len(xhr_tasks) < 40 else None)

        try:
            resp = await page.goto(url, wait_until="domcontentloaded", timeout=int(timeout * 1000))
            if wait_selector:
                try:
                    await page.wait_for_selector(wait_selector, timeout=8000)
                except Exception:
                    pass
            else:
                await asyncio.sleep(1.5)

            if xhr_tasks:
                try:
                    await asyncio.wait_for(asyncio.gather(*xhr_tasks, return_exceptions=True), timeout=2.5)
                except asyncio.TimeoutError:
                    pass
        finally:
            for t in xhr_tasks:
                if not t.done():
                    t.cancel()

        html = await page.content()
        status_code = resp.status if resp else 200
        final_url = page.url or url
        blocked, needs_js = detect_block_or_spa(status_code, {}, html)
        return FetchedPage(
            url=url,
            final_url=final_url,
            status_code=status_code,
            level_used=level_label,
            content_type="text/html",
            html=html,
            xhr_payloads=xhr_payloads,
            blocked_reason=blocked,
            needs_js=needs_js,
        )


_NO_ESCALATE_STATUS = frozenset({404, 410, 429})


async def fetch_with_escalation(
    url: str,
    settings: Settings,
    pool: BrowserPool,
    *,
    min_level: str = "L1",
    max_level: str = "L3a",
    tls_profile: str = "chrome124",
    headers: Optional[dict[str, str]] = None,
    cookies: str = "",
    etag: str = "",
    last_modified: str = "",
    proxy_url: str = "",
    wait_selector: str = "",
    xhr_pattern: str = "",
) -> FetchedPage:
    """
    Executes the L1 -> L2 (Lightpanda) -> L3 (Patchright/Camoufox) escalation ladder.
    Always stays at the lowest successful tier to protect 1C1G–2C4G VPS resources.
    """
    min_rank = LEVEL_ORDER.get(min_level, 1)
    max_rank = LEVEL_ORDER.get(max_level, 3)
    effective_proxy = proxy_url or settings.default_proxy

    last_page: Optional[FetchedPage] = None
    l1_error: Optional[BaseException] = None

    # Tier L1: Browser TLS/HTTP2 impersonation (~10MB RAM)
    if min_rank <= 1:
        has_browser_tier = (max_rank >= 2 and bool(settings.lightpanda_cdp_url)) or (
            max_rank >= 3 and settings.browser_enabled
        )
        try:
            page = await fetch_l1_tls(
                url,
                tls_profile=tls_profile,
                headers=headers,
                cookies=cookies,
                etag=etag,
                last_modified=last_modified,
                proxy_url=effective_proxy,
            )
        except ValueError:
            # Policy rejections (SSRF guard, size cap, binary content, redirect loop): a browser would hit the same wall.
            raise
        except Exception as exc:
            # Transport-level failures (TLS fingerprint resets, timeouts) are exactly what a real browser can get past.
            if not has_browser_tier:
                raise
            logger.info("L1 transport failure for %s (%s); escalating to browser tier", url, exc)
            l1_error = exc
            page = None
        if page is not None:
            last_page = page
            if page.not_modified:
                return page
            if page.status_code < 400 and not page.blocked_reason and not page.needs_js:
                return page
            if page.status_code in _NO_ESCALATE_STATUS and not page.blocked_reason:
                # Missing resources and plain rate limits are not anti-bot walls; spinning up a browser only burns RAM.
                return page
            logger.info(
                "L1 insufficient for %s (status=%d blocked=%s needs_js=%s); checking escalation",
                url, page.status_code, page.blocked_reason, page.needs_js,
            )

    # Tier L2: Lightpanda headless JS engine (~14MB/page, optional)
    if max_rank >= 2 and settings.lightpanda_cdp_url:
        try:
            page = await pool.fetch_l2_lightpanda(
                url, wait_selector=wait_selector, xhr_pattern=xhr_pattern
            )
            last_page = page
            if page.status_code < 400 and page.html and not page.blocked_reason:
                return page
        except Exception as exc:
            logger.warning("L2 Lightpanda escalation failed for %s: %s", url, exc)

    # Tier L3: Stealth browser (Patchright / Camoufox) + XHR interception (optional)
    if max_rank >= 3 and settings.browser_enabled:
        try:
            page = await pool.fetch_l3_stealth(
                url,
                headers=headers,
                cookies=cookies,
                proxy_url=effective_proxy,
                wait_selector=wait_selector,
                xhr_pattern=xhr_pattern,
            )
            return page
        except Exception as exc:
            logger.warning("L3 stealth browser escalation failed for %s: %s", url, exc)

    if last_page is not None:
        return last_page
    if l1_error is not None:
        raise l1_error
    raise RuntimeError(f"No fetch tier available for {url} (min_level={min_level}, available={settings.available_levels})")
