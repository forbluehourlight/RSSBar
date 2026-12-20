from __future__ import annotations

import pytest

from app.config import Settings
from app.fetchers.http_tls import FetchedPage
from app.social import telegram as TG
from app.social.base import parse_social_url


@pytest.fixture(autouse=True)
def _reset_tg_state(monkeypatch: pytest.MonkeyPatch):
    TG.clear_telegram_caches()
    monkeypatch.delenv("TELEGRAM_BRIDGE_URL", raising=False)
    yield
    TG.clear_telegram_caches()


def _page(url: str, status: int = 200, *, html: str = "", final_url: str = "", content_type: str = "text/html") -> FetchedPage:
    return FetchedPage(url=url, final_url=final_url or url, status_code=status, html=html, content_type=content_type)


def _settings() -> Settings:
    return Settings(profile="lite", browser_enabled=False)


# ---------------------------------------------------------------------------
# 1. URL parsing & normalization
# ---------------------------------------------------------------------------


def test_parse_telegram_urls() -> None:
    t1 = parse_social_url("https://t.me/durov")
    assert t1 and t1.platform == "telegram" and t1.target_type == "channel" and t1.target_id == "durov"
    assert t1.url == "https://t.me/s/durov"

    t2 = parse_social_url("https://telegram.dog/s/telegram?exclude_forwarded=1&media_only=true")
    assert t2 and t2.platform == "telegram" and t2.target_type == "channel" and t2.target_id == "telegram"
    assert t2.extra == {"exclude_forwarded": "1", "media_only": "1"}

    t3 = parse_social_url("https://t.me/s/durov?q=Apple")
    assert t3 and t3.platform == "telegram" and t3.target_type == "search" and t3.target_id == "durov"
    assert t3.extra["q"] == "Apple"

    t4 = parse_social_url("https://t.me/durov/584")
    assert t4 and t4.platform == "telegram" and t4.target_type == "post" and t4.target_id == "584"
    assert t4.extra["channel"] == "durov"

    t5 = parse_social_url("https://t.me/s/durov/394")
    assert t5 and t5.platform == "telegram" and t5.target_type == "post" and t5.target_id == "394"

    t6 = parse_social_url("telegram://durov")
    assert t6 and t6.platform == "telegram" and t6.target_type == "channel" and t6.target_id == "durov"

    t7 = parse_social_url("tg://resolve?domain=durov&post=584")
    assert t7 and t7.platform == "telegram" and t7.target_type == "post" and t7.target_id == "584"
    assert t7.extra["channel"] == "durov"

    t8 = parse_social_url("https://t.me/c/123456789/42")
    assert t8 and t8.platform == "telegram" and t8.target_type == "private"

    t9 = parse_social_url("https://t.me/+AbCdEf123456")
    assert t9 and t9.platform == "telegram" and t9.target_type == "private"

    t10 = parse_social_url("https://t.me/joinchat/SecretHash")
    assert t10 and t10.platform == "telegram" and t10.target_type == "private"

    assert parse_social_url("https://t.me/share/url?url=https://example.com") is None
    assert parse_social_url("https://t.me/addstickers/MyPack") is None


# ---------------------------------------------------------------------------
# 2. Rich HTML parser: albums, videos, polls, replies, forwards, docs, XSS
# ---------------------------------------------------------------------------


