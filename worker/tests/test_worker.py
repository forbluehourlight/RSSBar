from __future__ import annotations

import json
import pytest
import yaml
from fastapi.testclient import TestClient

from app.ai.pruner import prune_html_for_llm, synthesize_heuristic_recipe
from app.ai.synthesizer import RecipeSynthesizer
from app.config import Settings
from app.extractors.adaptive import compute_recipe_fingerprints, execute_recipe
from app.extractors.fulltext import extract_full_text
from app.extractors.jsonpath import discover_article_arrays, extract_embedded_json_sources, query_jsonpath
from app.fetchers.http_tls import FetchedPage
from app.main import create_app

SAMPLE_NEXT_HTML = """<!doctype html>
<html>
<head>
  <title>NextNews Daily</title>
  <meta name="description" content="Modern Next.js Tech Portal" />
  <script id="__NEXT_DATA__" type="application/json">
  {
    "props": {
      "pageProps": {
        "articles": [
          {
            "id": "a1",
            "headline": "Go + Python Hybrid RSS Engines Take Over",
            "url": "/articles/hybrid-rss",
            "publishedAt": "2026-12-10T06:00:00Z",
            "summary": "Low-memory Go control planes paired with adaptive AI workers.",
            "author": {"name": "Alice Chen"}
          },
          {
            "id": "a2",
            "headline": "Running Adaptive Feeds on a 1C1G VPS",
            "url": "/articles/1c1g-vps",
            "publishedAt": "2026-12-09T18:30:00Z",
            "summary": "How L0-L1 escalation keeps memory under 150MB.",
            "author": {"name": "Bob Li"}
          }
        ]
      }
    }
  }
  </script>
</head>
<body><div id="__next"></div></body>
</html>"""

SAMPLE_HTML_V1 = """<!doctype html>
<html>
<head><title>Tech Portal</title></head>
<body>
  <main>
    <section class="feed-list">
      <article class="post-card-a1b2c3" data-item="1">
        <h2 class="title-x1"><a href="/p/101">Understanding Browser TLS Fingerprints in 2026</a></h2>
        <p class="excerpt-x1">Deep dive into JA4, HTTP/2 frames, and lightweight impersonation.</p>
        <time datetime="2026-12-10T05:00:00Z">Dec 10, 2026</time>
      </article>
      <article class="post-card-a1b2c3" data-item="2">
        <h2 class="title-x1"><a href="/p/102">Self-Healing Extraction Pipelines with Structural Fingerprints</a></h2>
        <p class="excerpt-x1">Relocating DOM elements deterministically without spending LLM tokens.</p>
        <time datetime="2026-12-09T14:00:00Z">Dec 9, 2026</time>
      </article>
      <article class="post-card-a1b2c3" data-item="3">
        <h2 class="title-x1"><a href="/p/103">Why Google News Sitemaps Beat Fragile Scrapers</a></h2>
        <p class="excerpt-x1">Zero-block real-time news ingestion straight from publisher XML.</p>
        <time datetime="2026-12-08T10:00:00Z">Dec 8, 2026</time>
      </article>
    </section>
  </main>
</body>
</html>"""

# Simulated frontend redesign: ALL CSS class hashes changed!
SAMPLE_HTML_V2_MUTATED = """<!doctype html>
<html>
<head><title>Tech Portal</title></head>
<body>
  <main>
    <section class="css-9988aa">
      <article class="css-7f6e5d" data-item="10">
        <h2 class="css-112233"><a href="/p/201">Redesigned Frontend Article One (Zero LLM Recovery)</a></h2>
        <p class="css-445566">All CSS class names changed during the deploy, yet structure stays intact.</p>
        <time datetime="2026-12-10T08:00:00Z">Dec 10, 2026</time>
      </article>
      <article class="css-7f6e5d" data-item="11">
        <h2 class="css-112233"><a href="/p/202">Redesigned Frontend Article Two Still Extracted Cleanly</a></h2>
        <p class="css-445566">Adaptive structural fingerprinting relocates cards automatically.</p>
        <time datetime="2026-12-10T07:00:00Z">Dec 10, 2026</time>
      </article>
      <article class="css-7f6e5d" data-item="12">
        <h2 class="css-112233"><a href="/p/203">Redesigned Frontend Article Three Works Seamlessly</a></h2>
        <p class="css-445566">Verified end-to-end without calling any external model.</p>
        <time datetime="2026-12-10T06:00:00Z">Dec 10, 2026</time>
      </article>
    </section>
  </main>
</body>
</html>"""

