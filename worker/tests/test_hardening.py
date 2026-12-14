from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.ai.pruner import _detect_dom_article_cluster
from app.config import Settings
from app.extractors.adaptive import _apply_transforms, _extract_native_feed_xml, _normalize_date
from app.extractors.fulltext import extract_full_text
from app.extractors.visual import sanitize_visual_snapshot
from app.fetchers.http_tls import FetchedPage, fetch_l1_tls
from app.main import create_app
from app.netutil import redact_url_secrets, safe_yaml_load, same_site_domain, sanitize_article_html
from app.social.wechat import parse_wechat_appmsg_list
from app.social.x_twitter import (
    _trip_cooldown,
    clear_x_caches,
    get_x_channel_diagnostics,
    parse_x_graphql_usertweets,
)
from app.social.zhihu import parse_zhihu_hot_list, parse_zhihu_ssr_hot_list, parse_zhihu_v4_items


@pytest.mark.asyncio
async def test_ssrf_blocked_across_fetch_and_endpoints(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("RSSBAR_ALLOW_PRIVATE_NETWORK", raising=False)
    monkeypatch.delenv("RSSBAR_ALLOW_PRIVATE_FETCH", raising=False)

    with pytest.raises(ValueError, match="blocked"):
        await fetch_l1_tls("http://127.0.0.1:8001/health")
    with pytest.raises(ValueError, match="blocked"):
        await fetch_l1_tls("http://169.254.169.254/latest/meta-data/")

    app = create_app(Settings(llm_base_url="", llm_api_key="", llm_model="", profile="lite"))
    with TestClient(app) as client:
        r_fetch = client.post("/v1/fetch", json={"url": "http://127.0.0.1:8080/secret"})
        assert r_fetch.status_code == 200
        assert r_fetch.json()["status"] == "error"
        assert "blocked" in r_fetch.json()["error"].lower()

        r_heal = client.post(
            "/v1/heal",
            json={"url": "http://169.254.169.254/latest", "old_recipe_yaml": "id: x\nversion: 1\n"},
        )
        assert r_heal.status_code == 200
        assert r_heal.json()["healed"] is False
        assert "blocked" in r_heal.json()["error"].lower()


def test_visual_and_fulltext_xss_sanitization_hardening() -> None:
    evil_html = """<!doctype html><html><head>
      <meta http-equiv="set-cookie" content="pwn=1">
      <style>body{color:red}</style><script>alert(1)</script>
    </head><body>
      <a href="data:text/html,<script>alert(1)</script>">Bad Data</a>
      <a href="java\tscript:alert(2)">Tab JS</a>
      <svg><animate onbegin="alert(3)"/><foreignObject><div>x</div></foreignObject></svg>
      <article><p style="position:fixed;inset:0" onclick="alert(4)">Safe text</p><iframe src="https://evil.test"></iframe></article>
    </body></html>"""

    snap = sanitize_visual_snapshot(evil_html, "https://example.com/")
    assert "set-cookie" not in snap.lower()
    assert "data:text/html" not in snap.lower()
    assert "javascript:" not in snap.lower()
    assert "<animate" not in snap.lower()
    assert "<foreignobject" not in snap.lower()
    assert "<iframe" not in snap.lower()

    clean_art = sanitize_article_html(evil_html, "https://example.com/")
    assert "Safe text" in clean_art
    assert "position:fixed" not in clean_art
    assert "onclick" not in clean_art
    assert "<svg" not in clean_art.lower()
    assert "<iframe" not in clean_art.lower()
    assert "javascript:" not in clean_art.lower()

    # Non-WeChat page containing id="js_content" must NOT hijack WeChat parser!
    hijack_html = '<html><body><div id="js_content"><p>Some random site paragraph with enough content length to pass threshold easily here.</p></div></body></html>'
    ft = extract_full_text(hijack_html, "https://not-wechat.example.com/post")
    assert ft.extractor != "wechat_js_content"


def test_parsers_cdata_dates_pruner_yaml_and_redaction() -> None:
    # 1. CDATA ampersands must remain uncorrupted (not turned into &amp;)
    rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel><title>A & B</title>
      <item>
        <title>Test & Demo</title>
        <link>https://example.com/p?a=1&b=2</link>
        <description><![CDATA[<p><a href="https://example.com/x?a=1&b=2">Link</a></p>]]></description>
      </item>
    </channel></rss>"""
    page = FetchedPage(url="https://example.com/rss", final_url="https://example.com/rss", status_code=200, html=rss_xml)
    items = _extract_native_feed_xml(page, "https://example.com/rss", 10)
    assert len(items) == 1
    assert "a=1&b=2" in items[0].content_html
    assert "a=1&amp;b=2" not in items[0].content_html

    # 2. "USA Today 2023-05-01" must NOT match "today", and CN absolute date carries +08:00
    assert _normalize_date("USA Today 2023-05-01").startswith("2023-05-01")
    assert _normalize_date("2026年12月10日 14:30") == "2026-12-10T14:30:00+08:00"
    assert _apply_transforms("hello", {"regex": "[invalid("}) == "hello"

    # 3. pruner preserves <article><header> titles/dates
    wp_html = """<html><body>
      <header><nav><a href="/">Home</a></nav></header>
      <main>
        <article class="post"><header><h2><a href="/p/1">WordPress Title One</a></h2><time datetime="2026-12-10">Dec 10</time></header><p>Body 1</p></article>
        <article class="post"><header><h2><a href="/p/2">WordPress Title Two</a></h2><time datetime="2026-12-11">Dec 11</time></header><p>Body 2</p></article>
      </main>
    </body></html>"""
    cluster = _detect_dom_article_cluster(wp_html)
    assert cluster is not None
    assert "article" in cluster["item_selector"]

    # 4. URL secret redaction, same-site isolation, YAML alias bomb guard
    redacted = redact_url_secrets("https://mp.weixin.qq.com/cgi-bin/appmsg?fakeid=abc&token=SECRET123")
    assert "SECRET123" not in redacted
    assert same_site_domain("https://blog.example.com/rss", "https://www.example.com/post/1") is True
    assert same_site_domain("https://blog.example.com/rss", "https://evil-other.org/post/1") is False
    bomb = "\n".join([f"a{i}: &a{i} [1, 2]" for i in range(25)] + [f"b{i}: [*a0, *a1]" for i in range(25)])
    with pytest.raises(ValueError, match="alias"):
        safe_yaml_load(bomb)


def test_social_adapters_xss_escape_bridge_redaction_and_gql_core() -> None:
    # WeChat HTML escaping
    wx_items = parse_wechat_appmsg_list([
        {"title": "T", "link": "https://mp.weixin.qq.com/s/1", "digest": '<img src=x onerror=alert(1)>', "cover": 'https://qpic.cn/a" onclick="x'}
    ])
    assert "&lt;img" in wx_items[0].content_html
    assert '" onclick=' not in wx_items[0].content_html
    assert "&quot;" in wx_items[0].content_html

    # Zhihu HTML escaping + lazy data-actualsrc rewrite + SSR hot fallback
    zh_hot = parse_zhihu_hot_list([{"target": {"id": 1, "title": "Hot", "excerpt": "<script>x</script>"}, "children": [{"thumbnail": "https://zhimg.com/a.jpg"}]}])
    assert "<script>" not in zh_hot[0].content_html
    zh_v4 = parse_zhihu_v4_items([{"type": "article", "id": "42", "title": "Lazy", "content": '<p><img src="data:image/svg+xml," data-actualsrc="https://pic1.zhimg.com/real.jpg"/></p>'}])
    assert 'src="https://pic1.zhimg.com/real.jpg"' in zh_v4[0].content_html
    zh_ssr = parse_zhihu_ssr_hot_list('<script id="js-initialData">{"initialState":{"topstory":{"hotList":[{"target":{"id":99,"title":"SSR Hot Topic","excerpt":"Desc"}}]}}}</script>')
    assert len(zh_ssr) == 1 and zh_ssr[0].title == "SSR Hot Topic"

    # X bridge URL redaction in diagnostics + GraphQL .core + promoted filter + retweet sort order
    clear_x_caches()
    _trip_cooldown("bridge:https://secret-private-nitter.internal", 120.0)
    diag = get_x_channel_diagnostics()
    assert all("secret-private-nitter" not in k for k in diag["cooldowns"])
    clear_x_caches()

    gql_payload = {
        "entries": [
            {
                "promotedMetadata": {"impressionId": "ad-1"},
                "tweet_results": {"result": {"rest_id": "9999999999999999999", "legacy": {"full_text": "Buy Ad"}}},
            },
            {
                # Fresh Retweet (outer_tid=2000) of an older tweet (active_tid=100) MUST sort ABOVE regular tweet (1500)!
                "tweet_results": {
                    "result": {
                        "rest_id": "2000",
                        "core": {"user_results": {"result": {"core": {"name": "Alice Core", "screen_name": "alice"}}}},
                        "legacy": {
                            "id_str": "2000",
                            "created_at": "Sun Dec 13 10:00:00 +0000 2026",
                            "full_text": "RT @bob: Old gem",
                            "retweeted_status_result": {
                                "result": {
                                    "rest_id": "100",
                                    "core": {"user_results": {"result": {"core": {"name": "Bob Core", "screen_name": "bob"}}}},
                                    "legacy": {"id_str": "100", "full_text": "Original timeless post"},
                                }
                            },
                        },
                    }
                }
            },
            {
                "tweet_results": {
                    "result": {
                        "rest_id": "1500",
                        "core": {"user_results": {"result": {"core": {"name": "Alice Core", "screen_name": "alice"}}}},
                        "legacy": {"id_str": "1500", "created_at": "Sun Dec 13 09:00:00 +0000 2026", "full_text": "Earlier original post"},
                    }
                }
            },
        ]
    }
    x_items = parse_x_graphql_usertweets(gql_payload, "alice")
    assert len(x_items) == 2
    assert "Original timeless post" in x_items[0].content_text  # Fresh RT stays on top!
    assert "Bob Core" in x_items[0].author
    assert "Earlier original post" in x_items[1].content_text


def test_placeholder_and_duplicate_image_auto_skip():
    from app.ai.pruner import synthesize_heuristic_recipe
    from app.extractors.adaptive import execute_recipe
    from app.extractors.visual import build_visual_recipe_and_extract
    from app.fetchers.http_tls import FetchedPage
    from app.netutil import is_placeholder_image_url, sanitize_article_html

    assert is_placeholder_image_url("https://cdn-static.sspai.com/ui/img-placeholder.png")
    assert is_placeholder_image_url("https://site.example/assets/loading.gif")
    assert is_placeholder_image_url("https://site.example/static/default-cover.jpg")
    assert not is_placeholder_image_url("https://site.example/2026/gray-macbook-pro-review.jpg")

    # sspai-style SSR HTML where every card uses img-placeholder.png + 48x48 author avatar
    sspai_like_html = """<!doctype html><html><head><title>#派早报 - 少数派</title></head><body>
    <div class="article">
      <div class="articleCard">
        <a href="/post/1"><img class="card_img" src="https://cdn-static.sspai.com/ui/img-placeholder.png" /></a>
        <div class="ss__portrait"><img src="https://cdnfile.sspai.com/avatar.jpeg" width="48" height="48" /></div>
        <div class="card_content"><a href="/post/1">派早报：蔚来举办 2026 创新科技日</a></div>
      </div>
      <div class="articleCard">
        <a href="/post/2"><img class="card_img" src="https://cdn-static.sspai.com/ui/img-placeholder.png" /></a>
        <div class="ss__portrait"><img src="https://cdnfile.sspai.com/avatar.jpeg" width="48" height="48" /></div>
        <div class="card_content"><a href="/post/2">派早报：1Password 确认内部系统遭入侵</a></div>
      </div>
      <div class="articleCard">
        <a href="/post/3"><img class="card_img" src="https://cdn-static.sspai.com/ui/img-placeholder.png" /></a>
        <div class="ss__portrait"><img src="https://cdnfile.sspai.com/avatar.jpeg" width="48" height="48" /></div>
        <div class="card_content"><a href="/post/3">派早报：英伟达扩大国家安全与出口管制</a></div>
      </div>
    </div></body></html>"""
    page = FetchedPage(url="https://sspai.com/tag/morning", final_url="https://sspai.com/tag/morning", status_code=200, html=sspai_like_html)
    rec = synthesize_heuristic_recipe(page)
    assert rec is not None
    assert "image" not in rec["extract"]["fields"], f"placeholder/avatar image must be skipped, got {rec['extract']['fields']}"
    items, _, _ = execute_recipe(page, rec)
    assert len(items) == 3
    assert all(it.image_url == "" and "<img" not in it.content_html for it in items)

    # Even if user manually picks a placeholder/duplicate image in Visual Studio, auto-drop image rule & warn!
    v_items, v_yaml, v_warns = build_visual_recipe_and_extract(
        url="https://sspai.com/tag/morning",
        final_url="https://sspai.com/tag/morning",
        raw_html=sspai_like_html,
        item_selector="div.article > div.articleCard",
        fields={
            "title": {"path": "div.card_content a"},
            "link": {"path": "div.card_content a", "attr": "href"},
            "image": {"path": "img.card_img"},
        },
    )
    assert len(v_items) == 3
    assert all(it.image_url == "" and "<img" not in it.content_html for it in v_items)
    assert "image:" not in v_yaml
    assert any("占位图" in w for w in v_warns)

    # Full-text sanitizer promotes lazy data-src and drops placeholder-only <img> with empty <p> wrapper
    cleaned_body = sanitize_article_html(
        '<p><img src="https://cdn.example/img-placeholder.png"/></p>'
        '<p><img src="https://cdn.example/blank.gif" data-src="https://cdn.example/real-photo.jpg"/></p>'
        '<p>Good prose</p>',
        "https://cdn.example/post/1",
    )
    assert "img-placeholder.png" not in cleaned_body
    assert "blank.gif" not in cleaned_body
    assert "https://cdn.example/real-photo.jpg" in cleaned_body
    assert "<p></p>" not in cleaned_body

