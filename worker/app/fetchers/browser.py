from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import Any, Optional

import httpx

from app.config import Settings
from app.fetchers.http_tls import FetchedPage, detect_block_or_spa, fetch_l1_tls
from app.netutil import _registrable_domain, is_blocked_host_fast, is_public_url_resolved, validate_public_http_url

logger = logging.getLogger("rssbar.fetcher.browser")

LEVEL_ORDER = {"L0": 0, "L1": 1, "L2": 2, "L3a": 3, "L3b": 4}
BLOCKED_RESOURCE_TYPES = {"image", "media", "font", "stylesheet"}
MAX_XHR_PAYLOADS = 20
MAX_XHR_TOTAL_BYTES = 2 * 1024 * 1024


class _ChromiumHandle:
    """One Patchright driver + Chromium process, reference-counted so recycling never closes it mid-fetch."""

    def __init__(self, pw: Any, browser: Any, proxy: str) -> None:
        self.pw = pw
        self.browser = browser
        self.proxy = proxy
        self.uses = 0
        self.active = 0
        self.retired = False
        self._closed = False

    def healthy(self) -> bool:
        is_connected = getattr(self.browser, "is_connected", None)
        try:
            return bool(is_connected()) if callable(is_connected) else True
        except Exception:
            return False

    async def close(self) -> None:
        if self._closed:
            return
        self._closed = True
        try:
            await self.browser.close()
        except Exception:
            pass
        try:
            await self.pw.stop()
        except Exception:
            pass


class _BlockedNavigation(ValueError):
    """The browser ended up on a private/internal host (redirect or DNS rebinding): never return its content."""