SAMPLE_ARTICLE_HTML = """<!doctype html>
<html>
<head>
  <title>Deep Systems Engineering Article</title>
  <meta name="author" content="Jane Doe" />
</head>
<body>
  <nav>Home | Pricing | Login</nav>
  <article>
    <h1>Deep Systems Engineering Article</h1>
    <p>Building resilient syndication pipelines in 2026 requires combining lightweight HTTP protocol discovery, TLS fingerprint impersonation, and deterministic adaptive parsers.</p>
    <p>By storing multi-dimensional structural fingerprints alongside declarative YAML recipes, systems recover from routine CSS hash churn automatically without spending LLM tokens on every fetch.</p>
    <p>When a major site overhaul finally breaks structural heuristics, an asynchronous self-healing loop compresses the DOM skeleton to a few kilobytes and synthesizes a newly verified recipe.</p>
  </article>
  <footer>Copyright 2026 Example Media</footer>
</body>
</html>"""


def test_hydration_json_discovery_and_execution() -> None:
    embedded = extract_embedded_json_sources(SAMPLE_NEXT_HTML)
    assert "__NEXT_DATA__" in embedded
    cands = discover_article_arrays(embedded["__NEXT_DATA__"])
    assert len(cands) >= 1
    assert cands[0]["items_path"] == "$.props.pageProps.articles[*]"

    page = FetchedPage(
        url="https://nextnews.example.com",
        final_url="https://nextnews.example.com",
        status_code=200,
        html=SAMPLE_NEXT_HTML,
    )
    recipe = synthesize_heuristic_recipe(page)
    assert recipe is not None
    assert recipe["extract"]["strategy"] == "hydration_json"

    items, relocated, _ = execute_recipe(page, recipe)
    assert not relocated
    assert len(items) == 2
    assert items[0].title == "Go + Python Hybrid RSS Engines Take Over"
    assert items[0].canonical_url == "https://nextnews.example.com/articles/hybrid-rss"
    assert items[0].author == "Alice Chen"


def test_adaptive_structural_fingerprint_survives_css_redesign() -> None:
    page_v1 = FetchedPage(
        url="https://portal.example.com",
        final_url="https://portal.example.com",
        status_code=200,
        html=SAMPLE_HTML_V1,
    )
    recipe = {
        "id": "portal",
        "version": 1,
        "match": {"url": "https://portal.example.com"},
        "fetch": {"min_level": "L1"},
        "extract": {
            "strategy": "adaptive_dom",
            "item_selector": "article.post-card-a1b2c3",
            "fields": {
                "title": {"path": "h2.title-x1 a"},
                "link": {"path": "h2.title-x1 a", "attr": "href"},
                "summary": {"path": "p.excerpt-x1"},
                "published_at": {"path": "time", "attr": "datetime"},
            },
        },
        "enrich": {"max_items": 20},
    }
    recipe = compute_recipe_fingerprints(SAMPLE_HTML_V1, recipe)
    assert "__item__" in recipe["extract"]["fingerprints"]

    items_v1, relocated_v1, _ = execute_recipe(page_v1, recipe)
    assert not relocated_v1
    assert len(items_v1) == 3

    # Now run the EXACT SAME old recipe against the redesigned V2 HTML (all CSS classes mutated!)
    page_v2 = FetchedPage(
        url="https://portal.example.com",
        final_url="https://portal.example.com",
        status_code=200,
        html=SAMPLE_HTML_V2_MUTATED,
    )
    items_v2, relocated_v2, updated_recipe = execute_recipe(page_v2, recipe)
    assert relocated_v2 is True
    assert len(items_v2) == 3
    assert items_v2[0].title == "Redesigned Frontend Article One (Zero LLM Recovery)"
    assert items_v2[0].canonical_url == "https://portal.example.com/p/201"
    assert updated_recipe["extract"]["item_selector"] != "article.post-card-a1b2c3"


