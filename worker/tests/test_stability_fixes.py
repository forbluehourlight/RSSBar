"""Regression tests for the stability review: budgets, credential scoping, decoding, escalation and auth signals."""
from __future__ import annotations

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
