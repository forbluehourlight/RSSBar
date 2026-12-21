"""Regression tests for the stability review: budgets, credential scoping, decoding, escalation and auth signals."""
from __future__ import annotations

import asyncio
import json
from types import SimpleNamespace

import pytest

from app.extractors import adaptive
from app.extractors.adaptive import _parse_xml_tolerant, _relocated_items_plausible, execute_recipe
from app.fetchers import browser as browser_mod
from app.fetchers.http_tls import FetchedPage, decode_response_bytes
from app.main import _clamp_max_items, _request_budget_seconds, _scoped_credentials
from app.models.schemas import CredentialPayload, WorkerItem
from app.netutil import same_site_domain
from app.social.base import extract_initial_state_from_html
from app.social.zhihu import _is_zhihu_auth_error


def test_request_budget_header_parsing() -> None:
    assert _request_budget_seconds(None, default=40) == 40
    assert _request_budget_seconds("garbage", default=40) == 40
    assert _request_budget_seconds("-5", default=40) == 40
    assert _request_budget_seconds("60000", default=40) == pytest.approx(58.5)
    # Never below 3s, never above 300s.
    assert _request_budget_seconds("1000", default=40) == 3.0
    assert _request_budget_seconds("99999999", default=40) == 300.0


def test_clamp_max_items() -> None:
    assert _clamp_max_items(None, default=25) == 25
    assert _clamp_max_items("abc", default=25) == 25
    assert _clamp_max_items(0, default=25) == 1
    assert _clamp_max_items(10_000, default=25) == 100
    assert _clamp_max_items("30", default=25) == 30


def test_scoped_credentials_only_for_same_site_https() -> None:
    creds = CredentialPayload(cookies="sid=secret", headers={"Authorization": "Bearer t", "User-Agent": "UA"})

    headers, cookies = _scoped_credentials(creds, "https://www.example.com/feed", "https://blog.example.com/a/1")
    assert cookies == "sid=secret"
    assert headers and headers.get("Authorization") == "Bearer t"

    # Third-party article: no cookies, no auth header.
    headers, cookies = _scoped_credentials(creds, "https://www.example.com/feed", "https://evil.org/a/1")
    assert cookies == ""
    assert not headers or "Authorization" not in headers

    # Same site but cleartext: no cookies.
    headers, cookies = _scoped_credentials(creds, "https://www.example.com/feed", "http://www.example.com/a/1")
    assert cookies == ""

    # Unknown subscription site: never attach session credentials.
    _, cookies = _scoped_credentials(creds, "", "https://www.example.com/a/1")
    assert cookies == ""


def test_same_site_domain_multi_label_suffixes() -> None:
    assert same_site_domain("https://www.bbc.co.uk/news", "https://feeds.bbc.co.uk/rss")
    assert not same_site_domain("https://www.bbc.co.uk/news", "https://evil.co.uk/")
    assert not same_site_domain("https://alice.github.io/", "https://mallory.github.io/")
    assert same_site_domain("https://x.com/home", "https://pbs.x.com/img.jpg")


def test_decode_mislabeled_latin1_utf8() -> None:
    assert decode_response_bytes("标题 café".encode(), "text/html; charset=iso-8859-1") == "标题 café"
    # Genuine latin-1 bytes still decode with the declared charset.
    assert decode_response_bytes("café".encode("latin-1"), "text/html; charset=iso-8859-1") == "café"


def test_parse_xml_tolerant_ignores_declared_gbk_after_decoding() -> None:
    xml = '<?xml version="1.0" encoding="gb2312"?><rss><channel><item><title>中文标题</title></item></channel></rss>'
    root = _parse_xml_tolerant(xml)
    assert root is not None
    assert root.findtext(".//item/title") == "中文标题"


def test_execute_recipe_never_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    def boom(page, recipe):
        raise RuntimeError("bad recipe")

    monkeypatch.setattr(adaptive, "_execute_recipe_unsafe", boom)
    page = FetchedPage(url="https://example.com", final_url="https://example.com", status_code=200, html="<html></html>")
    items, relocated, rec = execute_recipe(page, {"extract": {"strategy": "css"}})
    assert items == [] and relocated is False and rec == {"extract": {"strategy": "css"}}