def test_dom_pruner_and_fulltext_extraction() -> None:
    bloated = "<html><body><script>var x=1;</script><svg><path d='M0 0'/></svg>" + SAMPLE_HTML_V1 + "</body></html>"
    pruned = prune_html_for_llm(bloated, max_chars=2000)
    assert "<script" not in pruned
    assert "<svg" not in pruned
    assert "Understanding Browser TLS Fingerprints" in pruned

    ft = extract_full_text(SAMPLE_ARTICLE_HTML, "https://example.com/article")
    assert "resilient syndication pipelines" in ft.content_text
    assert len(ft.content_html) > 50


@pytest.mark.asyncio
async def test_ai_synthesizer_closed_loop_self_correction() -> None:
    """
    Verifies the AI closed-loop validator:
    - Round 1 returns a deliberately broken CSS selector -> sandbox validation fails
    - Synthesizer sends concrete error feedback back to the LLM
    - Round 2 returns the corrected selector -> sandbox validates 3 items and attaches fingerprints!
    """
    settings = Settings(
        llm_base_url="https://mock-llm.local/v1",
        llm_api_key="test-key",
        llm_model="deepseek-chat",
    )
    synth = RecipeSynthesizer(settings)

    replies = [
        json.dumps(
            {
                "name": "Tech Portal",
                "strategy": "adaptive_dom",
                "item_selector": "div.non-existent-selector",
                "fields": {"title": {"path": "h2"}, "link": {"path": "a", "attr": "href"}},
            }
        ),
        json.dumps(
            {
                "name": "Tech Portal",
                "strategy": "adaptive_dom",
                "item_selector": "article.post-card-a1b2c3",
                "fields": {
                    "title": {"path": "h2 a"},
                    "link": {"path": "h2 a", "attr": "href"},
                    "summary": {"path": "p"},
                },
            }
        ),
    ]
    calls = {"n": 0}

    async def fake_llm(messages: list[dict[str, str]]) -> str:
        idx = calls["n"]
        calls["n"] += 1
        if idx == 1:
            assert "Sandbox validation FAILED" in messages[-1]["content"]
        return replies[idx]

    synth._call_openai_compat = fake_llm  # type: ignore[method-assign]

    page = FetchedPage(
        url="https://portal.example.com",
        final_url="https://portal.example.com",
        status_code=200,
        html=SAMPLE_HTML_V1,
    )
    res = await synth.discover_and_verify(page, hint="Extract tech articles")
    assert res["ok"] is True
    assert res["used_ai"] is True
    assert calls["n"] == 2
    assert len(res["items"]) == 3
    parsed_yaml = yaml.safe_load(res["recipe_yaml"])
    assert "__item__" in parsed_yaml["extract"]["fingerprints"]


def test_fastapi_health_and_auth() -> None:
    app = create_app(Settings(worker_token="secret-worker-tok", profile="lite"))
    client = TestClient(app)

    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["profile"] == "lite"
    assert "L1" in body["available_levels"]

    # Unauthorized without bearer token
    r_unauth = client.post("/v1/fetch", json={"url": "https://example.com"})
    assert r_unauth.status_code == 401


