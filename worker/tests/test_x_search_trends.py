from __future__ import annotations

import os
import tempfile
import pytest

from app.config import Settings
from app.fetchers.browser import BrowserPool
from app.fetchers.http_tls import FetchedPage
from app.social import x_search as XS
from app.social import x_twitter as X
from app.social.base import parse_social_url


@pytest.fixture(autouse=True)
def _reset_state(monkeypatch: pytest.MonkeyPatch):
    X.clear_x_caches()
    monkeypatch.delenv("X_GNEWS_CACHE_PATH", raising=False)
    monkeypatch.delenv("X_BEARER_TOKEN", raising=False)
    monkeypatch.delenv("TWITTERAPI_IO_KEY", raising=False)
    monkeypatch.delenv("X_BRIDGE_BASE_URL", raising=False)
    yield
    X.clear_x_caches()


def _page(url: str, status: int = 200, *, html: str = "", json_data=None) -> FetchedPage:
    return FetchedPage(url=url, final_url=url, status_code=status, html=html, json_data=json_data)


def _settings() -> Settings:
    return Settings(profile="lite", browser_enabled=False)


# ---------------------------------------------------------------------------
# 1. URL parsing for search options & trends
# ---------------------------------------------------------------------------


def test_parse_x_search_options_and_trends() -> None:
    t1 = parse_social_url("https://x.com/search?q=OpenAI&product=top&window=7d&lang=zh&no_cookie=1&media_only=1")
    assert t1 and t1.platform == "x" and t1.target_type == "search" and t1.target_id == "OpenAI"
    assert t1.extra["product"] == "top" and t1.extra["window"] == "7d" and t1.extra["lang"] == "zh"
    assert t1.extra["no_cookie"] == "1" and t1.extra["media_only"] == "1"

    t2 = parse_social_url("https://x.com/search?q=Rust&f=live")
    assert t2 and t2.extra["product"] == "latest"

    t3 = parse_social_url("https://x.com/hashtag/AI?f=top")
    assert t3 and t3.target_type == "search" and t3.target_id == "#AI" and t3.extra["product"] == "top"

    t4 = parse_social_url("https://x.com/i/trends?region=united-states")
    assert t4 and t4.target_type == "trends" and t4.extra["region"] == "united-states"

    t5 = parse_social_url("x://trends/jp")
    assert t5 and t5.target_type == "trends" and t5.extra["region"] == "japan"

    t6 = parse_social_url("https://x.com/explore")
    assert t6 and t6.target_type == "trends" and t6.target_id == "worldwide"


# ---------------------------------------------------------------------------
# 2. Google News RSS parsing & query building
# ---------------------------------------------------------------------------