def test_relocated_items_quality_gate() -> None:
    menu = [WorkerItem(title=t, canonical_url=f"https://example.com/{t}") for t in ("首页", "关于", "联系", "登录")]
    assert not _relocated_items_plausible(menu, {})

    articles = [
        WorkerItem(title=f"An actual article headline number {i}", canonical_url=f"https://example.com/post/{i}")
        for i in range(10)
    ]
    assert _relocated_items_plausible(articles, {"sibling_count": 12})
    # Far fewer items than the fingerprinted sibling group: probably a different, smaller list.
    assert not _relocated_items_plausible(articles[:2], {"sibling_count": 20})


def test_extract_initial_state_with_trailing_js() -> None:
    html = '<script>window.__INITIAL_STATE__={"a":{"b":[1,2]},"c":"x"};window.foo=1;</script>'
    assert extract_initial_state_from_html(html) == {"a": {"b": [1, 2]}, "c": "x"}


def test_zhihu_auth_error_ignores_risk_control() -> None:
    assert _is_zhihu_auth_error(401, None)
    assert _is_zhihu_auth_error(200, {"error": {"code": 10002}})
    assert not _is_zhihu_auth_error(403, None)
    assert not _is_zhihu_auth_error(403, {"error": {"code": 40362}})


def _settings(*, browser: bool) -> SimpleNamespace:
    return SimpleNamespace(default_proxy="", lightpanda_cdp_url="", browser_enabled=browser, available_levels=["L1"])


@pytest.mark.asyncio
async def test_escalation_skips_browser_on_404(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_l1(url, **kw):
        return FetchedPage(url=url, final_url=url, status_code=404)

    async def must_not_run(*a, **kw):
        raise AssertionError("browser tier must not run for a plain 404")

    monkeypatch.setattr(browser_mod, "fetch_l1_tls", fake_l1)
    pool = SimpleNamespace(fetch_l3_stealth=must_not_run, fetch_l2_lightpanda=must_not_run)
    page = await browser_mod.fetch_with_escalation("https://example.com/x", _settings(browser=True), pool)
    assert page.status_code == 404


@pytest.mark.asyncio
async def test_escalation_after_l1_transport_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    async def failing_l1(url, **kw):
        raise ConnectionResetError("tls reset")

    async def fake_l3(url, **kw):
        return FetchedPage(url=url, final_url=url, status_code=200, level_used="L3", html="<html>ok</html>")

    monkeypatch.setattr(browser_mod, "fetch_l1_tls", failing_l1)
    pool = SimpleNamespace(fetch_l3_stealth=fake_l3)
    page = await browser_mod.fetch_with_escalation("https://example.com/x", _settings(browser=True), pool)
    assert page.level_used == "L3"

    # Without a browser tier the original L1 error surfaces unchanged.
    with pytest.raises(ConnectionResetError):
        await browser_mod.fetch_with_escalation("https://example.com/x", _settings(browser=False), pool)


@pytest.mark.asyncio
async def test_escalation_does_not_bypass_policy_errors(monkeypatch: pytest.MonkeyPatch) -> None:
    async def policy_l1(url, **kw):
        raise ValueError("blocked private address")

    async def must_not_run(*a, **kw):
        raise AssertionError("browser tier must not run after a policy rejection")

    monkeypatch.setattr(browser_mod, "fetch_l1_tls", policy_l1)
    pool = SimpleNamespace(fetch_l3_stealth=must_not_run)
    with pytest.raises(ValueError):
        await browser_mod.fetch_with_escalation("https://example.com/x", _settings(browser=True), pool)


# ---------------------------------------------------------------------------------------------------------------
# Browser pool: recycling must never close a Chromium that another fetch is still using.
# ---------------------------------------------------------------------------------------------------------------


class _FakeChromium:
    def __init__(self) -> None:
        self.closed = False

    def is_connected(self) -> bool:
        return not self.closed

    async def close(self) -> None:
        self.closed = True


def _install_fake_patchright(monkeypatch: pytest.MonkeyPatch, launched: list[_FakeChromium]) -> None:
    import sys
    import types

    class _PW:
        def __init__(self) -> None:
            self.chromium = SimpleNamespace(launch=self._launch)

        async def _launch(self, **kw):
            b = _FakeChromium()
            launched.append(b)
            return b

        async def stop(self) -> None:
            return None

    class _Starter:
        async def start(self):
            return _PW()

    mod = types.ModuleType("patchright.async_api")
    mod.async_playwright = lambda: _Starter()  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "patchright", types.ModuleType("patchright"))
    monkeypatch.setitem(sys.modules, "patchright.async_api", mod)


