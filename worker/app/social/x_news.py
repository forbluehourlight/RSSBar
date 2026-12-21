from __future__ import annotations

import asyncio
from collections import OrderedDict
from datetime import datetime, timezone
import hashlib
import html as html_lib
import logging
import re
import time
from typing import Any, Callable, Optional
from urllib.parse import quote, urlparse

import httpx

from app.extractors.adaptive import _normalize_date
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.social.base import SocialFetchResult
from app.social.x_search import (
    _GNEWS_UA,
    _TWITTER_EPOCH_MS,
    _batch_decode_gnews_urls,
    _build_gnews_query,
    _fmt_count,
    _get_decoded_cached,
    _save_decode_cache_if_configured,
    parse_gnews_x_rss,
)

logger = logging.getLogger("rssbar.social.x_news")

_TRENDING_URL_RE = re.compile(r"https?://(?:www\.|mobile\.)?(?:x|twitter)\.com/i/trending/(\d+)")
_META_TAG_RE = re.compile(r"<meta\s+([^>]+?)/?>", re.I)
_ATTR_PAIR_RE = re.compile(r'([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|\'([^\']*)\')')

# Bounded 30-minute metadata cache for enriched `/i/trending/{id}` stories.
_NEWS_META_CACHE: OrderedDict[str, tuple[float, dict[str, str]]] = OrderedDict()
_NEWS_META_MAX = 256
_NEWS_META_TTL_SEC = 1800.0


def clear_x_news_caches() -> None:
    _NEWS_META_CACHE.clear()


def _trending_snowflake_iso(story_id: str) -> tuple[int, str]:
    """Converts a numeric `/i/trending/{id}` Snowflake ID to `(epoch_ms, iso_utc)`."""
    if not story_id or not story_id.isdigit():
        return 0, ""
    try:
        sid = int(story_id)
        if sid <= 0:
            return 0, ""
        ts_ms = (sid >> 22) + _TWITTER_EPOCH_MS
        dt = datetime.fromtimestamp(ts_ms / 1000.0, tz=timezone.utc)
        return ts_ms, dt.isoformat()
    except (OverflowError, OSError, ValueError):
        return 0, ""


def _safe_https_image(url: str) -> str:
    raw = html_lib.unescape((url or "").strip())
    if not raw:
        return ""
    parsed = urlparse(raw)
    if parsed.scheme.lower() not in {"https", "http"}:
        return ""
    host = (parsed.hostname or "").lower()
    if host.endswith("twimg.com") or host in {"x.com", "twitter.com"}:
        return raw
    return raw if parsed.scheme.lower() == "https" else ""


def _safe_trending_url(raw_url: str, story_id: str = "") -> str:
    if raw_url:
        m = _TRENDING_URL_RE.search(raw_url)
        if m:
            return f"https://x.com/i/trending/{m.group(1)}"
        parsed = urlparse(raw_url)
        host = (parsed.hostname or "").lower()
        if parsed.scheme.lower() == "https" and (
            host in {"x.com", "www.x.com", "twitter.com", "www.twitter.com"}
            or (host == "news.google.com" and parsed.path.startswith("/rss/articles/"))
        ):
            return raw_url.strip()
    if story_id and story_id.isdigit():
        return f"https://x.com/i/trending/{story_id}"
    return "https://x.com/explore/tabs/news"


def _fmt_post_count(raw: Any) -> str:
    if raw is None or raw == "":
        return ""
    s = str(raw).strip()
    if not s:
        return ""
    if s.isdigit():
        n = int(s)
        return f"{_fmt_count(n)} posts" if n > 0 else ""
    return s


