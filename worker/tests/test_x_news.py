from __future__ import annotations

import time
import pytest

from app.config import Settings
from app.fetchers.browser import BrowserPool
from app.fetchers.http_tls import FetchedPage
from app.social import x_news as XN
from app.social import x_search as XS
from app.social import x_twitter as X
from app.social.base import parse_social_url


@pytest.fixture(autouse=True)
def _reset_caches():
    X.clear_x_caches()
    yield
    X.clear_x_caches()


def _page(url: str, status: int = 200, *, html: str = "", json_data=None) -> FetchedPage:
    return FetchedPage(url=url, final_url=url, status_code=status, html=html, json_data=json_data)


def _settings(*, browser: bool = False) -> Settings:
    return Settings(profile="stealth" if browser else "lite", browser_enabled=browser)


def _snowflake_for_ts_ms(ts_ms: int, seq: int = 1) -> str:
    return str(((ts_ms - XS._TWITTER_EPOCH_MS) << 22) | seq)


def test_parse_x_news_urls() -> None:
    t1 = parse_social_url("x://news")
    assert t1 and t1.platform == "x" and t1.target_type == "news" and t1.url == "https://x.com/i/news"

    t2 = parse_social_url("x://news/AI")
    assert t2 and t2.target_type == "news" and t2.target_id == "AI" and t2.extra["q"] == "AI"

    t3 = parse_social_url("https://x.com/explore/tabs/news?q=SpaceX&window=7d&lang=en&no_cookie=1")
    assert t3 and t3.target_type == "news" and t3.extra["q"] == "SpaceX"
    assert t3.extra["window"] == "7d" and t3.extra["lang"] == "en" and t3.extra["no_cookie"] == "1"

    t4 = parse_social_url("https://x.com/i/trending/2134374271065690396?no_cookie=1")
    assert t4 and t4.target_type == "news" and t4.extra["story_id"] == "2134374271065690396"

    # Existing /explore stays mapped to trends for backwards compatibility.
    t5 = parse_social_url("https://x.com/explore")
    assert t5 and t5.target_type == "trends"


def test_parse_trending_story_meta_and_api_v2_news() -> None:
    html = """<html><head>
      <meta property="og:title" content="SpaceX Scrubs Starship Flight 16"/>
      <meta property="og:description" content="Launch scrubbed due to ground propellant leak."/>
      <meta property="og:image" content="https://pbs.twimg.com/media/ABC123?format=jpg&amp;name=medium"/>
      <meta property="article:published_time" content="2026-12-21T02:13:07.000Z"/>
      <meta name="twitter:label2" content="Posts about this"/>
      <meta name="twitter:data2" content="33210"/>
    </head></html>"""
    meta = XN.parse_trending_story_meta(html)
    assert meta["title"] == "SpaceX Scrubs Starship Flight 16"
    assert "propellant leak" in meta["summary"]
    assert meta["image_url"] == "https://pbs.twimg.com/media/ABC123?format=jpg&name=medium"
    assert meta["post_count"] == "33210"
    assert "2026-12-21" in meta["published_at"]

    api_payload = {
        "data": [
            {
                "id": "2134374271065690396",
                "name": "Anthropic Blocks Claude Research",
                "category": "Technology",
                "summary": "Debate sparked among AI developers.",
                "keywords": ["AI", "Claude"],
                "updated_at": "2026-12-21T01:00:00Z",
                "contexts": {"post_count": 215000},
            },
            {
                "id": "2134374271065690397",
                "name": "World Cup Qualifier",
                "category": "Sports",
                "summary": "Match recap.",
                "updated_at": "2026-12-21T02:00:00Z",
            },
        ]
    }
    all_items = XN.parse_x_api_v2_news(api_payload)
    assert len(all_items) == 2
    assert "215.0K posts" in all_items[0].title
    assert all_items[0].canonical_url == "https://x.com/i/trending/2134374271065690396"
    ai_items = XN.parse_x_api_v2_news(api_payload, query="Claude")
    assert len(ai_items) == 1 and "Anthropic" in ai_items[0].title


