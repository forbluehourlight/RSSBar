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