@pytest.mark.asyncio
async def test_browser_recycle_waits_for_in_flight_fetch(monkeypatch: pytest.MonkeyPatch) -> None:
    launched: list[_FakeChromium] = []
    _install_fake_patchright(monkeypatch, launched)
    settings = SimpleNamespace(max_browser_concurrency=2, browser_recycle_after=1)
    pool = browser_mod.BrowserPool(settings)  # type: ignore[arg-type]

    first = await pool._lease_chromium("")
    second = await pool._lease_chromium("")  # recycle limit reached -> new browser while `first` is busy
    assert first is not second and len(launched) == 2
    assert first.retired and not launched[0].closed, "busy browser must not be closed by recycling"

    await pool._release_chromium(first)
    assert launched[0].closed, "retired browser closes once its last fetch finishes"

    await pool._release_chromium(second)
    assert not launched[1].closed, "current browser stays warm for reuse"
    await pool.close()
    assert launched[1].closed


@pytest.mark.asyncio
async def test_public_url_resolution_blocks_private_dns(monkeypatch: pytest.MonkeyPatch) -> None:
    import app.netutil as netutil

    monkeypatch.delenv("RSSBAR_ALLOW_PRIVATE_NETWORK", raising=False)
    monkeypatch.delenv("RSSBAR_ALLOW_PRIVATE_FETCH", raising=False)
    netutil._PUBLIC_HOST_CACHE.clear()

    def fake_getaddrinfo(host, port, type=0):
        ip = "10.0.0.5" if host == "rebind.example" else "93.184.216.34"
        return [(None, None, None, None, (ip, port))]

    monkeypatch.setattr(netutil.socket, "getaddrinfo", fake_getaddrinfo)
    assert await netutil.is_public_url_resolved("https://example.com/a")
    assert not await netutil.is_public_url_resolved("https://rebind.example/latest/meta-data")
    assert not await netutil.is_public_url_resolved("http://169.254.169.254/")
    assert not await netutil.is_public_url_resolved("file:///etc/passwd")
    assert await netutil.is_public_url_resolved("data:text/plain,hi")
    netutil._PUBLIC_HOST_CACHE.clear()


# ---------------------------------------------------------------------------------------------------------------
# L2 Lightpanda: interception keeps flowing, private requests are failed, private final URLs are rejected.
# ---------------------------------------------------------------------------------------------------------------


class _FakeCDP:
    """Minimal CDP peer: answers commands, pauses requests when Fetch is enabled, fires the load event."""

    def __init__(self, final_url: str, html: str, extra_requests: list[str]) -> None:
        self.final_url = final_url
        self.html = html
        self.extra_requests = extra_requests
        self.queue: asyncio.Queue[str] = asyncio.Queue()
        self.fetch_enabled = False
        self.decisions: dict[str, str] = {}
        self._paused: dict[str, str] = {}

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    def __aiter__(self):
        return self

    async def __anext__(self) -> str:
        return await self.queue.get()

    def _emit(self, obj: dict) -> None:
        self.queue.put_nowait(json.dumps(obj))

    async def send(self, raw: str) -> None:
        msg = json.loads(raw)
        method, params, cmd_id = msg["method"], msg.get("params") or {}, msg["id"]
        result: dict = {}
        if method == "Fetch.enable":
            self.fetch_enabled = True
        elif method == "Page.navigate":
            for i, req_url in enumerate([params["url"], *self.extra_requests]):
                rid = f"r{i}"
                self._paused[rid] = req_url
                self._emit({"method": "Fetch.requestPaused", "params": {
                    "requestId": rid, "request": {"url": req_url}, "resourceType": "Document" if i == 0 else "XHR"}})
            self._emit({"method": "Page.loadEventFired", "params": {}})
            result = {"frameId": "f"}
        elif method in ("Fetch.continueRequest", "Fetch.failRequest"):
            self.decisions[self._paused[params["requestId"]]] = method
        elif method == "Runtime.evaluate":
            expr = params["expression"]
            value = self.final_url if expr == "location.href" else self.html
            result = {"result": {"value": value}}
        self._emit({"id": cmd_id, "result": result})