class BrowserPool:
    """
    Bounded, anti-OOM L2 (Lightpanda CDP) and L3 (Patchright / Camoufox) browser controller.
    - Enforces MAX_BROWSER_CONCURRENCY semaphore to protect small VPS RAM.
    - Reuses persistent L3 Chromium across isolated BrowserContexts and recycles after `browser_recycle_after` tasks;
      a retired browser is closed only once its last in-flight fetch finishes.
    - Blocks SSRF private/internal requests (DNS-resolved, cached), drops content of navigations that end on a
      private host, and caps intercepted XHR payloads & wait timeouts.
    """

    def __init__(self, settings: Settings):
        self.settings = settings
        self._sem = asyncio.Semaphore(settings.max_browser_concurrency)
        self._launch_lock = asyncio.Lock()
        self._tasks_run = 0
        self._chromium: Optional[_ChromiumHandle] = None
        self._retired: set[_ChromiumHandle] = set()

    async def _recycle_patchright(self) -> None:
        """Retires the current Chromium; it is closed immediately when idle, otherwise by its last user."""
        handle, self._chromium = self._chromium, None
        if handle is None:
            return
        handle.retired = True
        if handle.active <= 0:
            await handle.close()
        else:
            self._retired.add(handle)

    async def close(self) -> None:
        await self._recycle_patchright()
        for handle in list(self._retired):
            await handle.close()
        self._retired.clear()

    async def _lease_chromium(self, proxy_url: str) -> _ChromiumHandle:
        from patchright.async_api import async_playwright  # type: ignore

        recycle_limit = max(1, int(self.settings.browser_recycle_after or 30))
        async with self._launch_lock:
            handle = self._chromium
            if handle is None or handle.proxy != proxy_url or handle.uses >= recycle_limit or not handle.healthy():
                await self._recycle_patchright()
                pw = await async_playwright().start()
                launch_kwargs: dict[str, Any] = {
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
                try:
                    browser = await pw.chromium.launch(**launch_kwargs)
                except BaseException:
                    try:
                        await pw.stop()
                    except Exception:
                        pass
                    raise
                handle = _ChromiumHandle(pw, browser, proxy_url)
                self._chromium = handle
            handle.uses += 1
            handle.active += 1
            return handle

    async def _release_chromium(self, handle: _ChromiumHandle) -> None:
        handle.active -= 1
        if handle.retired and handle.active <= 0:
            self._retired.discard(handle)
            await handle.close()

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

        A single reader task owns the socket and dispatches command replies by id, so request interception
        (Fetch.requestPaused -> SSRF check) keeps flowing while we wait for selectors or evaluate the DOM.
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
        loop = asyncio.get_running_loop()

        async with self._sem:
            async with websockets.connect(ws_url, max_size=16 * 1024 * 1024) as ws:
                replies: dict[int, asyncio.Future[dict[str, Any]]] = {}
                body_urls: dict[int, str] = {}
                side_tasks: set[asyncio.Task[Any]] = set()
                state = {"msg_id": 0, "loaded": False, "xhr_bytes": 0, "blocked_nav": ""}
                load_event = asyncio.Event()

                async def send(method: str, params: Optional[dict[str, Any]] = None) -> int:
                    state["msg_id"] += 1
                    cmd_id = state["msg_id"]
                    replies[cmd_id] = loop.create_future()
                    await ws.send(json.dumps({"id": cmd_id, "method": method, "params": params or {}}))
                    return cmd_id

                async def call(method: str, params: Optional[dict[str, Any]] = None, wait: float = 5.0) -> dict[str, Any]:
                    cmd_id = await send(method, params)
                    try:
                        return await asyncio.wait_for(replies[cmd_id], timeout=wait)
                    finally:
                        replies.pop(cmd_id, None)

                def spawn(coro: Any) -> None:
                    task = asyncio.create_task(coro)
                    side_tasks.add(task)
                    task.add_done_callback(side_tasks.discard)

                async def on_paused(params: dict[str, Any]) -> None:
                    req_id = params.get("requestId", "")
                    req_url = ((params.get("request") or {}).get("url")) or ""
                    try:
                        allowed = await is_public_url_resolved(req_url)
                    except Exception:
                        allowed = False
                    if not allowed and params.get("resourceType") == "Document":
                        state["blocked_nav"] = req_url
                    method = "Fetch.continueRequest" if allowed else "Fetch.failRequest"
                    payload: dict[str, Any] = {"requestId": req_id}
                    if not allowed:
                        payload["errorReason"] = "BlockedByClient"
                    try:
                        await send(method, payload)
                    except Exception:
                        pass

                async def on_body(cmd_id: int, reply: dict[str, Any]) -> None:
                    body_txt = (reply.get("result") or {}).get("body", "") or ""
                    req_url = body_urls.pop(cmd_id, url)
                    if (
                        body_txt
                        and len(xhr_payloads) < MAX_XHR_PAYLOADS
                        and state["xhr_bytes"] + len(body_txt) <= MAX_XHR_TOTAL_BYTES
                        and body_txt.lstrip().startswith(("{", "["))
                    ):
                        try:
                            xhr_payloads.append({"url": req_url, "data": json.loads(body_txt)})
                            state["xhr_bytes"] += len(body_txt)
                        except Exception:
                            pass

                async def reader() -> None:
                    async for raw in ws:
                        try:
                            data = json.loads(raw)
                        except Exception:
                            continue
                        if "id" in data:
                            cmd_id = data["id"]
                            if cmd_id in body_urls:
                                replies.pop(cmd_id, None)
                                await on_body(cmd_id, data)
                                continue
                            fut = replies.get(cmd_id)
                            if fut is not None and not fut.done():
                                fut.set_result(data)
                            continue
                        method = data.get("method", "")
                        params = data.get("params") or {}
                        if method == "Fetch.requestPaused":
                            spawn(on_paused(params))
                        elif method == "Network.responseReceived":
                            resp_obj = params.get("response") or {}
                            mime = (resp_obj.get("mimeType") or "").lower()
                            req_url = resp_obj.get("url", "")
                            req_id = params.get("requestId", "")
                            if (
                                req_id
                                and "json" in mime
                                and (not xhr_regex or xhr_regex.search(req_url))
                                and not is_blocked_host_fast(req_url)
                                and len(body_urls) + len(xhr_payloads) < MAX_XHR_PAYLOADS
                            ):
                                cmd_id = await send("Network.getResponseBody", {"requestId": req_id})
                                body_urls[cmd_id] = req_url
                        elif method == "Page.loadEventFired":
                            load_event.set()

                reader_task = asyncio.create_task(reader())
                try:
                    await call("Page.enable")
                    await call("Network.enable")
                    await call("Runtime.enable")
                    # Request interception is best-effort: older Lightpanda builds answer with an error and then
                    # never pause requests, which simply leaves us with the initial-URL + final-URL checks.
                    intercept = await call("Fetch.enable", {"patterns": [{"urlPattern": "*", "requestStage": "Request"}]})
                    if intercept.get("error"):
                        logger.debug("Lightpanda Fetch.enable unsupported: %s", intercept.get("error"))
                    nav = await call("Page.navigate", {"url": url}, wait=timeout)
                    nav_error = ((nav.get("result") or {}).get("errorText")) or ""
                    try:
                        await asyncio.wait_for(load_event.wait(), timeout=max(1.0, timeout))
                    except asyncio.TimeoutError:
                        logger.info("L2 load event timeout for %s (navigate error=%r); using partial DOM", url, nav_error)
                    if wait_selector:
                        sel_deadline = loop.time() + 5.0
                        expr = f"Boolean(document.querySelector({json.dumps(wait_selector)}))"
                        while loop.time() < sel_deadline:
                            try:
                                res = await call("Runtime.evaluate", {"expression": expr, "returnByValue": True}, wait=1.5)
                                if ((res.get("result") or {}).get("result") or {}).get("value") is True:
                                    break
                            except asyncio.TimeoutError:
                                pass
                            await asyncio.sleep(0.3)
                    else:
                        await asyncio.sleep(0.8)

                    if state["blocked_nav"]:
                        raise _BlockedNavigation(f"L2 navigation blocked to private host: {state['blocked_nav']}")
                    href_res = await call("Runtime.evaluate", {"expression": "location.href", "returnByValue": True}, wait=3.0)
                    final_url = (((href_res.get("result") or {}).get("result") or {}).get("value")) or url
                    if not isinstance(final_url, str) or not await is_public_url_resolved(final_url):
                        raise _BlockedNavigation(f"L2 navigation ended on a private/unsafe host: {final_url!r}")
                    html_res = await call(
                        "Runtime.evaluate",
                        {"expression": "document.documentElement.outerHTML", "returnByValue": True},
                        wait=5.0,
                    )
                    html = (((html_res.get("result") or {}).get("result") or {}).get("value")) or ""
                    if pending := [t for t in side_tasks if not t.done()]:
                        await asyncio.wait(pending, timeout=1.0)
                finally:
                    reader_task.cancel()
                    for task in list(side_tasks):
                        task.cancel()
                    for fut in replies.values():
                        if not fut.done():
                            fut.cancel()

        status_code = 200 if html else 502
        blocked, needs_js = detect_block_or_spa(status_code, {}, html)
        return FetchedPage(
            url=url,
            final_url=final_url,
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

            # Default L3a: persistent Patchright Chromium with an isolated BrowserContext per fetch and periodic
            # recycling (`browser_recycle_after`) to avoid cold-start spikes & memory drift.
            handle = await self._lease_chromium(proxy_url)
            try:
                context = await handle.browser.new_context(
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
            finally:
                await self._release_chromium(handle)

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
        # Block heavy visual assets AND private/internal SSRF requests inside Chromium. Hostnames are resolved
        # (cached) so public-looking names pointing at RFC1918/metadata IPs are refused too.
        async def route_filter(route: Any) -> None:
            try:
                req_url = route.request.url
                if route.request.resource_type in BLOCKED_RESOURCE_TYPES or not await is_public_url_resolved(req_url):
                    await route.abort()
                else:
                    await route.continue_()
            except Exception:
                try:
                    await route.abort()
                except Exception:
                    pass

        await page.route("**/*", route_filter)

        if cookies:
            from urllib.parse import urlparse

            parsed = urlparse(url)
            host = (parsed.hostname or "").lower()
            # Scope BYOC cookies to the registrable site (e.g. `.xiaohongshu.com`) so first-party API subdomains
            # (edith.xiaohongshu.com, api.x.com...) receive the session exactly as in a real browser.
            cookie_domain = host
            if host.count(".") >= 1 and not host.replace(".", "").isdigit():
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
                if is_blocked_host_fast(resp.url):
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

        final_url = page.url or url
        # Playwright routes only see the first hop of a redirect chain: never hand back content of a navigation
        # that ended on a private/internal host (open redirect -> metadata endpoint, DNS rebinding...).
        if not await is_public_url_resolved(final_url):
            raise _BlockedNavigation(f"{level_label} navigation ended on a private/unsafe host: {final_url!r}")
        html = await page.content()
        status_code = resp.status if resp else 200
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