def _build_news_item(
    *,
    story_id: str = "",
    headline: str,
    summary: str = "",
    category: str = "",
    post_count: str = "",
    image_url: str = "",
    canonical_url: str = "",
    published_at: str = "",
    keywords: Optional[list[str]] = None,
    source_note: str = "",
) -> Optional[WorkerItem]:
    clean_title = html_lib.unescape((headline or "").strip())
    if not clean_title:
        return None
    clean_summary = html_lib.unescape((summary or "").strip())
    clean_cat = html_lib.unescape((category or "").strip())
    clean_posts = html_lib.unescape(_fmt_post_count(post_count))
    clean_img = _safe_https_image(image_url)
    link = _safe_trending_url(canonical_url, story_id=story_id)
    if story_id and story_id.isdigit():
        guid = f"https://x.com/i/trending/{story_id}"
    elif link.startswith("https://x.com/i/trending/"):
        guid = link
    else:
        digest = hashlib.sha256(clean_title.lower().encode("utf-8", "ignore")).hexdigest()[:16]
        guid = f"https://x.com/i/news/{digest}"

    meta_bits = [b for b in (clean_cat, clean_posts) if b]
    author = "X Today's News" + (f" · {clean_cat}" if clean_cat else "")
    html_parts: list[str] = []
    if clean_img:
        html_parts.append(
            f'<p><img src="{html_lib.escape(clean_img, quote=True)}" alt="{html_lib.escape(clean_title, quote=True)}" /></p>'
        )
    if clean_summary:
        html_parts.append(f"<p>{html_lib.escape(clean_summary)}</p>")
    else:
        html_parts.append(f"<p>{html_lib.escape(clean_title)}</p>")
    if meta_bits or source_note:
        line = " · ".join(meta_bits + ([source_note] if source_note else []))
        html_parts.append(f'<p style="opacity:0.65;font-size:12px;">{html_lib.escape(line)}</p>')
    html_parts.append(
        f'<p><a href="{html_lib.escape(link, quote=True)}" target="_blank" rel="noopener noreferrer">在 X 查看 Today\'s News 详情</a></p>'
    )

    cats = ["today-news"]
    if clean_cat and clean_cat.lower() != "today-news":
        cats.append(clean_cat[:32])
    if keywords:
        for kw in keywords[:3]:
            k = str(kw or "").strip()[:32]
            if k and k not in cats:
                cats.append(k)

    title_out = clean_title
    if clean_posts and len(clean_title) <= 120:
        title_out = f"{clean_title} ({clean_posts})"

    plain_summary = clean_summary or (" · ".join(meta_bits) if meta_bits else clean_title)
    return WorkerItem(
        guid=guid,
        canonical_url=link,
        title=title_out,
        author=author,
        summary=plain_summary,
        content_html="\n".join(html_parts),
        content_text=(f"{clean_title}\n\n{clean_summary}".strip() if clean_summary else clean_title),
        image_url=clean_img,
        categories=cats,
        published_at=published_at or "",
    )


def parse_trending_story_meta(html_text: str) -> dict[str, str]:
    """Parses Open Graph / Twitter Card metadata from an `x.com/i/trending/{id}` HTML response."""
    if not html_text:
        return {}
    props: dict[str, str] = {}
    for m in _META_TAG_RE.finditer(html_text):
        attrs: dict[str, str] = {}
        for am in _ATTR_PAIR_RE.finditer(m.group(1)):
            key = am.group(1).lower()
            val = am.group(2) if am.group(2) is not None else am.group(3)
            attrs[key] = html_lib.unescape(val or "").strip()
        k = (attrs.get("property") or attrs.get("name") or "").lower()
        v = attrs.get("content") or ""
        if k and v and k not in props:
            props[k] = v

    out: dict[str, str] = {}
    if props.get("og:title") or props.get("twitter:title"):
        out["title"] = props.get("og:title") or props.get("twitter:title") or ""
    if props.get("og:description") or props.get("description") or props.get("twitter:description"):
        out["summary"] = props.get("og:description") or props.get("description") or props.get("twitter:description") or ""
    if props.get("og:image") or props.get("twitter:image"):
        out["image_url"] = _safe_https_image(props.get("og:image") or props.get("twitter:image") or "")
    if props.get("article:published_time"):
        out["published_at"] = _normalize_date(props["article:published_time"])
    lbl2 = (props.get("twitter:label2") or "").lower()
    if "post" in lbl2 and props.get("twitter:data2"):
        out["post_count"] = props["twitter:data2"]
    return out


# ==============================================================================
# Channel 1: Official X API v2 `GET /2/news/search`
# ==============================================================================