@pytest.mark.asyncio
async def test_l2_lightpanda_intercepts_private_requests(monkeypatch: pytest.MonkeyPatch) -> None:
    import sys
    import types

    async def fake_validate(u, **kw):
        return u

    async def fake_public(u: str) -> bool:
        return "10.0.0.5" not in u

    peer = _FakeCDP("https://example.com/news", "<html><body>" + "x" * 300 + "</body></html>", ["http://10.0.0.5/admin"])
    ws_mod = types.ModuleType("websockets")
    ws_mod.connect = lambda *a, **kw: peer  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "websockets", ws_mod)
    monkeypatch.setattr(browser_mod, "validate_public_http_url", fake_validate)
    monkeypatch.setattr(browser_mod, "is_public_url_resolved", fake_public)

    settings = SimpleNamespace(max_browser_concurrency=1, lightpanda_cdp_url="ws://127.0.0.1:9222")
    pool = browser_mod.BrowserPool(settings)  # type: ignore[arg-type]
    page = await pool.fetch_l2_lightpanda("https://example.com/news", timeout=3.0)
    assert page.level_used == "L2" and page.status_code == 200 and "xxx" in page.html
    assert peer.decisions["https://example.com/news"] == "Fetch.continueRequest"
    assert peer.decisions["http://10.0.0.5/admin"] == "Fetch.failRequest"

    # A navigation that ends on a private host must not return its content.
    peer2 = _FakeCDP("http://10.0.0.5/secret", "<html>secret</html>", [])
    ws_mod.connect = lambda *a, **kw: peer2  # type: ignore[attr-defined]
    with pytest.raises(ValueError, match="private"):
        await pool.fetch_l2_lightpanda("https://example.com/redirect", timeout=3.0)


# ---------------------------------------------------------------------------------------------------------------
# Remaining-risk fixes: time zones, stable GUIDs, prompt compaction, sanitization, queryId refresh.
# ---------------------------------------------------------------------------------------------------------------


def test_naive_dates_use_page_timezone_and_avoid_future() -> None:
    from datetime import datetime, timedelta, timezone

    from app.extractors.adaptive import _CST_TZ, _normalize_date, _page_default_tz, _parse_tz_hint

    # Explicit hint: wall-clock time is local to the site.
    assert _normalize_date("2026-01-05 10:00", _CST_TZ) == "2026-01-05T02:00:00+00:00"
    # Date-only strings keep their calendar day.
    assert _normalize_date("2026-01-05", _CST_TZ) == "2026-01-05T00:00:00+00:00"
    # Explicit offsets always win over the hint.
    assert _normalize_date("2026-01-05T10:00:00+02:00", _CST_TZ) == "2026-01-05T08:00:00+00:00"
    # No hint: a naive time that would be in the future as UTC is read as UTC+8.
    now = datetime.now(timezone.utc)
    local = now.astimezone(_CST_TZ).strftime("%Y-%m-%d %H:%M")
    parsed = datetime.fromisoformat(_normalize_date(local))
    assert abs(parsed - now) < timedelta(minutes=2)

    assert _parse_tz_hint("+05:30") == timezone(timedelta(hours=5, minutes=30))
    assert _parse_tz_hint("UTC-5") == timezone(timedelta(hours=-5))
    assert _parse_tz_hint("nonsense") is None

    zh = FetchedPage(url="u", final_url="u", status_code=200, html='<html lang="zh-CN"><body></body></html>')
    en = FetchedPage(url="u", final_url="u", status_code=200, html='<html lang="en"><body></body></html>')
    feed = FetchedPage(url="u", final_url="u", status_code=200, html="<rss><channel><language>zh-cn</language></channel></rss>")
    assert _page_default_tz(zh, {}) == _CST_TZ
    assert _page_default_tz(feed, {}) == _CST_TZ
    assert _page_default_tz(en, {}) is None
    assert _page_default_tz(en, {"extract": {"timezone": "+09:00"}}) == timezone(timedelta(hours=9))


def test_gnews_fallback_guid_matches_hydrated_form() -> None:
    from app.social.x_search import _build_gnews_fallback_item

    cand = {"link": "https://news.google.com/rss/articles/CBMiabc?oc=5", "title": "Hello world"}
    a = _build_gnews_fallback_item(cand, "https://mobile.twitter.com/Golang/status/1234567890123456789?s=20", "go")
    b = _build_gnews_fallback_item(cand, "https://x.com/Golang/status/1234567890123456789/photo/1", "go")
    assert a.guid == b.guid == "https://x.com/Golang/status/1234567890123456789"
    assert a.author == "@Golang"
    undecoded = _build_gnews_fallback_item(cand, "", "go")
    assert undecoded.guid == cand["link"]