def test_parse_x_graphql_news_formats() -> None:
    payload = {
        "data": {
            "trending": {
                "explore_sidebar": {
                    "items": [
                        {
                            "type": "NewsItem",
                            "id": "news_sidebar_1",
                            "content": {
                                "title": "SpaceX Scrubs Starship Flight 16",
                                "category": "News",
                                "post_count": 33000,
                                "url": "https://x.com/i/trending/2134374271065690396",
                                "image_url": "https://pbs.twimg.com/media/STARSHIP.jpg",
                            },
                        },
                        {
                            "__typename": "TimelineTrend",
                            "name": "OpenAI Launches Skydive",
                            "trend_url": {"url": "https://x.com/i/trending/2134379795676823944"},
                            "trend_metadata": {"domain_context": "Technology · Trending", "meta_description": "48.2K posts"},
                            "thumbnail_image": {"url": "https://pbs.twimg.com/media/SKY.jpg"},
                        },
                        {
                            # Plain hashtag trend without /i/trending/ URL must be excluded from Today's News
                            "__typename": "TimelineTrend",
                            "name": "#RandomHashtag",
                            "trend_url": {"url": "https://x.com/search?q=%23RandomHashtag"},
                        },
                    ]
                }
            }
        }
    }
    items = XN.parse_x_graphql_news(payload)
    assert len(items) == 2
    assert items[0].image_url == "https://pbs.twimg.com/media/STARSHIP.jpg"
    assert "33.0K posts" in items[0].title
    assert items[1].canonical_url == "https://x.com/i/trending/2134379795676823944"
    assert "48.2K posts" in items[1].title