def parse_x_api_v2_news(payload: Any, query: str = "", max_items: int = 25) -> list[WorkerItem]:
    if not isinstance(payload, dict):
        return []
    raw_rows = payload.get("data")
    if isinstance(raw_rows, dict):
        rows = [raw_rows]
    elif isinstance(raw_rows, list):
        rows = raw_rows
    else:
        return []
    q_low = (query or "").strip().lower()
    items: list[WorkerItem] = []
    seen: set[str] = set()
    for row in rows:
        if not isinstance(row, dict):
            continue
        sid = str(row.get("id") or "").strip()
        headline = str(row.get("name") or row.get("title") or "").strip()
        if not headline:
            continue
        dedup_key = sid or headline.lower()
        if dedup_key in seen:
            continue
        seen.add(dedup_key)
        summary = str(row.get("summary") or row.get("hook") or "").strip()
        category = str(row.get("category") or "").strip()
        kws_raw = row.get("keywords")
        kws = [str(x).strip() for x in kws_raw if isinstance(x, str)] if isinstance(kws_raw, list) else []
        if q_low and q_low not in f"{headline} {summary} {category} {' '.join(kws)}".lower():
            continue
        pub = _normalize_date(str(row.get("updated_at") or ""))
        if not pub and sid.isdigit():
            _, pub = _trending_snowflake_iso(sid)
        post_cnt = ""
        contexts = row.get("contexts")
        if isinstance(contexts, dict):
            post_cnt = str(contexts.get("post_count") or "")
        item = _build_news_item(
            story_id=sid,
            headline=headline,
            summary=summary,
            category=category,
            post_count=post_cnt,
            canonical_url=f"https://x.com/i/trending/{sid}" if sid.isdigit() else "",
            published_at=pub,
            keywords=kws,
            source_note="官方 API v2",
        )
        if item:
            items.append(item)
        if len(items) >= max_items:
            break
    return items


# ==============================================================================
# Channel 2: Authenticated BYOC GraphQL `ExploreSidebar` / `ExplorePage`
# ==============================================================================


def _extract_image_from_node(node: dict[str, Any]) -> str:
    for key in ("image_url", "thumbnail_url", "cover_url", "media_url_https"):
        v = node.get(key)
        if isinstance(v, str) and v.startswith("http"):
            return v
    for key in ("thumbnail_image", "image", "cover_media", "media"):
        sub = node.get(key)
        if isinstance(sub, dict):
            u = sub.get("url") or sub.get("original_img_url") or sub.get("media_url_https")
            if isinstance(u, str) and u.startswith("http"):
                return u
            variants = sub.get("variants")
            if isinstance(variants, list):
                for var in variants:
                    if isinstance(var, dict) and isinstance(var.get("url"), str) and var["url"].startswith("http"):
                        return var["url"]
    return ""


def _extract_url_from_node(node: dict[str, Any]) -> str:
    for key in ("url", "landing_url", "canonical_url"):
        val = node.get(key)
        if isinstance(val, str) and "/i/trending/" in val:
            return val
        if isinstance(val, dict):
            u = val.get("url")
            if isinstance(u, str) and "/i/trending/" in u:
                return u
    tu = node.get("trend_url")
    if isinstance(tu, dict):
        u = tu.get("url")
        if isinstance(u, str):
            return u
    return ""


def _extract_post_count_from_text(text: str) -> str:
    if not text:
        return ""
    m = re.search(r"([\d.,]+[KMBkmb]?)\s*(?:posts|tweets|条帖子|則貼文)", text, re.I)
    return f"{m.group(1).upper()} posts" if m else ""


