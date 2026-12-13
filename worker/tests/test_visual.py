from __future__ import annotations

import pytest
import yaml
from fastapi.testclient import TestClient

from app.ai.pruner import _detect_dom_article_cluster
from app.config import Settings
from app.extractors.adaptive import _normalize_date, execute_recipe
from app.extractors.visual import (
    build_visual_recipe_and_extract,
    sanitize_visual_snapshot,
    validate_public_http_url,
)
from app.fetchers.http_tls import FetchedPage
from app.main import create_app

DIRTY_SITE_HTML = """<!doctype html>
<html>
<head>
  <title>Design Weekly</title>
  <meta http-equiv="refresh" content="0;url=https://evil.invalid" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'" />
  <link rel="stylesheet" href="/assets/app.css" />
  <style>.hero { background-image: url('/img/bg.png'); }</style>
  <script>window.pwned = true; alert(1);</script>
</head>
<body onload="evil()">
  <iframe src="https://evil.invalid/frame"></iframe>
  <main class="feed-grid">
    <a class="story-card" href="/posts/visual-rss" onclick="steal()">
      <div class="cover" style="background-image: url('/covers/c1.jpg')"></div>
      <img class="thumb" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-src="/thumbs/t1.webp" onerror="xss()" />
      <noscript><img src="/thumbs/noscript1.jpg" /></noscript>
      <h2 class="story-title">Visual Custom RSS Builder in 2026</h2>
      <p class="story-desc">Click any title, summary, image or date to auto-box repeating cards.</p>
      <span class="story-date">发布于 2026年12月13日 14:30 · 科技</span>
      <span class="story-author">Yann</span>
    </a>
    <a class="story-card" href="/posts/adaptive-dom">
      <div class="cover" style="background-image: url('/covers/c2.jpg')"></div>
      <img class="thumb" src="data:image/svg+xml,<svg/>" data-original="/thumbs/t2.jpg" />
      <h2 class="story-title">Surviving Frontend Hash Rotations</h2>
      <p class="story-desc">Structural fingerprints relocate elements without LLM calls.</p>
      <span class="story-date">2小时前</span>
      <span class="story-author">Alice</span>
    </a>
    <a class="story-card" href="/posts/adaptive-dom">
      <h2 class="story-title">Surviving Frontend Hash Rotations</h2>
      <p class="story-desc">Duplicate entry should be deduplicated automatically.</p>
    </a>
  </main>
  <a href="javascript:alert(2)">Bad Link</a>
</body>
</html>"""


def test_sanitize_visual_snapshot_strips_xss_and_resolves_assets() -> None:
    snap = sanitize_visual_snapshot(DIRTY_SITE_HTML, "https://design.example.com/news/index.html")
    low = snap.lower()

    # Zero scripts, iframes, event handlers, javascript: URLs, or refresh/CSP meta tags
    assert "<script" not in low
    assert "<iframe" not in low
    assert "onclick=" not in low
    assert "onerror=" not in low
    assert "onload=" not in low
    assert "javascript:" not in low
    assert 'http-equiv="refresh"' not in low
    assert 'http-equiv="content-security-policy"' not in low

    # Relative stylesheets, links, CSS background urls, noscript media, and lazy images promoted & resolved
    assert 'href="https://design.example.com/assets/app.css"' in snap
    assert 'href="https://design.example.com/posts/visual-rss"' in snap
    assert "https://design.example.com/img/bg.png" in snap
    assert "https://design.example.com/covers/c1.jpg" in snap
    assert 'src="https://design.example.com/thumbs/t1.webp"' in snap
    assert 'src="https://design.example.com/thumbs/t2.jpg"' in snap
    assert 'src="https://design.example.com/thumbs/noscript1.jpg"' in snap
    assert 'name="referrer"' in snap
    assert 'id="rssbar-visual-css"' in snap