def test_build_gnews_query_and_parse_xml() -> None:
    q_zh, hl, gl, ceid = XS._build_gnews_query("人工智能", "7d", "auto")
    assert q_zh == "site:x.com 人工智能 when:7d" and hl == "zh-CN" and ceid == "CN:zh-Hans"

    q_custom, hl2, _, _ = XS._build_gnews_query("site:x.com/OpenAI model when:3d", "1d", "auto")
    assert q_custom == "site:x.com/OpenAI model when:3d" and hl2 == "en-US"

    xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item>
        <title>Breaking AI News - X</title>
        <link>https://news.google.com/rss/articles/ART1</link>
        <pubDate>Sun, 20 Dec 2026 10:00:00 GMT</pubDate>
        <source url="https://x.com">X</source>
      </item>
      <item>
        <title>Ignore Other Site</title>
        <link>https://news.google.com/rss/articles/ART2</link>
        <pubDate>Sun, 20 Dec 2026 10:00:00 GMT</pubDate>
        <source url="https://example.com">Example</source>
      </item>
      <item>
        <title>Twitter Domain Post</title>
        <link>https://news.google.com/rss/articles/ART3</link>
        <pubDate>Sun, 20 Dec 2026 10:05:00 GMT</pubDate>
        <source url="https://twitter.com">Twitter</source>
      </item>
    </channel></rss>"""
    rows = XS.parse_gnews_x_rss(xml)
    assert [r["article_id"] for r in rows] == ["ART1", "ART3"]
    assert rows[0]["title"] == "Breaking AI News"


# ---------------------------------------------------------------------------
# 3. Incremental decode cache persistence & SSRF rejection
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_decode_cache_persistence_and_ssrf_reject(monkeypatch: pytest.MonkeyPatch) -> None:
    class FakeResp:
        def __init__(self, text: str, status: int = 200, url: str = "https://news.google.com/rss/articles/X1"):
            self.text = text
            self.status_code = status
            self.url = url

    calls = {"get": 0, "post": 0}

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url: str, **kwargs):
            calls["get"] += 1
            return FakeResp('<div data-n-a-id="AID1" data-n-a-ts="1797765932" data-n-a-sg="SIG1"></div>', url=url)

        async def post(self, url: str, **kwargs):
            calls["post"] += 1
            if "EVIL" in str(kwargs.get("data", "")):
                return FakeResp('[["wrb.fr","Fbv4je","[\\"garturlres\\",\\"http://127.0.0.1:8080/admin\\",1]"]]')
            return FakeResp('[["wrb.fr","Fbv4je","[\\"garturlres\\",\\"https://x.com/OpenAI/status/2134609661567627443\\",1]"]]')

    with tempfile.TemporaryDirectory() as tmp:
        cache_file = os.path.join(tmp, "gnews_cache.json")
        monkeypatch.setenv("X_GNEWS_CACHE_PATH", cache_file)
        async with FakeClient() as c:
            u1 = await XS._decode_gnews_article_url(c, "ART_OK", "https://news.google.com/rss/articles/ART_OK")
            assert u1 == "https://x.com/OpenAI/status/2134609661567627443"
            assert calls == {"get": 1, "post": 1}
            # Second call hits memory cache
            u2 = await XS._decode_gnews_article_url(c, "ART_OK", "https://news.google.com/rss/articles/ART_OK")
            assert u2 == u1 and calls == {"get": 1, "post": 1}
        XS._save_decode_cache_if_configured()
        assert os.path.exists(cache_file)
        # Clear memory & reload from disk
        XS.clear_x_search_caches()
        assert XS._get_decoded_cached("ART_OK") == u1

        # Verify non-X / internal URLs are rejected
        class EvilClient(FakeClient):
            async def get(self, url: str, **kwargs):
                return FakeResp('<div data-n-a-id="EVIL" data-n-a-ts="1" data-n-a-sg="S"></div>', url=url)

        async with EvilClient() as ec:
            bad = await XS._decode_gnews_article_url(ec, "ART_EVIL", "https://news.google.com/rss/articles/ART_EVIL")
            assert bad == ""


# ---------------------------------------------------------------------------
# 4. End-to-end Top vs Latest ranking, fallback & `no_cookie=1` account protection
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_no_cookie_search_top_ranking_skips_byoc(monkeypatch: pytest.MonkeyPatch) -> None:
    gql_touched = False
    rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item><title>Fresh low likes - X</title><link>https://news.google.com/rss/articles/A1</link><pubDate>Sun, 20 Dec 2026 11:00:00 GMT</pubDate><source url="https://x.com">X</source></item>
      <item><title>Viral high likes - X</title><link>https://news.google.com/rss/articles/A2</link><pubDate>Sun, 20 Dec 2026 09:00:00 GMT</pubDate><source url="https://x.com">X</source></item>
    </channel></rss>"""

    # Pre-seed decode cache so test stays fast & deterministic
    XS._set_decoded_cached("A1", "https://x.com/alice/status/2134609999999999999")
    XS._set_decoded_cached("A2", "https://x.com/bob/status/2134601111111111111")

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        nonlocal gql_touched
        if "/i/api/graphql/" in url:
            gql_touched = True
            return _page(url, 403)
        if "news.google.com/rss/search" in url:
            return _page(url, html=rss_xml)
        if "api.fxtwitter.com/alice/status/2134609999999999999" in url:
            return _page(url, json_data={"tweet": {"id": "2134609999999999999", "text": "fresh tweet", "likes": 10, "reposts": 1, "replies": 0, "author": {"screen_name": "alice", "name": "Alice"}, "created_at": "Sun Dec 20 11:00:00 +0000 2026"}})
        if "api.fxtwitter.com/bob/status/2134601111111111111" in url:
            return _page(url, json_data={"tweet": {"id": "2134601111111111111", "text": "viral tweet", "likes": 5000, "reposts": 800, "replies": 120, "author": {"screen_name": "bob", "name": "Bob"}, "created_at": "Sun Dec 20 09:00:00 +0000 2026"}})
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    monkeypatch.setattr(XS, "fetch_l1_tls", fake_fetch)

    tgt_top = parse_social_url("https://x.com/search?q=AI&product=top&window=1d&no_cookie=1")
    res_top = await X.fetch_x(tgt_top, _settings(), BrowserPool(_settings()), cookies="auth_token=secret; ct0=csrf")  # type: ignore[arg-type]
    assert gql_touched is False  # Personal BYOC Cookie NEVER touched!
    assert len(res_top.items) == 2
    assert "viral tweet" in res_top.items[0].content_text  # Ranked #1 by engagement
    assert "5.0K" in res_top.items[0].content_html and "↻ 800" in res_top.items[0].content_html
    assert any("活跃作者" in n for n in res_top.notes)

    tgt_latest = parse_social_url("https://x.com/search?q=AI&product=latest&window=1d&no_cookie=1")
    res_latest = await X.fetch_x(tgt_latest, _settings(), BrowserPool(_settings()), cookies="auth_token=secret; ct0=csrf")  # type: ignore[arg-type]
    assert "fresh tweet" in res_latest.items[0].content_text  # Ranked #1 by Snowflake ID

    diag = X.get_x_channel_diagnostics(_settings())
    assert diag["gnews_search_ready"] is True and diag["trends_ready"] is True and diag["gnews_decode_cache"] == 2