def test_heal_prompt_recipe_is_compact_and_redacted() -> None:
    from app.ai.synthesizer import _compact_recipe_for_prompt

    raw = (
        "name: demo\n"
        "fetch:\n  egress: proxy:http://user:pw@10.0.0.1:8080\n  headers:\n    Authorization: Bearer s3cret\n    Accept: text/html\n"
        "extract:\n  strategy: adaptive_dom\n  item_selector: div.post\n  fingerprints:\n    __item__: {text: '" + "x" * 6000 + "'}\n"
        "health:\n  auto_heal: true\n"
    )
    out = _compact_recipe_for_prompt(raw)
    assert "s3cret" not in out and "user:pw" not in out and "fingerprints" not in out and "health" not in out
    assert "item_selector: div.post" in out and "Accept: text/html" in out
    assert len(out) < 400
    assert _compact_recipe_for_prompt("::: not yaml [") == ""


def test_zhihu_and_wechat_bodies_are_sanitized() -> None:
    from app.social.wechat import parse_wechat_article_html
    from app.social.zhihu import parse_zhihu_v4_items

    rows = [{
        "type": "article", "id": "42", "title": "Title", "url": "https://zhuanlan.zhihu.com/p/42",
        "content": '<p onclick="steal()">body<script>alert(1)</script></p><iframe src="https://evil.example"></iframe>',
    }]
    item = parse_zhihu_v4_items(rows)[0]
    assert "onclick" not in item.content_html and "<script" not in item.content_html and "<iframe" not in item.content_html
    assert "body" in item.content_html

    html = (
        '<html><head><meta property="og:title" content="T"/></head><body>'
        '<div id="js_content" style="visibility:hidden"><p style="color:red" onmouseover="x()">正文</p>'
        '<iframe src="https://v.qq.com/x"></iframe><img data-src="https://mmbiz.qpic.cn/a.jpg"/></div></body></html>'
    )
    wx = parse_wechat_article_html(html, "https://mp.weixin.qq.com/s/abc")
    assert "正文" in wx.content_html
    assert "onmouseover" not in wx.content_html and "style=" not in wx.content_html and "<iframe" not in wx.content_html
    assert "https://mmbiz.qpic.cn/a.jpg" in wx.content_html


@pytest.mark.asyncio
async def test_gql_query_ids_stale_while_revalidate(monkeypatch: pytest.MonkeyPatch) -> None:
    import time

    from app.social import x_twitter as X

    X.clear_x_caches()
    started = asyncio.Event()
    release = asyncio.Event()

    async def slow_manifest(proxy_url: str = "") -> dict[str, str]:
        started.set()
        await release.wait()
        return {"UserTweets": "FreshUserTweets00001"}

    async def no_bundles(proxy_url: str = "", cookies: str = "") -> dict[str, str]:
        return {}

    monkeypatch.setattr(X, "_fetch_gql_manifest", slow_manifest)
    monkeypatch.setattr(X, "_discover_gql_query_ids_from_bundles", no_bundles)

    # Previously discovered ids that have expired.
    X._GQL_ID_CACHE.update({"UserTweets": "StaleUserTweets00001"})
    X._GQL_ID_REFRESHED_AT = time.monotonic() - X._GQL_ID_TTL_SEC - 1

    t0 = time.monotonic()
    ids = await X._get_gql_query_ids("")
    assert time.monotonic() - t0 < 0.5, "stale cache must be served without waiting for the scan"
    assert ids["UserTweets"] == "StaleUserTweets00001"
    await asyncio.wait_for(started.wait(), 1.0)

    # Concurrent callers share the single in-flight refresh.
    ids2 = await X._get_gql_query_ids("")
    assert ids2["UserTweets"] == "StaleUserTweets00001"
    release.set()
    task = X._GQL_REFRESH_TASKS[id(asyncio.get_running_loop())]
    await asyncio.wait_for(task, 1.0)
    assert (await X._get_gql_query_ids(""))["UserTweets"] == "FreshUserTweets00001"
    X.clear_x_caches()


# --- X profile footer regression: generic self-heal must never turn site chrome into "posts" ---------------------