@pytest.mark.asyncio
async def test_zero_cookie_news_dedup_stale_filter_and_ssr_park(monkeypatch: pytest.MonkeyPatch) -> None:
    now_ms = int(time.time() * 1000)
    f1 = _snowflake_for_ts_ms(now_ms - 3600 * 1000, 1)
    f2 = _snowflake_for_ts_ms(now_ms - 7200 * 1000, 2)
    f3 = _snowflake_for_ts_ms(now_ms - 10800 * 1000, 3)
    old_sid = _snowflake_for_ts_ms(now_ms - 90 * 24 * 3600 * 1000, 4)

    rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item><title>Story One - X</title><link>https://news.google.com/rss/articles/N1</link><pubDate>Mon, 21 Dec 2026 05:00:00 GMT</pubDate><source url="https://x.com">X</source></item>
      <item><title>Story Two - X</title><link>https://news.google.com/rss/articles/N2</link><pubDate>Mon, 21 Dec 2026 04:00:00 GMT</pubDate><source url="https://x.com">X</source></item>
      <item><title>Story Three - X</title><link>https://news.google.com/rss/articles/N3</link><pubDate>Mon, 21 Dec 2026 03:00:00 GMT</pubDate><source url="https://x.com">X</source></item>
      <item><title>Recycled Old Story - X</title><link>https://news.google.com/rss/articles/NOLD</link><pubDate>Mon, 21 Dec 2026 05:05:00 GMT</pubDate><source url="https://x.com">X</source></item>
      <item><title>Duplicate Story One - X</title><link>https://news.google.com/rss/articles/NDUP</link><pubDate>Mon, 21 Dec 2026 02:00:00 GMT</pubDate><source url="https://x.com">X</source></item>
    </channel></rss>"""

    XS._set_decoded_cached("N1", f"https://x.com/i/trending/{f1}")
    XS._set_decoded_cached("N2", f"https://x.com/i/trending/{f2}")
    XS._set_decoded_cached("N3", f"https://x.com/i/trending/{f3}")
    XS._set_decoded_cached("NOLD", f"https://x.com/i/trending/{old_sid}")
    XS._set_decoded_cached("NDUP", f"https://x.com/i/trending/{f1}")

    ssr_hits = {"count": 0}
    l3_called = False
    gql_called = False

    async def fake_fetch(url: str, **kwargs):
        nonlocal gql_called
        if "/i/api/graphql/" in url:
            gql_called = True
            return _page(url, 403)
        if "news.google.com/rss/search" in url:
            assert "site%3Ax.com/i/trending" in url or "site%3Ax.com%2Fi%2Ftrending" in url
            return _page(url, html=rss_xml)
        if "/i/trending/" in url:
            ssr_hits["count"] += 1
            return _page(url, html="<html><script>window.__S={isSsrDisabled:true};</script></html>")
        return _page(url, 404)

    async def fake_l3(*args, **kwargs):
        nonlocal l3_called
        l3_called = True
        return X.SocialFetchResult(platform="x", error="should not run")

    monkeypatch.setattr(XN, "fetch_l1_tls", fake_fetch)
    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    monkeypatch.setattr(X, "_try_l3_graphql_intercept", fake_l3)

    tgt = parse_social_url("https://x.com/i/news?window=3d&lang=en&no_cookie=1")
    res = await X.fetch_x(tgt, _settings(browser=True), BrowserPool(_settings(browser=True)), cookies="auth_token=s; ct0=c")  # type: ignore[arg-type]
    assert gql_called is False and l3_called is False
    assert len(res.items) == 3  # Old recycled story clipped, duplicate dropped!
    assert [it.canonical_url for it in res.items] == [
        f"https://x.com/i/trending/{f1}",
        f"https://x.com/i/trending/{f2}",
        f"https://x.com/i/trending/{f3}",
    ]
    assert any("过滤陈旧旧闻 1 条" in n for n in res.notes)
    assert X._is_in_cooldown(X._ck("x_news_ssr", egress=""))


@pytest.mark.asyncio
async def test_news_byoc_graphql_and_api_v2_channels(monkeypatch: pytest.MonkeyPatch) -> None:
    # 1. Official X API v2 /2/news/search takes priority when bearer is set
    async def fake_v2(url: str, **kwargs):
        if "api.x.com/2/news/search" in url:
            return _page(url, json_data={"data": [{"id": "2134374271065690396", "name": "API v2 Headline", "category": "Tech", "summary": "Full summary"}]})
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_v2)
    tgt = parse_social_url("https://x.com/i/news")
    r_v2 = await X.fetch_x(tgt, _settings(), BrowserPool(_settings()), headers={"X-Bearer-Token": "tok"})  # type: ignore[arg-type]
    assert len(r_v2.items) == 1 and r_v2.items[0].title == "API v2 Headline" and r_v2.level_used == "L0"

    # 2. BYOC GraphQL ExploreSidebar runs when cookies present and no_cookie is off
    X.clear_x_caches()

    async def fake_gql(url: str, **kwargs):
        if "/ExploreSidebar" in url:
            return _page(
                url,
                json_data={
                    "data": {
                        "explore_sidebar": {
                            "items": [
                                {
                                    "type": "NewsItem",
                                    "content": {
                                        "title": "Sidebar Live Story",
                                        "category": "News",
                                        "post_count": 7000,
                                        "url": "https://x.com/i/trending/2134374271065690396",
                                        "image_url": "https://pbs.twimg.com/media/LIVE.jpg",
                                    },
                                }
                            ]
                        }
                    }
                },
            )
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_gql)
    r_gql = await X.fetch_x(tgt, _settings(), BrowserPool(_settings()), cookies="auth_token=abc; ct0=xyz")  # type: ignore[arg-type]
    assert len(r_gql.items) == 1 and "Sidebar Live Story" in r_gql.items[0].title
    assert "7.0K posts" in r_gql.items[0].title and r_gql.items[0].image_url == "https://pbs.twimg.com/media/LIVE.jpg"