@pytest.mark.asyncio
async def test_gnews_search_degrades_gracefully_when_hydration_429(monkeypatch: pytest.MonkeyPatch) -> None:
    rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item><title>Fallback Headline - X</title><link>https://news.google.com/rss/articles/F1</link><pubDate>Sun, 20 Dec 2026 10:00:00 GMT</pubDate><source url="https://x.com">X</source></item>
    </channel></rss>"""
    XS._set_decoded_cached("F1", "https://x.com/demo/status/2134605555555555555")

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if "news.google.com/rss/search" in url:
            return _page(url, html=rss_xml)
        return _page(url, 429)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    monkeypatch.setattr(XS, "fetch_l1_tls", fake_fetch)

    res = await X.fetch_x(parse_social_url("https://x.com/search?q=Test&no_cookie=1"), _settings(), BrowserPool(_settings()))  # type: ignore[arg-type]
    assert len(res.items) == 1
    assert res.items[0].canonical_url == "https://x.com/demo/status/2134605555555555555"
    assert "Fallback Headline" in res.items[0].title
    assert any("降级摘要 1 条" in n for n in res.notes)


# ---------------------------------------------------------------------------
# 5. X Trending Topics (global FxTwitter, regional trends24, getdaytrends, whitelist)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_x_trends_channels_and_region_whitelist(monkeypatch: pytest.MonkeyPatch) -> None:
    assert XS.normalize_trend_region("../../etc/passwd") == ("", "全球")

    async def fake_global(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if "api.fxtwitter.com/2/trends" in url:
            return _page(url, json_data={"code": 200, "trends": [{"name": "AI Summit", "context": "Tech · Trending"}]})
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_global)
    monkeypatch.setattr(XS, "fetch_l1_tls", fake_global)
    res_g = await X.fetch_x(parse_social_url("https://x.com/i/trends"), _settings(), BrowserPool(_settings()))  # type: ignore[arg-type]
    assert len(res_g.items) == 1 and "AI Summit" in res_g.items[0].title
    assert "x.com/search?q=AI%20Summit" in res_g.items[0].canonical_url

    X.clear_x_caches()

    async def fake_us(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if "trends24.in/united-states/" in url:
            return _page(url, html='<ol class="trend-card__list"><li><a>#OpenSource</a><span class="tweet-count">42K</span></li></ol>')
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_us)
    monkeypatch.setattr(XS, "fetch_l1_tls", fake_us)
    res_us = await X.fetch_x(parse_social_url("https://x.com/i/trends?region=us"), _settings(), BrowserPool(_settings()))  # type: ignore[arg-type]
    assert len(res_us.items) == 1 and "#OpenSource" in res_us.items[0].title and "42K" in res_us.items[0].title
    assert "美国" in res_us.title

    X.clear_x_caches()

    async def fake_gdt(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if "getdaytrends.com/japan/" in url:
            return _page(url, html='<table class="trends"><tr><td class="main"><a>#東京</a><span class="small">18K</span></td></tr></table>')
        return _page(url, 502)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_gdt)
    monkeypatch.setattr(XS, "fetch_l1_tls", fake_gdt)
    res_jp = await X.fetch_x(parse_social_url("x://trends/jp"), _settings(), BrowserPool(_settings()))  # type: ignore[arg-type]
    assert len(res_jp.items) == 1 and "#東京" in res_jp.items[0].title


# ---------------------------------------------------------------------------
# 6. Strengthening checks: batch Fbv4je, recency sorting, OR/ja/ko, adaptive TTL,
#    no_cookie L3 guard, canonical region parsing, empty-200 trends cooldown, SSR guard
# ---------------------------------------------------------------------------


def test_canonical_trend_region_and_query_enhancements() -> None:
    # Region aliases & path-traversal inputs normalize cleanly at URL parse time
    t_us = parse_social_url("x://trends/us")
    assert t_us and t_us.target_id == "united-states" and t_us.url == "https://x.com/i/trends?region=united-states"
    t_evil = parse_social_url("https://x.com/i/trends?region=../../etc/passwd")
    assert t_evil and t_evil.target_id == "worldwide" and t_evil.url == "https://x.com/i/trends"

    # Standalone OR is parenthesized so site:x.com scopes both branches
    q_or, hl_or, _, _ = XS._build_gnews_query("OpenAI OR Anthropic", "1d", "auto")
    assert q_or == "site:x.com (OpenAI OR Anthropic) when:1d" and hl_or == "en-US"

    # Japanese & Korean auto-detection + explicit lang override
    _, hl_ja, gl_ja, ceid_ja = XS._build_gnews_query("生成AIニュース", "7d", "auto")
    assert (hl_ja, gl_ja, ceid_ja) == ("ja", "JP", "JP:ja")
    _, hl_ja2, _, _ = XS._build_gnews_query("生成AI", "7d", "ja")
    assert hl_ja2 == "ja"
    _, hl_ko, gl_ko, ceid_ko = XS._build_gnews_query("인공지능", "7d", "auto")
    assert (hl_ko, gl_ko, ceid_ko) == ("ko", "KR", "KR:ko")

    t_ja = parse_social_url("https://x.com/search?q=AI&lang=ja&window=30d")
    assert t_ja and t_ja.extra["lang"] == "ja" and t_ja.extra["window"] == "30d"


def test_select_candidates_recency_and_negative_cache_skip() -> None:
    XS._set_decoded_cached("DEAD_NON_X", "")
    XS._set_decoded_cached("PROFILE_ONLY", "https://x.com/openai")
    cands = [
        {"article_id": "DEAD_NON_X", "link": "https://news.google.com/rss/articles/DEAD_NON_X", "title": "Dead", "published_at": "2026-12-20T12:00:00+00:00"},
        {"article_id": "PROFILE_ONLY", "link": "https://news.google.com/rss/articles/PROFILE_ONLY", "title": "Profile", "published_at": "2026-12-20T12:00:00+00:00"},
        {"article_id": "OLD_REL", "link": "https://news.google.com/rss/articles/OLD_REL", "title": "Old", "published_at": "2026-12-20T01:00:00+00:00"},
        {"article_id": "NEW_HIT", "link": "https://news.google.com/rss/articles/NEW_HIT", "title": "New", "published_at": "2026-12-20T13:00:00+00:00"},
    ]
    picked_latest = XS._select_search_candidates(cands, "latest", 2)
    assert [c["article_id"] for c in picked_latest] == ["NEW_HIT", "OLD_REL"]

    picked_top = XS._select_search_candidates(cands, "top", 2)
    assert [c["article_id"] for c in picked_top] == ["OLD_REL", "NEW_HIT"]


@pytest.mark.asyncio
async def test_batch_decode_single_post_order_independent_and_429_abort(monkeypatch: pytest.MonkeyPatch) -> None:
    posts = {"count": 0}
    gets = {"count": 0}

    class FakeResp:
        def __init__(self, text: str, status: int = 200, url: str = ""):
            self.text = text
            self.status_code = status
            self.url = url

    class BatchClient:
        async def get(self, url: str, **kwargs):
            gets["count"] += 1
            if "A1" in url:
                # Reversed attribute order — handled without BS4!
                return FakeResp('<div data-n-a-sg="SG1" data-n-a-ts="100" data-n-a-id="AID1"></div>', url=url)
            if "A2" in url:
                return FakeResp('<div data-n-a-id="AID2" data-n-a-sg="SG2" data-n-a-ts="200"></div>', url=url)
            return FakeResp('<div data-n-a-id="AID3" data-n-a-ts="300" data-n-a-sg="SG3"></div>', url=url)

        async def post(self, url: str, **kwargs):
            posts["count"] += 1
            # Includes one malformed line, one SSRF non-X URL, and two valid X URLs keyed by row[6]
            return FakeResp(
                "\n".join([
                    ')]}\'',
                    '[["wrb.fr","Fbv4je","broken-json",null,null,null,"99"]]',
                    '[["wrb.fr","Fbv4je","[\\"garturlres\\",\\"https://x.com/u1/status/111\\",1]",null,null,null,"0"]]',
                    '[["wrb.fr","Fbv4je","[\\"garturlres\\",\\"http://127.0.0.1/secret\\",1]",null,null,null,"1"]]',
                    '[["wrb.fr","Fbv4je","[\\"garturlres\\",\\"https://x.com/u3/status/333\\",1]",null,null,null,"2"]]',
                ]),
                url=url,
            )

    selected = [
        {"article_id": "A1", "link": "https://news.google.com/rss/articles/A1"},
        {"article_id": "A2", "link": "https://news.google.com/rss/articles/A2"},
        {"article_id": "A3", "link": "https://news.google.com/rss/articles/A3"},
    ]
    urls, hit_429 = await XS._batch_decode_gnews_urls(BatchClient(), selected)  # type: ignore[arg-type]
    assert hit_429 is False
    assert posts["count"] == 1  # All 3 tokens decoded in ONE single batchexecute POST!
    assert urls == ["https://x.com/u1/status/111", "", "https://x.com/u3/status/333"]
    assert XS._get_decoded_cached("A2") == ""  # Non-X SSRF target negative-cached

    # Dirty flag avoids needless rewrites when cache unchanged
    with tempfile.TemporaryDirectory() as tmp:
        cf = os.path.join(tmp, "cache.json")
        monkeypatch.setenv("X_GNEWS_CACHE_PATH", cf)
        XS._save_decode_cache_if_configured()
        assert os.path.exists(cf)
        mtime1 = os.path.getmtime(cf)
        XS._save_decode_cache_if_configured()
        assert os.path.getmtime(cf) == mtime1

    # 429 during HTML fetch triggers early abort and skips batch POST
    posts["count"] = 0
    XS.clear_x_search_caches()

    class RateLimitedClient(BatchClient):
        async def get(self, url: str, **kwargs):
            return FakeResp("rate limited", status=429, url=url)

    urls_rl, hit_rl = await XS._batch_decode_gnews_urls(RateLimitedClient(), selected)  # type: ignore[arg-type]
    assert hit_rl is True and posts["count"] == 0 and urls_rl == ["", "", ""]


def test_metrics_ttl_age_adaptive() -> None:
    from datetime import datetime, timedelta, timezone

    now = datetime.now(timezone.utc)
    assert XS._metrics_ttl_for_published((now - timedelta(minutes=30)).isoformat()) == XS._METRICS_CACHE_TTL_FRESH_SEC
    assert XS._metrics_ttl_for_published((now - timedelta(hours=6)).isoformat()) == XS._METRICS_CACHE_TTL_MID_SEC
    assert XS._metrics_ttl_for_published((now - timedelta(days=3)).isoformat()) == XS._METRICS_CACHE_TTL_OLD_SEC


@pytest.mark.asyncio
async def test_no_cookie_skips_l3_browser_and_fx_429_short_circuits(monkeypatch: pytest.MonkeyPatch) -> None:
    l3_called = False

    async def fake_l3(*args, **kwargs):
        nonlocal l3_called
        l3_called = True
        return X.SocialFetchResult(platform="x", error="should not run")

    async def fake_empty_rss(url: str, **kwargs):
        return _page(url, html='<?xml version="1.0"?><rss><channel></channel></rss>')

    monkeypatch.setattr(X, "_try_l3_graphql_intercept", fake_l3)
    monkeypatch.setattr(XS, "fetch_l1_tls", fake_empty_rss)

    s = Settings(profile="stealth", browser_enabled=True)
    tgt = parse_social_url("https://x.com/search?q=NoCookieTest&no_cookie=1")
    res = await X.fetch_x(tgt, s, BrowserPool(s), cookies="auth_token=secret; ct0=csrf")  # type: ignore[arg-type]
    assert l3_called is False and not res.items

    # Verify fx_status 429 skips fx_status_v2 and immediately falls back to vx_status
    called_urls: list[str] = []

    async def fake_fetch_json(url: str, proxy_url: str, breaker: str):
        called_urls.append(breaker)
        if breaker == "fx_status":
            return 429, None, "HTTP 429"
        if breaker == "vx_status":
            return 200, {"tweetID": "999", "text": "vx ok", "user_screen_name": "u", "user_name": "U", "likes": 42}, ""
        return 500, None, "unexpected"

    hyd = await XS._hydrate_one_with_metrics(
        "u",
        "999",
        "",
        fetch_json_fn=fake_fetch_json,
        is_cooldown_fn=lambda _k: False,
        ck_fn=lambda b, egress="": b,
        parse_fx_fn=X.parse_fxtwitter_tweet,
        parse_vx_fn=X.parse_vxtwitter_tweet,
    )
    assert hyd is not None and called_urls == ["fx_status", "vx_status"]

    # Verify _try_x_ssr_relay returns SocialFetchResult (never stray str) even if called with trends
    bad_tgt = parse_social_url("https://x.com/i/trends")
    assert bad_tgt is not None

    async def fake_ssr_fetch(url: str, **kwargs):
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_ssr_fetch)
    ssr_res = await X._try_x_ssr_relay(bad_tgt)
    assert isinstance(ssr_res, X.SocialFetchResult)

    # Verify empty-200 trends pages trigger cooldown
    tripped: list[str] = []

    async def fake_empty_html(url: str, **kwargs):
        return _page(url, html="<html><body>empty</body></html>")

    async def fake_empty_trends_json(*args, **kwargs):
        return 200, {"trends": []}, ""

    monkeypatch.setattr(XS, "fetch_l1_tls", fake_empty_html)
    await XS.fetch_x_trends(
        "us",
        fetch_json_fn=fake_empty_trends_json,
        is_cooldown_fn=lambda _k: False,
        trip_cooldown_fn=lambda k, _s, escalate=True: tripped.append(k) or 0.0,
        note_success_fn=lambda _k: None,
        ck_fn=lambda b, egress="": b,
    )
    assert "x_trends24" in tripped and "x_getdaytrends" in tripped and "fx_trends" in tripped


@pytest.mark.asyncio
async def test_decode_cooldown_does_not_block_rss_search(monkeypatch: pytest.MonkeyPatch) -> None:
    rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item><title>Still Works During Decode Cooldown - X</title><link>https://news.google.com/rss/articles/DC1</link><pubDate>Sun, 20 Dec 2026 12:00:00 GMT</pubDate><source url="https://x.com">X</source></item>
    </channel></rss>"""

    async def fake_rss(url: str, **kwargs):
        return _page(url, html=rss_xml)

    monkeypatch.setattr(XS, "fetch_l1_tls", fake_rss)
    # Mark ONLY `x_gnews_decode` in cooldown — RSS search MUST still return fallback items!
    res = await XS.fetch_x_gnews_search(
        "AI",
        fetch_json_fn=lambda *a, **kw: None,
        is_cooldown_fn=lambda k: k == "x_gnews_decode",
        trip_cooldown_fn=lambda *a, **kw: 0.0,
        note_success_fn=lambda _k: None,
        ck_fn=lambda b, egress="": b,
        parse_fx_fn=X.parse_fxtwitter_tweet,
        parse_vx_fn=X.parse_vxtwitter_tweet,
    )
    assert len(res.items) == 1 and "Still Works During Decode Cooldown" in res.items[0].title
    assert any("解码限流已降级" in n for n in res.notes)