_X_LOGGED_OUT_PROFILE_HTML = """<!DOCTYPE html><html dir="ltr" lang="en"><head><title>数字生命卡兹克 (@Khazix0918) / X</title></head>
<body><noscript><div class="errorContainer"><h1>JavaScript is not available.</h1>
<p>We've detected that JavaScript is disabled in this browser.</p>
<p class="errorFooter"><a href="https://x.com/tos">Terms of Service</a><a href="https://x.com/privacy">Privacy Policy</a>
<a href="https://support.x.com/articles/20170514">Cookie Policy</a><a href="https://legal.x.com/imprint.html">Imprint</a>
<a href="https://business.x.com/help/troubleshooting/how-twitter-ads-work.html">Ads Info</a>© 2026 X Corp.</p>
</div></noscript><script>window.__INITIAL_STATE__={"isSsrDisabled":true};</script></body></html>"""


def test_validate_items_rejects_footer_and_legal_links() -> None:
    from app.ai.synthesizer import _is_site_chrome_title, _validate_items

    footer = [
        WorkerItem(guid=u, title=t, link=u, canonical_url=u)
        for t, u in [
            ("Terms of Service", "https://x.com/tos"),
            ("Privacy Policy", "https://x.com/privacy"),
            ("Cookie Policy", "https://support.x.com/articles/20170514"),
            ("Imprint", "https://legal.x.com/imprint.html"),
            ("Ads Info", "https://business.x.com/ads"),
        ]
    ]
    ok, reason = _validate_items(footer)
    assert not ok and "footer/legal/navigation" in reason

    posts = [
        WorkerItem(guid=f"https://example.com/p/{i}", title=t, link=f"https://example.com/p/{i}", canonical_url=f"https://example.com/p/{i}")
        for i, t in enumerate(["Privacy Policy Update 2026", "About the new iPhone", "Terms of the deal revealed", "Contact us"])
    ]
    assert _validate_items(posts)[0], "one chrome-like title among real posts must not reject the recipe"
    for t in ("隐私政策", "关于我们", "京ICP备12345678号", "© 2026 X Corp.", "Log in"):
        assert _is_site_chrome_title(t), t
    for t in ("数字生命卡兹克: 这下真出息了", "Help wanted: hiring engineers", "登录 X 的新方法"):
        assert not _is_site_chrome_title(t), t


def test_heuristic_synthesis_rejects_logged_out_x_profile_footer() -> None:
    from app.ai.synthesizer import RecipeSynthesizer
    from app.config import Settings

    page = FetchedPage(
        url="https://x.com/Khazix0918",
        final_url="https://x.com/Khazix0918",
        status_code=200,
        html=_X_LOGGED_OUT_PROFILE_HTML,
        level_used="L1",
    )
    res = asyncio.run(RecipeSynthesizer(Settings(llm_base_url="", llm_api_key="", llm_model="")).discover_and_verify(page))
    assert res["ok"] is False and res["items"] == []


def test_heal_endpoint_refuses_social_adapter_sources(monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi.testclient import TestClient

    from app import main as main_mod
    from app.config import Settings

    async def _must_not_fetch(*_a, **_k):
        raise AssertionError("heal must not fetch a social adapter source")

    monkeypatch.setattr(main_mod, "fetch_with_escalation", _must_not_fetch)
    app = main_mod.create_app(Settings(llm_base_url="", llm_api_key="", llm_model="", profile="lite"))
    social_recipe = "id: x\nversion: 1\nmatch:\n  url: https://x.com/Khazix0918\nextract:\n  strategy: social_adapter\n  source: x:profile:Khazix0918\n"
    generic_recipe = "id: g\nversion: 1\nmatch:\n  url: https://x.com/Khazix0918\nextract:\n  strategy: adaptive_dom\n  item_selector: a\n"
    with TestClient(app) as client:
        for body in (
            {"url": "https://x.com/Khazix0918", "old_recipe_yaml": social_recipe},
            {"url": "https://x.com/Khazix0918", "old_recipe_yaml": generic_recipe},
            {"url": "https://example.com/feed", "old_recipe_yaml": social_recipe.replace("x.com/Khazix0918", "example.com/feed")},
        ):
            r = client.post("/v1/heal", json=body)
            assert r.status_code == 200
            assert r.json()["healed"] is False and "heal skipped" in r.json()["error"]