_RICH_CHANNEL_HTML = """
<html>
<head>
  <link rel="prev" href="/s/techchan?before=101" />
  <meta property="og:title" content="Tech Channel – Telegram" />
</head>
<body>
  <div class="tgme_channel_info_header_title"><span>Tech Channel</span></div>
  <div class="tgme_channel_info_description">Daily tech news &amp; releases.</div>
  <div class="tgme_page_photo_image"><img src="https://cdn4.telesco.pe/file/avatar.jpg" /></div>
  <div class="tgme_channel_info_counter"><span class="counter_value">42.1K</span><span class="counter_type">subscribers</span></div>

  <div class="tgme_widget_message_wrap">
    <div class="tgme_widget_message service_message" data-post="techchan/100">
      <div class="tgme_widget_message_text">Channel photo updated</div>
      <span class="tgme_widget_message_date"><time datetime="2026-12-10T01:00:00+00:00"></time></span>
    </div>
  </div>

  <div class="tgme_widget_message_wrap">
    <div class="tgme_widget_message" data-post="techchan/101">
      <div class="tgme_widget_message_forwarded_from">
        <a class="tgme_widget_message_forwarded_from_name" href="https://t.me/origin/5">Origin News</a>
      </div>
      <a class="tgme_widget_message_reply" href="https://t.me/techchan/99">
        <span class="tgme_widget_message_author_name">Alice</span>
        <div class="tgme_widget_message_text">Original context here</div>
      </a>
      <div class="tgme_widget_message_text">
        Hello <b>World</b> <i class="emoji" style="background-image:url('//telegram.org/img/emoji/40/F09F9A80.png')"><b>🚀</b></i>
        #AI #Release <script>alert(1)</script>
        <a href="javascript:alert(2)" onclick="evil()">badlink</a>
        <a href="/s/techchan/50">internal</a>
      </div>
      <a class="tgme_widget_message_photo_wrap" style="background-image:url('https://cdn4.telesco.pe/file/p1.jpg')"></a>
      <a class="tgme_widget_message_photo_wrap" style="background-image:url('https://cdn4.telesco.pe/file/p2.jpg')"></a>
      <a class="tgme_widget_message_photo_wrap" style="background-image:url('javascript:alert(3)')"></a>
      <span class="tgme_widget_message_views">12.3K</span>
      <span class="tgme_widget_message_date"><time datetime="2026-12-15T10:00:00+00:00"></time></span>
    </div>
  </div>

  <div class="tgme_widget_message_wrap">
    <div class="tgme_widget_message" data-post="techchan/102">
      <div class="tgme_widget_message_text">Demo clip &amp; report</div>
      <a class="tgme_widget_message_video_player" href="https://t.me/techchan/102">
        <i class="tgme_widget_message_video_thumb" style="background-image:url('https://cdn4.telesco.pe/file/vthumb.jpg')"></i>
        <video src="https://cdn4.telesco.pe/file/demo.mp4"></video>
        <time class="message_video_duration">01:24</time>
      </a>
      <a class="tgme_widget_message_document_wrap" href="https://t.me/techchan/102">
        <div class="tgme_widget_message_document_title">report.pdf</div>
        <div class="tgme_widget_message_document_extra">2.4 MB</div>
      </a>
      <div class="tgme_widget_message_poll">
        <div class="tgme_widget_message_poll_question">Best feature?</div>
        <div class="tgme_widget_message_poll_option">
          <div class="tgme_widget_message_poll_option_text">Albums</div>
          <div class="tgme_widget_message_poll_option_percent">72%</div>
        </div>
        <div class="tgme_widget_message_poll_votes">1,234 votes</div>
      </div>
      <a class="tgme_widget_message_link_preview" href="https://example.com/post">
        <div class="link_preview_site_name">Example</div>
        <div class="link_preview_title">Release Notes</div>
        <div class="link_preview_description">Summary text</div>
        <i class="link_preview_image" style="background-image:url('https://cdn4.telesco.pe/file/lp.jpg')"></i>
      </a>
      <span class="tgme_widget_message_date"><time datetime="2026-12-18T12:00:00+00:00"></time></span>
    </div>
  </div>

  <div class="tgme_widget_message_wrap">
    <div class="tgme_widget_message" data-post="techchan/103">
      <div class="tgme_widget_message_text">Big video preview only</div>
      <a class="tgme_widget_message_video_player" href="https://t.me/techchan/103">
        <i class="tgme_widget_message_video_thumb" style="background-image:url('https://cdn4.telesco.pe/file/bigthumb.jpg')"></i>
        <div class="message_media_not_supported"><div class="message_media_not_supported_label">Too big</div></div>
      </a>
      <span class="tgme_widget_message_date"><time datetime="2026-12-19T08:00:00+00:00"></time></span>
    </div>
  </div>

  <a class="tme_messages_more" data-before="101" href="/s/techchan?before=101"></a>
</body>
</html>
"""