def parse_x_graphql_news(payload: Any, query: str = "", max_items: int = 25) -> list[WorkerItem]:
    """
    Defensively extracts X "Today's news" stories from `ExploreSidebar` / `ExplorePage` GraphQL payloads.
    Handles both `NewsItem`/`news_sidebar` modules and `TimelineTrend` / `ai_trend` entries pointing at `/i/trending/{id}`.
    """
    if not isinstance(payload, (dict, list)):
        return []
    q_low = (query or "").strip().lower()
    items: list[WorkerItem] = []
    seen_ids: set[str] = set()
    seen_titles: set[str] = set()

    def maybe_emit(candidate: dict[str, Any], *, is_news_module: bool = False) -> None:
        if len(items) >= max_items:
            return
        raw_url = _extract_url_from_node(candidate)
        m_url = _TRENDING_URL_RE.search(raw_url)
        raw_id = str(candidate.get("rest_id") or candidate.get("id") or "")
        sid = m_url.group(1) if m_url else (raw_id if raw_id.isdigit() and len(raw_id) >= 15 else "")

        # Require either explicit news-module context or a real `/i/trending/{id}` story URL
        # so plain hashtag trends aren't mixed into Today's News.
        headline = ""
        for k in ("headline", "title", "name"):
            v = candidate.get(k)
            if isinstance(v, str) and v.strip():
                headline = v.strip()
                break
        if not headline or headline.startswith("#") and not is_news_module and not m_url:
            return
        if not is_news_module and not m_url and not candidate.get("ai_trend") and candidate.get("type") != "NewsItem":
            return

        dedup_t = headline.lower()
        if (sid and sid in seen_ids) or dedup_t in seen_titles:
            return

        summary = str(candidate.get("summary") or candidate.get("description") or candidate.get("hook") or "").strip()
        meta = candidate.get("trend_metadata") if isinstance(candidate.get("trend_metadata"), dict) else {}
        social_ctx = candidate.get("social_context") if isinstance(candidate.get("social_context"), dict) else {}
        ctx_text = (
            str(candidate.get("socialContext") or "")
            or str(social_ctx.get("text") or "")
            or str(meta.get("meta_description") or "")
        ).strip()
        category = str(candidate.get("category") or meta.get("domain_context") or candidate.get("domainContext") or "").strip()
        category = re.sub(r"\s*·\s*Trending.*$", "", category, flags=re.I).strip()
        post_count = _fmt_post_count(candidate.get("post_count") or _extract_post_count_from_text(ctx_text))
        image_url = _extract_image_from_node(candidate)

        if q_low and q_low not in f"{headline} {summary} {category}".lower():
            return

        pub = _normalize_date(str(candidate.get("updated_at") or candidate.get("created_at") or candidate.get("timestamp") or ""))
        if not pub and sid:
            _, pub = _trending_snowflake_iso(sid)

        item = _build_news_item(
            story_id=sid,
            headline=headline,
            summary=summary,
            category=category,
            post_count=post_count,
            image_url=image_url,
            canonical_url=raw_url,
            published_at=pub,
        )
        if item:
            if sid:
                seen_ids.add(sid)
            seen_titles.add(dedup_t)
            items.append(item)

    def walk(node: Any, in_news: bool = False) -> None:
        if len(items) >= max_items:
            return
        if isinstance(node, dict):
            typ = str(node.get("__typename") or node.get("type") or node.get("itemType") or "")
            entry_id = str(node.get("entryId") or node.get("id") or "")
            node_in_news = in_news or ("news_sidebar" in entry_id.lower()) or (typ in {"NewsItem", "TimelineNews"})

            # Format A: `content: { title, category, post_count, url }` (ExploreSidebar NewsItem wrapper)
            if typ == "NewsItem" and isinstance(node.get("content"), dict):
                merged = {**node, **node["content"]}
                maybe_emit(merged, is_news_module=True)
                return

            # Format B: `TimelineTrend` with `trend_url` / `trend_metadata` / `ai_trend`
            if typ in {"TimelineTrend", "TimelineNews"} or isinstance(node.get("trend_metadata"), dict) or isinstance(node.get("ai_trend"), dict):
                if isinstance(node.get("ai_trend"), dict):
                    maybe_emit({**node, **node["ai_trend"]}, is_news_module=True)
                else:
                    maybe_emit(node, is_news_module=node_in_news)

            # Format C: direct news entry dict with `headline` or `/i/trending/{id}` url
            elif node_in_news and (node.get("headline") or node.get("title")):
                maybe_emit(node, is_news_module=True)
            elif node.get("url") and isinstance(node["url"], str) and "/i/trending/" in node["url"]:
                maybe_emit(node, is_news_module=node_in_news)

            for v in node.values():
                if isinstance(v, (dict, list)):
                    walk(v, in_news=node_in_news)
        elif isinstance(node, list):
            for el in node:
                walk(el, in_news=in_news)

    walk(payload, in_news=False)
    return items


# ==============================================================================
# Channel 3: Zero-Cookie Today's News (`site:x.com/i/trending` + Fbv4je batch decode)
# ==============================================================================