def test_python_l1_native_feed_sitemap_chinese_dates_and_waf() -> None:
    from app.extractors.adaptive import _normalize_date
    from app.fetchers.http_tls import detect_block_or_spa

    # 1. Python L1 fallback RSS 2.0 parsing
    rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel><title>WAF Protected RSS</title>
      <item>
        <title>Escalated RSS Item</title>
        <link>/story/42</link>
        <pubDate>Thu, 10 Dec 2026 07:00:00 +0000</pubDate>
        <description>Parsed cleanly after L0 escalated to L1 curl_cffi.</description>
      </item>
    </channel></rss>"""
    rss_page = FetchedPage(url="https://waf.example.com/feed", final_url="https://waf.example.com/feed", status_code=200, html=rss_xml)
    items, _, _ = execute_recipe(rss_page, {"extract": {"strategy": "native_feed"}})
    assert len(items) == 1
    assert items[0].title == "Escalated RSS Item"
    assert items[0].canonical_url == "https://waf.example.com/story/42"

    # 2. Python L1 fallback Google News Sitemap parsing
    sm_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
      <url>
        <loc>https://waf.example.com/news/99</loc>
        <news:news>
          <news:publication><news:name>WAF Daily</news:name></news:publication>
          <news:publication_date>2026-12-10T08:15:00Z</news:publication_date>
          <news:title>News Sitemap via L1</news:title>
        </news:news>
      </url>
    </urlset>"""
    sm_page = FetchedPage(url="https://waf.example.com/news.xml", final_url="https://waf.example.com/news.xml", status_code=200, html=sm_xml)
    sm_items, _, _ = execute_recipe(sm_page, {"extract": {"strategy": "sitemap"}})
    assert len(sm_items) == 1
    assert sm_items[0].title == "News Sitemap via L1"
    assert sm_items[0].author == "WAF Daily"

    # 3. Chinese absolute & relative dates
    assert _normalize_date("2026年12月10日 14:30").startswith("2026-12-10T14:30:00")
    assert _normalize_date("2小时前") != ""
    assert _normalize_date("30分钟前") != ""
    assert _normalize_date("昨天") != ""
    assert _normalize_date("3 hours ago") != ""

    # 4. 2026 WAF interstitial detection (like 36Kr __waf_verification_challenge / Aliyun acw_sc__v2)
    blocked, needs_js = detect_block_or_spa(200, {}, '<script id="__waf_verification_challenge">{}</script>')
    assert blocked.startswith("waf_interstitial") and needs_js is True
    blocked2, needs_js2 = detect_block_or_spa(200, {}, "<script>var acw_sc__v2='abc';</script>")
    assert blocked2.startswith("waf_interstitial") and needs_js2 is True


def test_gbk_charset_decoding_and_dirty_xml_recovery() -> None:
    from app.fetchers.http_tls import decode_response_bytes

    # 1. GBK HTML without HTTP charset header (only <meta charset="gbk">)
    gbk_html = '<html><head><meta charset="gbk"><title>财经快讯</title></head><body>央行发布2026金融科技白皮书</body></html>'
    decoded = decode_response_bytes(gbk_html.encode("gbk"), content_type="text/html")
    assert "央行发布2026金融科技白皮书" in decoded

    # 2. GBK bytes without ANY header or meta declaration (charset_normalizer fallback)
    raw_cn = "国产开源自研引擎稳定性测试：全面覆盖中文编码与异常数据恢复能力。".encode("gbk")
    decoded2 = decode_response_bytes(raw_cn, content_type="")
    assert "国产开源自研引擎稳定性测试" in decoded2

    # 3. Dirty RSS XML with UTF-8 BOM, bare unescaped '&', and media:thumbnail -> recovered cleanly via lxml
    dirty_rss = (
        "\ufeff  <?xml version=\"1.0\" encoding=\"UTF-8\"?>"
        "<rss version=\"2.0\" xmlns:media=\"http://search.yahoo.com/mrss/\"><channel><title>AT&T News</title>"
        "<item><title>AI & Chips 2026</title><link>https://dirty.example/1?a=1&b=2</link>"
        "<media:thumbnail url=\"https://dirty.example/t.jpg\" />"
        "<description>Bare & ampersand</description></item></channel></rss>"
    )
    dirty_page = FetchedPage(url="https://dirty.example/rss", final_url="https://dirty.example/rss", status_code=200, html=dirty_rss)
    rec = synthesize_heuristic_recipe(dirty_page)
    assert rec is not None and rec["extract"]["strategy"] == "native_feed"
    items, _, _ = execute_recipe(dirty_page, rec)
    assert len(items) == 1
    assert items[0].title == "AI & Chips 2026"
    assert items[0].image_url == "https://dirty.example/t.jpg"