def test_parse_rich_telegram_channel_html_and_xss_safety() -> None:
    meta, items, cursor = TG.parse_telegram_channel_html(_RICH_CHANNEL_HTML, "techchan")
    assert meta["title"] == "Tech Channel"
    assert meta["subscribers"] == "42.1K"
    assert meta["avatar_url"].endswith("avatar.jpg")
    assert cursor == 101

    # Service message 100 skipped by default; sorted strictly newest-first (103, 102, 101)
    assert [it.canonical_url.rsplit("/", 1)[-1] for it in items] == ["103", "102", "101"]

    # Post 103: unsupported big video keeps thumbnail & clean link, no broken <video>
    it103 = items[0]
    assert it103.image_url.endswith("bigthumb.jpg")
    assert "<video" not in it103.content_html
    assert "Telegram 查看完整版" in it103.content_html

    # Post 102: video MP4 enclosure, document, poll, link preview
    it102 = items[1]
    assert it102.enclosure_url.endswith("demo.mp4") and it102.enclosure_type == "video/mp4"
    assert it102.image_url.endswith("vthumb.jpg")
    assert "report.pdf" in it102.content_html and "2.4 MB" in it102.content_html
    assert "Best feature?" in it102.content_html and "Albums (72%)" in it102.content_html and "1,234 votes" in it102.content_html
    assert "Release Notes" in it102.content_html

    # Post 101: forward, reply, album, emoji preserved, hashtags, strict XSS cleanup
    it101 = items[2]
    assert it101.title.startswith("↪")
    assert "转发自" in it101.content_html and "Origin News" in it101.content_html
    assert "<blockquote" in it101.content_html and "Alice" in it101.content_html
    assert "p1.jpg" in it101.content_html and "p2.jpg" in it101.content_html
    assert "javascript:" not in it101.content_html.lower()
    assert "<script" not in it101.content_html.lower()
    assert "onclick=" not in it101.content_html.lower()
    assert "https://t.me/techchan/50" in it101.content_html
    assert "🚀" in it101.content_text and "background-image" not in it101.content_html
    assert it101.categories == ["AI", "Release"]
    assert "12.3K" in it101.content_html

    # Filters: exclude_forwarded + include_service
    _, filtered, _ = TG.parse_telegram_channel_html(_RICH_CHANNEL_HTML, "techchan", exclude_forwarded=True, include_service=True)
    ids = [it.canonical_url.rsplit("/", 1)[-1] for it in filtered]
    assert "101" not in ids and "100" in ids


def test_parse_telegram_embed_html() -> None:
    embed_html = """
    <div class="tgme_widget_message" data-post="durov/394">
      <a class="tgme_widget_message_owner_name">Pavel Durov</a>
      <div class="tgme_widget_message_text">Happy Chinese New Year!</div>
      <span class="tgme_widget_message_date"><time datetime="2025-01-29T10:00:00+00:00"></time></span>
    </div>
    """
    meta, item = TG.parse_telegram_embed_html(embed_html, "durov", "394")
    assert meta["title"] == "Pavel Durov"
    assert item is not None
    assert item.canonical_url == "https://t.me/durov/394"
    assert "Happy Chinese New Year!" in item.title


# ---------------------------------------------------------------------------
# 3. Fetcher: pagination, single post, non-preview diagnosis, bridge failover & breaker
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_fetch_telegram_pagination(monkeypatch: pytest.MonkeyPatch) -> None:
    seen_urls: list[str] = []

    def make_html(ids: list[int], before: int | None) -> str:
        blocks = "".join(
            f'<div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="news/{i}">'
            f'<div class="tgme_widget_message_text">Post #{i}</div>'
            f'<span class="tgme_widget_message_date"><time datetime="2026-12-18T10:{i % 60:02d}:00+00:00"></time></span>'
            f"</div></div>"
            for i in ids
        )
        more = f'<a class="tme_messages_more" data-before="{before}"></a>' if before else ""
        return f'<div class="tgme_channel_info_header_title">News</div>{blocks}{more}'

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        seen_urls.append(url)
        if "before=20" in url:
            return _page(url, html=make_html(list(range(10, 20)), before=10))
        return _page(url, html=make_html(list(range(20, 35)), before=20))

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_fetch)
    res = await TG.fetch_telegram(parse_social_url("https://t.me/news"), _settings(), max_items=25)  # type: ignore[arg-type]
    assert len(res.items) == 25
    assert [it.canonical_url.rsplit("/", 1)[-1] for it in res.items[:3]] == ["34", "33", "32"]
    assert any("before=20" in u for u in seen_urls)
    assert any("翻页 2 页" in n for n in res.notes)