async def _enrich_story_meta_honest(
    story_id: str,
    proxy_url: str,
    *,
    is_cooldown_fn: Callable[[str], bool],
    trip_cooldown_fn: Callable[..., float],
    ck_fn: Callable[..., str],
) -> dict[str, str]:
    """
    Opportunistically fetches `https://x.com/i/trending/{id}` using RSSBar's normal client request
    (NO bot-identity spoofing). If X returns `isSsrDisabled`, parks enrichment for 30 minutes per egress.
    """
    now = time.monotonic()
    hit = _NEWS_META_CACHE.get(story_id)
    if hit and now - hit[0] <= _NEWS_META_TTL_SEC:
        _NEWS_META_CACHE.move_to_end(story_id)
        return hit[1]

    ck = ck_fn("x_news_ssr", egress=proxy_url)
    if is_cooldown_fn(ck):
        return {}
    url = f"https://x.com/i/trending/{story_id}"
    try:
        page = await fetch_l1_tls(url, proxy_url=proxy_url, timeout=8.0)
    except Exception as exc:
        logger.debug("x_news_ssr fetch failed for %s: %s", story_id, exc)
        return {}
    html_text = page.html or ""
    if "isSsrDisabled" in html_text:
        trip_cooldown_fn(ck, 1800.0, escalate=False)
        return {}
    if page.status_code == 429:
        trip_cooldown_fn(ck, 180.0, escalate=False)
        return {}
    if page.status_code != 200 or not html_text:
        return {}
    meta = parse_trending_story_meta(html_text)
    if meta:
        _NEWS_META_CACHE[story_id] = (now, meta)
        _NEWS_META_CACHE.move_to_end(story_id)
        while len(_NEWS_META_CACHE) > _NEWS_META_MAX:
            _NEWS_META_CACHE.popitem(last=False)
    return meta


def _window_to_max_age_hours(window: str) -> int:
    return {"1h": 6, "1d": 48, "3d": 120, "7d": 216, "30d": 840}.get(window, 120)