@pytest.mark.asyncio
async def test_zero_llm_mode_works_without_any_llm_config() -> None:
    """Cloud LLM config is strictly optional: blank URL/key/model must run cleanly in zero-LLM mode."""
    settings = Settings(llm_base_url="", llm_api_key="", llm_model="", profile="lite")
    assert settings.llm_configured is False

    app = create_app(settings)
    client = TestClient(app)
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["llm_configured"] is False
    assert body["llm_model"] == ""

    synth = RecipeSynthesizer(settings)
    page = FetchedPage(
        url="https://nextnews.example.com",
        final_url="https://nextnews.example.com",
        status_code=200,
        html=SAMPLE_NEXT_HTML,
    )
    res = await synth.discover_and_verify(page)
    assert res["ok"] is True
    assert res["used_ai"] is False
    assert len(res["items"]) == 2
    assert any("Zero-LLM deterministic mode" in n for n in res["validation_notes"])


def test_discover_prefetched_html_zero_double_fetch_and_batch_fulltext() -> None:
    """Verifies /v1/discover reuses Go L0 prefetched_html without re-downloading, and /v1/fulltext/batch schema works."""
    app = create_app(Settings(llm_base_url="", llm_api_key="", llm_model="", profile="lite"))
    with TestClient(app) as client:
        r = client.post(
            "/v1/discover",
            json={
                "url": "https://unreachable.invalid/news",
                "prefetched_html": SAMPLE_NEXT_HTML,
                "prefetched_final_url": "https://nextnews.example.com",
                "prefetched_content_type": "text/html; charset=utf-8",
            },
        )
        assert r.status_code == 200
        body = r.json()
        assert body["error"] == ""
        assert body["strategy"] == "hydration_json"
        assert len(body["preview_items"]) == 2

        rb = client.post("/v1/fulltext/batch", json={"urls": []})
        assert rb.status_code == 200
        assert rb.json() == {"results": []}


def test_native_feed_extractor_json_plain_and_atom_enclosure():
    from app.extractors.adaptive import execute_recipe
    from app.fetchers.http_tls import FetchedPage

    # JSON Feed delivered with text/plain content-type (no pre-parsed json_data)
    jf_body = json.dumps(
        {
            "version": "https://jsonfeed.org/version/1.1",
            "title": "Plain JSON Feed",
            "items": [
                {
                    "id": "jf-1",
                    "url": "/posts/1",
                    "title": "JSON Feed Item",
                    "content_html": "<p>Hello JSON Feed</p>",
                    "authors": [{"name": "Alice"}],
                    "tags": ["AI", "RSS"],
                    "attachments": [{"url": "/audio.mp3", "mime_type": "audio/mpeg"}],
                }
            ],
        }
    )
    page_jf = FetchedPage(
        url="https://example.com/feed.json",
        final_url="https://example.com/feed.json",
        status_code=200,
        content_type="text/plain",
        html=jf_body,
    )
    items_jf, _, _ = execute_recipe(page_jf, {"extract": {"strategy": "native_feed"}})
    assert len(items_jf) == 1
    assert items_jf[0].author == "Alice"
    assert items_jf[0].categories == ["AI", "RSS"]
    assert items_jf[0].enclosure_url == "https://example.com/audio.mp3"

    # Atom 1.0 with rel="enclosure" and category term
    atom_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <title>Atom Test</title>
      <entry>
        <id>a-1</id>
        <title>Atom Podcast</title>
        <link rel="alternate" href="/ep/1" />
        <link rel="enclosure" type="audio/mpeg" href="/media/ep1.mp3" />
        <category term="Systems" />
        <summary>Episode summary</summary>
      </entry>
    </feed>"""
    page_atom = FetchedPage(
        url="https://example.com/atom.xml",
        final_url="https://example.com/atom.xml",
        status_code=200,
        content_type="application/atom+xml",
        html=atom_xml,
    )
    items_atom, _, _ = execute_recipe(page_atom, {"extract": {"strategy": "native_feed"}})
    assert len(items_atom) == 1
    assert items_atom[0].canonical_url == "https://example.com/ep/1"
    assert items_atom[0].enclosure_url == "https://example.com/media/ep1.mp3"
    assert items_atom[0].categories == ["Systems"]
