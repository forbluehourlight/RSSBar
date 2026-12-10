from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import Any, Optional

import httpx

from app.config import Settings
from app.fetchers.http_tls import FetchedPage, fetch_l1_tls

logger = logging.getLogger("rssbar.fetcher.browser")

LEVEL_ORDER = {"L0": 0, "L1": 1, "L2": 2, "L3a": 3, "L3b": 4}
BLOCKED_RESOURCE_TYPES = {"image", "media", "font", "stylesheet"}


class BrowserPool:
    """
    Bounded, anti-OOM L2 (Lightpanda CDP) and L3 (Patchright / Camoufox) browser controller.
    - Enforces MAX_BROWSER_CONCURRENCY semaphore to protect small VPS RAM.
    - Recycles browser tasks cleanly and strips images/fonts/media.
    - Intercepts JSON XHR/Fetch/GraphQL responses so extraction prefers structured APIs over fragile DOM.
    """

    def __init__(self, settings: Settings):
        self.settings = settings
        self._sem = asyncio.Semaphore(settings.max_browser_concurrency)
        self._tasks_run = 0

    async def close(self) -> None:
        return None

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

        import websockets

        ws_url = cdp_base
        if cdp_base.startswith("http://") or cdp_base.startswith("https://"):
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(f"{cdp_base.rstrip('/')}/json/version")
                r.raise_for_status()
                ws_url = r.json().get("webSocketDebuggerUrl", cdp_base)

        xhr_regex = re.compile(xhr_pattern) if xhr_pattern else None
        xhr_payloads: list[dict[str, Any]] = []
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
                        if body_txt and body_txt.lstrip().startswith(("{", "[")):
                            try:
                                parsed = json.loads(body_txt)
                                xhr_payloads.append({"url": actual_xhr_url, "data": parsed})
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

        return FetchedPage(
            url=url,
            final_url=url,
            status_code=200 if html else 502,
            level_used="L2",
            content_type="text/html",
            html=html,
            xhr_payloads=xhr_payloads,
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
                # Default L3a: Patchright (patched Chromium without CDP automation tells).
                from patchright.async_api import async_playwright  # type: ignore

                async with async_playwright() as p:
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
                    browser = await p.chromium.launch(**launch_kwargs)
                    try:
                        context = await browser.new_context(
                            extra_http_headers=headers or {},
                            viewport={"width": 1280, "height": 800},
                        )
                        page = await context.new_page()
                        return await self._drive_playwright_page(
                            page, url, level_label, headers, cookies, wait_selector, xhr_regex, xhr_payloads, timeout
                        )
                    finally:
                        await browser.close()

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
        # Block heavy visual assets to cut VPS memory and bandwidth by 60%+.
        async def route_filter(route: Any) -> None:
            if route.request.resource_type in BLOCKED_RESOURCE_TYPES:
                await route.abort()
            else:
                await route.continue_()

        await page.route("**/*", route_filter)

        if cookies:
            from urllib.parse import urlparse

            parsed = urlparse(url)
            cookie_objs = []
            for pair in cookies.split(";"):
                if "=" in pair:
                    k, v = pair.strip().split("=", 1)
                    cookie_objs.append({"name": k.strip(), "value": v.strip(), "domain": parsed.hostname, "path": "/"})
            if cookie_objs:
                await page.context.add_cookies(cookie_objs)

        async def on_response(resp: Any) -> None:
            try:
                ct = (resp.headers.get("content-type") or "").lower()
                if "json" not in ct:
                    return
                if xhr_regex and not xhr_regex.search(resp.url):
                    return
                if resp.status >= 400:
                    return
                body = await resp.text()
                if len(body) > 4 * 1024 * 1024:
                    return
                data = json.loads(body)
                xhr_payloads.append({"url": resp.url, "data": data})
            except Exception:
                pass

        xhr_tasks: list[asyncio.Task[Any]] = []
        page.on("response", lambda r: xhr_tasks.append(asyncio.create_task(on_response(r))))

        resp = await page.goto(url, wait_until="domcontentloaded", timeout=int(timeout * 1000))
        if wait_selector:
            try:
                await page.wait_for_selector(wait_selector, timeout=8000)
            except Exception:
                pass
        else:
            await asyncio.sleep(1.5)

        if xhr_tasks:
            await asyncio.gather(*xhr_tasks, return_exceptions=True)

        html = await page.content()
        status_code = resp.status if resp else 200
        final_url = page.url or url
        return FetchedPage(
            url=url,
            final_url=final_url,
            status_code=status_code,
            level_used=level_label,
            content_type="text/html",
            html=html,
            xhr_payloads=xhr_payloads,
        )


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

    # Tier L1: Browser TLS/HTTP2 impersonation (~10MB RAM)
    if min_rank <= 1:
        page = await fetch_l1_tls(
            url,
            tls_profile=tls_profile,
            headers=headers,
            cookies=cookies,
            etag=etag,
            last_modified=last_modified,
            proxy_url=effective_proxy,
        )
        last_page = page
        if page.not_modified:
            return page
        if page.status_code < 400 and not page.blocked_reason and not page.needs_js:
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
    raise RuntimeError(f"No fetch tier available for {url} (min_level={min_level}, available={settings.available_levels})")