async def fetch_x_news_zero_cookie(
    query: str = "",
    *,
    proxy_url: str = "",
    max_items: int = 25,
    window: str = "3d",
    lang: str = "auto",
    story_id: str = "",
    is_cooldown_fn: Callable[[str], bool],
    trip_cooldown_fn: Callable[..., float],
    note_success_fn: Callable[[str], None],
    ck_fn: Callable[..., str],
) -> SocialFetchResult:
    """
    Zero-Cookie, Zero-API, Zero-Ban-Risk X "Today's news" engine:
    - Single story URL (`x.com/i/trending/{id}`): fetches story metadata when SSR is enabled.
    - News feed (`x.com/i/news`, optional topic keyword `query`):
      1. Google News RSS discovery (`site:x.com/i/trending [keyword] when:{window}`)
      2. Batched `Fbv4je` RPC decode to canonical `https://x.com/i/trending/{snowflake_id}`
      3. Snowflake-ID dedup & recycled-topic staleness guard
      4. Opportunistic honest SSR metadata enrichment (auto-parks 30m if `isSsrDisabled`)
    """
    eff_window = window if window in {"1h", "1d", "3d", "7d", "30d"} else "3d"
    eff_lang = lang if lang in {"auto", "zh", "en", "ja", "ko"} else "auto"
    eff_max = max(1, min(int(max_items or 25), 50))
    clean_q = (query or "").strip()

    # Fast path: single Today's News story ID (`https://x.com/i/trending/{id}`)
    if story_id and story_id.isdigit():
        _, sf_iso = _trending_snowflake_iso(story_id)
        meta = await _enrich_story_meta_honest(
            story_id,
            proxy_url,
            is_cooldown_fn=is_cooldown_fn,
            trip_cooldown_fn=trip_cooldown_fn,
            ck_fn=ck_fn,
        )
        headline = meta.get("title") or f"X Today's News #{story_id}"
        item = _build_news_item(
            story_id=story_id,
            headline=headline,
            summary=meta.get("summary") or "",
            post_count=meta.get("post_count") or "",
            image_url=meta.get("image_url") or "",
            canonical_url=f"https://x.com/i/trending/{story_id}",
            published_at=meta.get("published_at") or sf_iso,
            source_note="单条详情" if meta else "免登录链接（当前出口 SSR 已关闭）",
        )
        if item:
            return SocialFetchResult(
                platform="x",
                level_used="L1",
                title=f"{headline} / X Today's News",
                description="X Today's News 单条话题",
                site_url=f"https://x.com/i/trending/{story_id}",
                items=[item],
                notes=["已解析单条 Today's News 话题详情" if meta else "当前出口 X SSR 已关闭，已保留原话题链接与 Snowflake 时间"],
            )

    ck = ck_fn("x_gnews_search", egress=proxy_url)
    if is_cooldown_fn(ck):
        return SocialFetchResult(platform="x", error="zero-login news index currently in cooldown")

    raw_q = f"site:x.com/i/trending {clean_q}".strip() if clean_q else "site:x.com/i/trending"
    g_query, hl, gl, ceid = _build_gnews_query(raw_q, eff_window, eff_lang)
    rss_url = f"https://news.google.com/rss/search?q={quote(g_query)}&hl={hl}&gl={gl}&ceid={ceid}"

    try:
        page = await fetch_l1_tls(
            rss_url,
            headers={"Accept": "application/rss+xml,application/xml;q=0.9,*/*;q=0.8"},
            proxy_url=proxy_url,
            timeout=10.0,
        )
    except Exception as exc:
        trip_cooldown_fn(ck, 60.0)
        return SocialFetchResult(platform="x", error=f"GNews Today's News error: {str(exc)[:140]}")

    if page.status_code == 429:
        trip_cooldown_fn(ck, 180.0)
        return SocialFetchResult(platform="x", error="GNews Today's News HTTP 429 rate-limited")
    if page.status_code >= 500:
        trip_cooldown_fn(ck, 90.0)
        return SocialFetchResult(platform="x", error=f"GNews Today's News HTTP {page.status_code}")
    if page.status_code >= 400 or not page.html:
        return SocialFetchResult(platform="x", error=f"GNews Today's News HTTP {page.status_code}")

    candidates = parse_gnews_x_rss(page.html)
    if not candidates:
        return SocialFetchResult(
            platform="x",
            error="暂未在公开索引中找到匹配的 Today's News（可尝试放宽时间范围至 7d 或留空关键词）",
        )
    note_success_fn(ck)

    # Filter out negative-cached non-trending links and sort newest first!
    live_cands: list[dict[str, str]] = []
    for c in candidates:
        cached = _get_decoded_cached(c["article_id"])
        if cached == "":
            continue
        if cached and not _TRENDING_URL_RE.search(cached):
            continue
        live_cands.append(c)
    if not live_cands:
        return SocialFetchResult(platform="x", error="暂未筛出有效的 X Today's News 话题链接")
    live_cands.sort(key=lambda c: c.get("published_at") or "", reverse=True)

    decode_limit = min(max(eff_max, 12), 24)
    selected = live_cands[:decode_limit]
    cache_hits = sum(1 for c in selected if _get_decoded_cached(c["article_id"]) is not None)

    decode_ck = ck_fn("x_gnews_decode", egress=proxy_url)
    decode_cooling = is_cooldown_fn(decode_ck)
    t_dec = time.monotonic()
    decoded_urls: list[str] = [""] * len(selected)
    decode_429 = False
    client_kwargs: dict[str, Any] = {
        "timeout": 8.0,
        "headers": {"User-Agent": _GNEWS_UA},
        "trust_env": False,
    }
    if proxy_url:
        client_kwargs["proxy"] = proxy_url
    try:
        async with httpx.AsyncClient(**client_kwargs) as client:
            decoded_urls, decode_429 = await asyncio.wait_for(
                _batch_decode_gnews_urls(client, selected, skip_network=decode_cooling),
                timeout=13.0,
            )
    except asyncio.TimeoutError:
        logger.debug("Today's News batch decode deadline reached; proceeding with partial results")
    decode_ms = int((time.monotonic() - t_dec) * 1000)
    if decode_429:
        trip_cooldown_fn(decode_ck, 120.0, escalate=False)
    elif not decode_cooling and any(decoded_urls):
        note_success_fn(decode_ck)
    _save_decode_cache_if_configured()

    # Collect decoded `/i/trending/{id}` stories and opportunistically enrich via honest SSR.
    decoded_stories: list[tuple[int, str, dict[str, str]]] = []  # (idx, story_id, cand)
    seen_sids: set[str] = set()
    for i, cand in enumerate(selected):
        m = _TRENDING_URL_RE.search(decoded_urls[i] or "")
        if not m:
            continue
        sid = m.group(1)
        if sid in seen_sids:
            continue
        seen_sids.add(sid)
        decoded_stories.append((i, sid, cand))

    meta_map: dict[str, dict[str, str]] = {}
    ssr_ck = ck_fn("x_news_ssr", egress=proxy_url)
    if decoded_stories and not is_cooldown_fn(ssr_ck):
        sem = asyncio.Semaphore(3)
        targets = decoded_stories[: min(len(decoded_stories), 10)]

        async def run_enrich(sid: str) -> None:
            async with sem:
                if is_cooldown_fn(ssr_ck):
                    return
                m_info = await _enrich_story_meta_honest(
                    sid,
                    proxy_url,
                    is_cooldown_fn=is_cooldown_fn,
                    trip_cooldown_fn=trip_cooldown_fn,
                    ck_fn=ck_fn,
                )
                if m_info:
                    meta_map[sid] = m_info

        try:
            await asyncio.wait_for(
                asyncio.gather(*(run_enrich(sid) for _i, sid, _c in targets), return_exceptions=True),
                timeout=8.0,
            )
        except asyncio.TimeoutError:
            logger.debug("Today's News SSR enrichment deadline reached")

    now_ms = int(time.time() * 1000)
    max_age_ms = _window_to_max_age_hours(eff_window) * 3600 * 1000
    fresh_rows: list[tuple[int, WorkerItem]] = []
    stale_rows: list[tuple[int, WorkerItem]] = []
    seen_titles: set[str] = set()

    for _i, sid, cand in decoded_stories:
        meta = meta_map.get(sid, {})
        headline = meta.get("title") or cand["title"]
        tkey = headline.lower().strip()
        if tkey in seen_titles:
            continue
        seen_titles.add(tkey)
        sf_ms, sf_iso = _trending_snowflake_iso(sid)
        pub = meta.get("published_at") or cand.get("published_at") or sf_iso
        item = _build_news_item(
            story_id=sid,
            headline=headline,
            summary=meta.get("summary") or "",
            post_count=meta.get("post_count") or "",
            image_url=meta.get("image_url") or "",
            canonical_url=f"https://x.com/i/trending/{sid}",
            published_at=pub,
            source_note="X 原生摘要" if meta.get("summary") else "免登录索引",
        )
        if not item:
            continue
        # Guard against Google News re-crawling year-old evergreen `/i/trending/{id}` pages.
        is_stale = sf_ms > 0 and (now_ms - sf_ms > max_age_ms)
        sort_ts = sf_ms if sf_ms > 0 else 0
        if is_stale:
            stale_rows.append((sort_ts, item))
        else:
            fresh_rows.append((sort_ts, item))

    fallback_used = 0
    if not fresh_rows and not stale_rows:
        for cand in selected[: min(eff_max, 12)]:
            tkey = cand["title"].lower().strip()
            if tkey in seen_titles:
                continue
            seen_titles.add(tkey)
            item = _build_news_item(
                headline=cand["title"],
                canonical_url=cand["link"],
                published_at=cand.get("published_at") or "",
                source_note="索引预览（解码冷却中）" if (decode_429 or decode_cooling) else "索引预览",
            )
            if item:
                fallback_used += 1
                fresh_rows.append((0, item))

    if not fresh_rows and not stale_rows:
        return SocialFetchResult(platform="x", error="暂未解析出有效的 X Today's News 话题")

    fresh_rows.sort(key=lambda pair: pair[0], reverse=True)
    stale_rows.sort(key=lambda pair: pair[0], reverse=True)
    # Prefer genuinely fresh Snowflake stories; include stale ones only if fewer than 3 fresh hits exist.
    combined = fresh_rows if len(fresh_rows) >= 3 or not stale_rows else (fresh_rows + stale_rows)
    items = [it for _ts, it in combined[:eff_max]]
    enriched_cnt = len(meta_map)
    clipped_stale = len(stale_rows) if len(fresh_rows) >= 3 else 0

    title = f"X Today's News · {clean_q}" if clean_q else "X Today's News"
    notes = [
        f"通过免登录 Today's News 通道获取 {len(items)} 条（窗口 {eff_window}"
        + (f" · 原生摘要 {enriched_cnt} 条" if enriched_cnt else "")
        + (f" · 过滤陈旧旧闻 {clipped_stale} 条" if clipped_stale else "")
        + (f" · 降级预览 {fallback_used} 条" if fallback_used else "")
        + (f" · 缓存命中 {cache_hits}/{len(selected)}" if cache_hits else "")
        + (f" · 解码 {decode_ms}ms" if decode_ms > 0 else "")
        + (" · 解码限流已降级" if (decode_429 or decode_cooling) else "")
        + "）"
    ]
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=title,
        description="免 Cookie / 免 API 获取 X Today's News 热点新闻（配置官方 API v2 或 Cookie 可解锁完整分类/热度/配图）",
        site_url="https://x.com/explore/tabs/news" + (f"?q={quote(clean_q)}" if clean_q else ""),
        items=items,
        notes=notes,
    )