def test_visual_recipe_lazy_images_ancestor_links_dates_and_fingerprints() -> None:
    items, recipe_yaml, warnings = build_visual_recipe_and_extract(
        url="https://design.example.com/news/",
        final_url="https://design.example.com/news/",
        raw_html=DIRTY_SITE_HTML,
        item_selector="a.story-card",
        fields={
            "title": {"path": "h2.story-title"},
            # Deliberately omit explicit link rule so extractor infers ancestor <a class="story-card"> href cleanly!
            "summary": {"path": "p.story-desc"},
            "image": {"path": "img.thumb"},
            "published_at": {"path": "span.story-date"},
            "author": {"path": "span.story-author"},
        },
        name="Design Weekly",
    )
    assert not warnings
    # 3rd card is an exact duplicate of 2nd -> deduplicated to 2 items!
    assert len(items) == 2

    first = items[0]
    assert first.title == "Visual Custom RSS Builder in 2026"
    assert first.canonical_url == "https://design.example.com/posts/visual-rss"
    assert first.summary == "Click any title, summary, image or date to auto-box repeating cards."
    assert first.image_url == "https://design.example.com/thumbs/t1.webp"
    assert first.author == "Yann"
    assert first.published_at.startswith("2026-12-13T14:30:00")
    assert '<img src="https://design.example.com/thumbs/t1.webp"' in first.content_html

    second = items[1]
    assert second.image_url == "https://design.example.com/thumbs/t2.jpg"
    assert second.published_at != ""

    # CSS background-image extraction also works when user clicks a cover <div>!
    bg_items, _, _ = build_visual_recipe_and_extract(
        url="https://design.example.com/news/",
        final_url="https://design.example.com/news/",
        raw_html=DIRTY_SITE_HTML,
        item_selector="a.story-card",
        fields={"title": {"path": "h2.story-title"}, "image": {"path": "div.cover"}},
    )
    assert bg_items[0].image_url == "https://design.example.com/covers/c1.jpg"

    # Fingerprints were attached automatically for future CSS self-healing
    parsed = yaml.safe_load(recipe_yaml)
    assert parsed["extract"]["strategy"] == "adaptive_dom"
    assert "__item__" in parsed["extract"]["fingerprints"]
    assert "title" in parsed["extract"]["fingerprints"]

    # Invalid CSS syntax must never raise an unhandled exception
    bad_page = FetchedPage(url="https://design.example.com", final_url="https://design.example.com", status_code=200, html=DIRTY_SITE_HTML)
    bad_items, _, _ = execute_recipe(bad_page, {"extract": {"strategy": "adaptive_dom", "item_selector": "div[[[broken"}})
    assert bad_items == []


def test_extended_dates_and_hn_heuristic_cluster() -> None:
    assert _normalize_date("发布于 2026-12-13 09:15 · 科技").startswith("2026-12-13T09:15:00")
    assert _normalize_date("12月13日 14:20") != ""
    assert _normalize_date("昨天 08:30") != ""
    assert _normalize_date("前天 20:00") != ""
    assert _normalize_date("2h ago") != ""
    assert _normalize_date("3d ago") != ""
    assert _normalize_date("12-13") != ""
    # Regression guard: usernames containing 4 digits must NEVER be fuzzy-parsed as year 4657!
    assert _normalize_date("wenzhuo4657") == ""
    assert _normalize_date("user9999") == ""

    hn_like = """<html><body><table><tbody>
      <tr class="athing"><td class="title"><span class="titleline"><a href="https://a.example/1">Show HN: Visual RSS Engine</a></span></td></tr>
      <tr><td class="subtext"><a href="user?id=alice">alice</a> 2 hours ago</td></tr>
      <tr class="athing"><td class="title"><span class="titleline"><a href="https://b.example/2">Fast Go + Python Feeds on 1C1G VPS</a></span></td></tr>
      <tr><td class="subtext"><a href="user?id=bob">bob</a> 4 hours ago</td></tr>
    </tbody></table></body></html>"""
    guess = _detect_dom_article_cluster(hn_like)
    assert guess is not None
    assert "athing" in guess["item_selector"]
    assert "tbody" not in guess["item_selector"]


@pytest.mark.asyncio
async def test_ssrf_blocks_private_and_metadata_urls(monkeypatch: pytest.MonkeyPatch) -> None:
    import socket

    for bad in (
        "http://127.0.0.1:8080/admin",
        "http://localhost/secret",
        "http://169.254.169.254/latest/meta-data/",
        "http://192.168.1.1/",
        "http://10.0.0.5/",
        "http://[::1]/",
        "ftp://example.com/file",
    ):
        with pytest.raises(ValueError):
            await validate_public_http_url(bad, allow_private=False)

    # Valid public domain names MUST pass (regression test: hostnames must NOT be rejected as invalid IP literals!)
    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda host, port, *a, **kw: [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", port))],
    )
    ok_url = await validate_public_http_url("https://example.com/news", allow_private=False)
    assert ok_url == "https://example.com/news"

    # Public IP literal also passes
    ok_ip = await validate_public_http_url("https://1.1.1.1/news", allow_private=False)
    assert ok_ip == "https://1.1.1.1/news"


def test_visual_extract_fastapi_endpoint() -> None:
    app = create_app(Settings(llm_base_url="", llm_api_key="", llm_model="", profile="lite"))
    with TestClient(app) as client:
        r = client.post(
            "/v1/visual/extract",
            json={
                "url": "https://design.example.com/news/",
                "final_url": "https://design.example.com/news/",
                "raw_html": DIRTY_SITE_HTML,
                "name": "Design Weekly",
                "item_selector": "a.story-card",
                "fields": {
                    "title": {"path": "h2.story-title"},
                    "summary": {"path": "p.story-desc"},
                    "image": {"path": "img.thumb"},
                    "published_at": {"path": "span.story-date"},
                },
            },
        )
        assert r.status_code == 200
        body = r.json()
        assert body["ok"] is True
        assert len(body["items"]) == 2
        assert body["items"][0]["image_url"] == "https://design.example.com/thumbs/t1.webp"
        assert "adaptive_dom" in body["recipe_yaml"]