@pytest.mark.asyncio
async def test_fetch_telegram_private_and_bot_hints(monkeypatch: pytest.MonkeyPatch) -> None:
    res_priv = await TG.fetch_telegram(parse_social_url("https://t.me/c/999999/1"), _settings())  # type: ignore[arg-type]
    assert not res_priv.items and "私有频道" in res_priv.error

    async def fake_bot(url: str, **kwargs):  # type: ignore[no-untyped-def]
        return _page(
            url,
            final_url="https://t.me/BotFather",
            html='<div class="tgme_action_button_new">Start Bot</div>',
        )

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_bot)
    res_bot = await TG.fetch_telegram(parse_social_url("https://t.me/BotFather"), _settings())  # type: ignore[arg-type]
    assert not res_bot.items and "机器人" in res_bot.error


@pytest.mark.asyncio
async def test_fetch_telegram_bridge_failover_and_redaction(monkeypatch: pytest.MonkeyPatch) -> None:
    rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel><title>Bridge TG</title>
      <item><title>From Bridge</title><link>https://t.me/mych/77</link><guid>https://t.me/mych/77</guid><description>ok</description></item>
    </channel></rss>"""

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if url.startswith("https://t.me/"):
            return _page(url, status=429)
        if "secret-tg-bridge.internal/s/mych" in url:
            return _page(url, status=404)
        if "secret-tg-bridge.internal/mych/rss" in url:
            return _page(url, html=rss_xml, content_type="application/rss+xml")
        return _page(url, status=404)

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_fetch)
    res = await TG.fetch_telegram(
        parse_social_url("https://t.me/mych"),  # type: ignore[arg-type]
        _settings(),
        headers={"X-Telegram-Bridge-URL": "https://secret-tg-bridge.internal"},
    )
    assert len(res.items) == 1 and res.items[0].title == "From Bridge"
    # Direct t.me 429 should now be in cooldown with redacted diagnostics.
    diag = TG.get_telegram_channel_diagnostics(_settings())
    assert diag["zero_login_ready"] is False
    assert all("secret-tg-bridge" not in k for k in diag["cooldowns"])


@pytest.mark.asyncio
async def test_fetch_telegram_single_post_embed(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        assert "embed=1&mode=tme" in url
        return _page(
            url,
            html=(
                '<div class="tgme_widget_message" data-post="durov/584">'
                '<a class="tgme_widget_message_owner_name">Pavel Durov</a>'
                '<div class="tgme_widget_message_text">Single post ok</div>'
                '<span class="tgme_widget_message_date"><time datetime="2026-12-09T19:30:05+00:00"></time></span>'
                "</div>"
            ),
        )

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_fetch)
    res = await TG.fetch_telegram(parse_social_url("https://t.me/durov/584"), _settings())  # type: ignore[arg-type]
    assert len(res.items) == 1 and "Single post ok" in res.items[0].content_text
    assert res.title == "Pavel Durov / Telegram"


def test_telegram_scoped_cooldown_backoff_and_redaction() -> None:
    a = TG._ck("tg_web", egress="http://user:pass@proxy-a:1080")
    b = TG._ck("tg_web", egress="http://proxy-b:1080")
    assert a != b and "proxy" not in a and "pass" not in a
    assert TG._trip_cooldown(a, 120.0) == 120.0
    assert TG._trip_cooldown(a, 120.0) == 240.0
    assert TG._is_in_cooldown(a) and not TG._is_in_cooldown(b)
    diag = TG.get_telegram_channel_diagnostics(_settings())
    assert diag["zero_login_ready"] is True  # direct egress unaffected
    assert all("proxy-a" not in k for k in diag["cooldowns"])
    TG._note_success(a)
    assert TG._trip_cooldown(a, 120.0) == 120.0


# ---------------------------------------------------------------------------
# 4. Audit regression tests: scheme queries, redirects, false-positive Bot,
#    single-post fallback, filtered-empty pagination, nested reply isolation
# ---------------------------------------------------------------------------


def test_parse_telegram_scheme_query_and_private_variants() -> None:
    t_q = parse_social_url("telegram://durov?q=Apple&media_only=1")
    assert t_q and t_q.target_type == "search" and t_q.target_id == "durov"
    assert t_q.extra == {"q": "Apple", "media_only": "1"}

    t_priv = parse_social_url("telegram://c/123456/7")
    assert t_priv and t_priv.target_type == "private"

    t_tg_q = parse_social_url("tg://resolve?domain=durov&q=TON&exclude_forwarded=1")
    assert t_tg_q and t_tg_q.target_type == "search" and t_tg_q.target_id == "durov"
    assert t_tg_q.extra == {"q": "TON", "exclude_forwarded": "1"}

    t_tg_inv = parse_social_url("tg://join?invite=SecretInvite")
    assert t_tg_inv and t_tg_inv.target_type == "private"


@pytest.mark.asyncio
async def test_audit_nonexistent_channel_bot_word_boundary_and_post_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_redirect(url: str, **kwargs):  # type: ignore[no-untyped-def]
        return _page(url, final_url="https://telegram.org/", html="<html>Telegram</html>")

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_redirect)
    r_missing = await TG.fetch_telegram(parse_social_url("https://t.me/no_such_chan_12345"), _settings())  # type: ignore[arg-type]
    assert not r_missing.items and "未找到 Telegram 公开频道" in r_missing.error

    # Channel whose bio mentions "robotics" / "about" must NOT be misclassified as a Bot.
    msg = TG._diagnose_non_preview_html(
        '<div class="tgme_page_extra">All about robotics · 12K subscribers</div>'
        '<a class="tgme_action_button_new">View in Telegram</a>',
        "https://t.me/robotics_news",
        "robotics_news",
    )
    assert "机器人" not in msg and "网页预览" in msg

    # Explicit "Post not found" in embed returns clear Chinese error without unnecessary fallback.
    async def fake_post_missing(url: str, **kwargs):  # type: ignore[no-untyped-def]
        return _page(url, html='<div class="tgme_widget_message_error">Post not found</div>')

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_post_missing)
    r_pm = await TG.fetch_telegram(parse_social_url("https://t.me/durov/999999999"), _settings())  # type: ignore[arg-type]
    assert not r_pm.items and "未找到 Telegram 消息" in r_pm.error

    # Transient embed error falls back to `t.me/s/{ch}/{id}` and selects the exact post ID.
    TG.clear_telegram_caches()

    async def fake_embed_fallback(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if "embed=1" in url:
            return _page(url, status=502)
        return _page(
            url,
            html=(
                '<div class="tgme_channel_info_header_title">Demo</div>'
                '<div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="demo/41">'
                '<div class="tgme_widget_message_text">Neighbor</div></div></div>'
                '<div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="demo/42">'
                '<div class="tgme_widget_message_text">Exact target</div></div></div>'
            ),
        )

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_embed_fallback)
    r_fb = await TG.fetch_telegram(parse_social_url("https://t.me/demo/42"), _settings())  # type: ignore[arg-type]
    assert len(r_fb.items) == 1 and r_fb.items[0].canonical_url == "https://t.me/demo/42"
    assert "Exact target" in r_fb.items[0].content_text


@pytest.mark.asyncio
async def test_audit_pagination_continues_past_filtered_empty_page(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if "before=20" in url:
            # Page 2: text-only message (filtered out by media_only=1), but has next cursor before=10
            return _page(
                url,
                html=(
                    '<div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="mch/15">'
                    '<div class="tgme_widget_message_text">text only p2</div></div></div>'
                    '<a class="tme_messages_more" data-before="10"></a>'
                ),
            )
        if "before=10" in url:
            # Page 3: contains a photo post!
            return _page(
                url,
                html=(
                    '<div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="mch/5">'
                    '<a class="tgme_widget_message_photo_wrap" style="background-image:url(\'https://cdn4.telesco.pe/file/hit.jpg\')"></a>'
                    '</div></div>'
                ),
            )
        # Page 1: text-only message (filtered out by media_only=1)
        return _page(
            url,
            html=(
                '<div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="mch/25">'
                '<div class="tgme_widget_message_text">text only p1</div></div></div>'
                '<a class="tme_messages_more" data-before="20"></a>'
            ),
        )

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_fetch)
    res = await TG.fetch_telegram(parse_social_url("https://t.me/s/mchan?media_only=1"), _settings())  # type: ignore[arg-type]
    assert len(res.items) == 1 and res.items[0].image_url.endswith("hit.jpg")
    assert any("翻页 3 页" in n for n in res.notes)

    # All pages filtered out -> clear Chinese filter-exhaustion hint.
    TG.clear_telegram_caches()

    async def fake_all_text(url: str, **kwargs):  # type: ignore[no-untyped-def]
        return _page(
            url,
            html=(
                '<div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="mchan/99">'
                '<div class="tgme_widget_message_text">text only</div></div></div>'
            ),
        )

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_all_text)
    res_empty = await TG.fetch_telegram(parse_social_url("https://t.me/s/mchan?media_only=1"), _settings())  # type: ignore[arg-type]
    assert not res_empty.items and "过滤条件排除" in res_empty.error


def test_audit_nested_reply_widgets_do_not_leak() -> None:
    html = """
    <div class="tgme_widget_message_wrap">
      <div class="tgme_widget_message" data-post="iso/1">
        <a class="tgme_widget_message_reply" href="https://t.me/iso/0">
          <span class="tgme_widget_message_author_name">Bob</span>
          <div class="tgme_widget_message_text">Reply context</div>
          <div class="tgme_widget_message_poll"><div class="tgme_widget_message_poll_question">Leaked Poll?</div></div>
          <div class="tgme_widget_message_document_wrap"><div class="tgme_widget_message_document_title">leaked.pdf</div></div>
        </a>
        <div class="tgme_widget_message_text">Clean outer post</div>
        <span class="tgme_widget_message_date"><time datetime="2026-12-19T12:00:00+00:00"></time></span>
      </div>
    </div>
    """
    _, items, _ = TG.parse_telegram_channel_html(html, "iso")
    assert len(items) == 1
    assert "Clean outer post" in items[0].content_html
    assert "Leaked Poll?" not in items[0].content_html
    assert "leaked.pdf" not in items[0].content_html


def test_audit_malformed_data_post_and_oscillating_cursors() -> None:
    html = """
    <div class="tgme_widget_message_wrap">
      <div class="tgme_widget_message" data-post='bad"><script>/7'>
        <div class="tgme_widget_message_text">Safe link</div>
      </div>
    </div>
    """
    _, items, _ = TG.parse_telegram_channel_html(html, "safechan")
    assert len(items) == 1
    assert items[0].canonical_url == "https://t.me/badscript/7"
    assert "<script" not in items[0].content_html.lower()


@pytest.mark.asyncio
async def test_audit_bridge_xml_media_only_and_post_title(monkeypatch: pytest.MonkeyPatch) -> None:
    rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel><title>Bridge TG</title>
      <item><title>Text Only</title><link>https://t.me/mych/1</link><guid>https://t.me/mych/1</guid><description>no media</description></item>
      <item><title>With Video</title><link>https://t.me/mych/2</link><guid>https://t.me/mych/2</guid><enclosure url="https://cdn4.telesco.pe/file/v.mp4" type="video/mp4" length="123"/></item>
    </channel></rss>"""

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if url.startswith("https://t.me/"):
            return _page(url, status=429)
        if url.endswith("/mych/rss"):
            return _page(url, html=rss_xml, content_type="application/rss+xml")
        return _page(url, status=404)

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_fetch)
    res = await TG.fetch_telegram(
        parse_social_url("https://t.me/s/mych?media_only=1"),  # type: ignore[arg-type]
        _settings(),
        headers={"X-Telegram-Bridge-URL": "https://mirror.example.com"},
    )
    assert [it.title for it in res.items] == ["With Video"]
    assert res.title == "@mych / Telegram"


@pytest.mark.asyncio
async def test_audit_no_posts_found_placeholder_in_search(monkeypatch: pytest.MonkeyPatch) -> None:
    empty_search_html = """
    <div class="tgme_channel_info_header_title">Pavel Durov</div>
    <div class="tgme_widget_message_wrap js-widget_message_wrap">
      <div class="tgme_widget_message_centered"><div class="tme_no_messages_found">No posts found</div></div>
    </div>
    """

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        return _page(url, html=empty_search_html)

    monkeypatch.setattr(TG, "fetch_l1_tls", fake_fetch)
    res = await TG.fetch_telegram(parse_social_url("https://t.me/s/durov?q=苹果"), _settings())  # type: ignore[arg-type]
    assert not res.items
    assert "未搜到匹配「苹果」" in res.error
    assert "过滤条件排除" not in res.error
