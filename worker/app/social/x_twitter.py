from __future__ import annotations

import logging
import os
import re
from html import escape
from typing import Any, Optional

from app.config import Settings
from app.extractors.adaptive import _extract_native_feed_xml, _normalize_date
from app.extractors.jsonpath import extract_embedded_json_sources
from app.fetchers.browser import BrowserPool
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.social.base import SocialFetchResult, SocialTarget, parse_cookie_header

logger = logging.getLogger("rssbar.social.x")


async def fetch_x(
    target: SocialTarget,
    settings: Settings,
    pool: BrowserPool,
    *,
    cookies: str = "",
    headers: Optional[dict[str, str]] = None,
    proxy_url: str = "",
    max_items: int = 25,
) -> SocialFetchResult:
    """
    Multi-Channel Resilient X (Twitter) Adapter:
    1. Official X API v2 (if X_BEARER_TOKEN env or Bearer header is configured)
    2. Third-party Data API / Self-hosted Nitter/RSS-Bridge (if TWITTERAPI_IO_KEY or X_BRIDGE_BASE_URL is configured)
    3. Public Syndication Timeline Embed (__NEXT_DATA__ JSON, works with optional BYOC cookies)
    4. L3 Stealth Browser XHR Interception of GraphQL `UserTweets` (when BROWSER_ENABLED=true + BYOC cookies)
    """
    handle = target.target_id.lstrip("@")
    eff_proxy = proxy_url or settings.default_proxy
    custom_headers = dict(headers or {})
    notes: list[str] = []

    # Channel 1: Official X API v2 Bearer Token
    bearer = custom_headers.get("X-Bearer-Token") or os.getenv("X_BEARER_TOKEN", "").strip()
    if bearer:
        res = await _try_official_api_v2(handle, bearer, eff_proxy, max_items)
        if res.items:
            return res
        notes.append(f"X API v2 skipped/failed: {res.error}")

    # Channel 2a: Third-party TwitterAPI.io (affordable managed gateway)
    tapi_key = custom_headers.get("X-API-Key") or os.getenv("TWITTERAPI_IO_KEY", "").strip()
    if tapi_key:
        res = await _try_twitterapi_io(handle, tapi_key, eff_proxy, max_items)
        if res.items:
            return res
        notes.append(f"TwitterAPI.io skipped/failed: {res.error}")

    # Channel 2b: Self-hosted / Custom Nitter or RSS Bridge URL (e.g. https://nitter.example.com)
    bridge_base = os.getenv("X_BRIDGE_BASE_URL", "").strip().rstrip("/")
    if bridge_base:
        res = await _try_nitter_bridge(handle, bridge_base, eff_proxy, max_items)
        if res.items:
            return res
        notes.append(f"X bridge ({bridge_base}) skipped/failed: {res.error}")

    # Channel 3: X Public Syndication Timeline Embed (__NEXT_DATA__)
    syn_res = await _try_syndication_timeline(handle, cookies, eff_proxy, max_items)
    if syn_res.items:
        syn_res.notes = notes + syn_res.notes
        return syn_res
    notes.append(f"X Syndication: {syn_res.error}")

    # Channel 4: L3 Stealth Browser GraphQL XHR Interception (standard/stealth profile)
    cookie_map = parse_cookie_header(cookies)
    has_byoc = bool(cookie_map.get("auth_token") and cookie_map.get("ct0"))
    if settings.browser_enabled:
        l3_res = await _try_l3_graphql_intercept(handle, cookies, eff_proxy, pool, max_items)
        if l3_res.items:
            l3_res.notes = notes + l3_res.notes
            return l3_res
        notes.append(f"X L3 GraphQL intercept: {l3_res.error}")
        if l3_res.auth_expired:
            return l3_res

    err_msg = (
        f"X (@{handle}) blocked unauthenticated VPS fetch ({'; '.join(notes)}). "
        + (
            "BYOC auth_token/ct0 cookie may be expired — re-sync via Edge Companion Extension."
            if has_byoc
            else "Configure BYOC cookies (Edge Companion Extension) + Tailscale residential exit, or set X_BEARER_TOKEN / X_BRIDGE_BASE_URL, or use L5 Edge Push."
        )
    )
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"@{handle} on X",
        site_url=f"https://x.com/{handle}",
        auth_expired=has_byoc,
        error=err_msg,
        notes=notes,
    )


async def _try_official_api_v2(handle: str, bearer: str, proxy_url: str, max_items: int) -> SocialFetchResult:
    hdrs = {"Authorization": f"Bearer {bearer}", "Accept": "application/json"}
    u_page = await fetch_l1_tls(f"https://api.twitter.com/2/users/by/username/{handle}", headers=hdrs, proxy_url=proxy_url)
    if u_page.status_code == 401:
        return SocialFetchResult(platform="x", auth_expired=True, error="X API v2 401 unauthorized")
    if u_page.status_code >= 400 or not isinstance(u_page.json_data, dict):
        return SocialFetchResult(platform="x", error=f"user lookup HTTP {u_page.status_code}")
    uid = (u_page.json_data.get("data") or {}).get("id")
    display_name = (u_page.json_data.get("data") or {}).get("name") or handle
    if not uid:
        return SocialFetchResult(platform="x", error="user id not found")

    t_url = f"https://api.twitter.com/2/users/{uid}/tweets?max_results={min(max(max_items, 5), 100)}&tweet.fields=created_at,entities,attachments&expansions=attachments.media_keys&media.fields=url,preview_image_url"
    t_page = await fetch_l1_tls(t_url, headers=hdrs, proxy_url=proxy_url)
    if t_page.status_code >= 400 or not isinstance(t_page.json_data, dict):
        return SocialFetchResult(platform="x", error=f"tweets HTTP {t_page.status_code}")

    media_map: dict[str, str] = {}
    for m in (t_page.json_data.get("includes") or {}).get("media") or []:
        mk = m.get("media_key")
        mu = m.get("url") or m.get("preview_image_url")
        if mk and mu:
            media_map[mk] = mu

    items: list[WorkerItem] = []
    for tw in t_page.json_data.get("data") or []:
        tid = str(tw.get("id") or "")
        txt = str(tw.get("text") or "").strip()
        if not tid or not txt:
            continue
        imgs = [media_map[k] for k in (tw.get("attachments") or {}).get("media_keys") or [] if k in media_map]
        items.append(_build_tweet_item(handle, display_name, tid, txt, str(tw.get("created_at") or ""), imgs))
    return SocialFetchResult(
        platform="x",
        level_used="L0",
        title=f"{display_name} (@{handle}) / X",
        site_url=f"https://x.com/{handle}",
        items=items,
        notes=[f"Fetched {len(items)} tweets via official X API v2"],
    )


async def _try_twitterapi_io(handle: str, api_key: str, proxy_url: str, max_items: int) -> SocialFetchResult:
    url = f"https://api.twitterapi.io/twitter/user/last_tweets?userName={handle}"
    page = await fetch_l1_tls(url, headers={"X-API-Key": api_key, "Accept": "application/json"}, proxy_url=proxy_url)
    if page.status_code >= 400 or not isinstance(page.json_data, dict):
        return SocialFetchResult(platform="x", error=f"HTTP {page.status_code}")
    raw_tweets = (page.json_data.get("data") or {}).get("tweets") or page.json_data.get("tweets") or []
    items: list[WorkerItem] = []
    for tw in raw_tweets[:max_items]:
        tid = str(tw.get("id") or "")
        txt = str(tw.get("text") or "").strip()
        author = (tw.get("author") or {}).get("name") or handle
        imgs = [m.get("media_url_https") for m in ((tw.get("extendedEntities") or {}).get("media") or []) if m.get("media_url_https")]
        if tid and txt:
            items.append(_build_tweet_item(handle, author, tid, txt, str(tw.get("createdAt") or ""), imgs))
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"@{handle} / X",
        site_url=f"https://x.com/{handle}",
        items=items,
        notes=[f"Fetched {len(items)} tweets via TwitterAPI.io"],
    )


async def _try_nitter_bridge(handle: str, bridge_base: str, proxy_url: str, max_items: int) -> SocialFetchResult:
    rss_url = f"{bridge_base}/{handle}/rss"
    page = await fetch_l1_tls(rss_url, proxy_url=proxy_url)
    if page.status_code >= 400:
        return SocialFetchResult(platform="x", error=f"bridge HTTP {page.status_code}")
    items = _extract_native_feed_xml(page, rss_url, max_items)
    if not items:
        return SocialFetchResult(platform="x", error="bridge returned 0 items")
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"@{handle} / X",
        site_url=f"https://x.com/{handle}",
        items=items,
        notes=[f"Fetched {len(items)} tweets via X Bridge ({bridge_base})"],
    )


async def _try_syndication_timeline(handle: str, cookies: str, proxy_url: str, max_items: int) -> SocialFetchResult:
    url = f"https://syndication.twitter.com/srv/timeline-profile/screen-name/{handle}"
    page = await fetch_l1_tls(
        url,
        cookies=cookies,
        headers={"Referer": "https://platform.twitter.com/"},
        proxy_url=proxy_url,
    )
    if page.status_code == 429:
        return SocialFetchResult(platform="x", error="HTTP 429 rate-limited on datacenter IP")
    if page.status_code >= 400:
        return SocialFetchResult(platform="x", error=f"HTTP {page.status_code}")

    embedded = extract_embedded_json_sources(page.html)
    next_data = embedded.get("__NEXT_DATA__")
    if not isinstance(next_data, dict):
        return SocialFetchResult(platform="x", error="no __NEXT_DATA__ timeline in syndication response")

    entries = (((next_data.get("props") or {}).get("pageProps") or {}).get("timeline") or {}).get("entries") or []
    items = parse_syndication_entries(entries, handle, max_items)
    if not items:
        return SocialFetchResult(platform="x", error="syndication timeline returned 0 tweets (login gate or empty)")
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"@{handle} / X",
        site_url=f"https://x.com/{handle}",
        items=items,
        notes=[f"Fetched {len(items)} tweets via X Syndication __NEXT_DATA__"],
    )


def parse_syndication_entries(entries: list[dict[str, Any]], handle: str, max_items: int = 25) -> list[WorkerItem]:
    items: list[WorkerItem] = []
    for entry in entries:
        tweet = ((entry.get("content") or {}).get("tweet")) if isinstance(entry, dict) else None
        if not isinstance(tweet, dict):
            continue
        tid = str(tweet.get("id_str") or tweet.get("id") or "")
        text = str(tweet.get("full_text") or tweet.get("text") or "").strip()
        if not tid or not text:
            continue
        user = tweet.get("user") or {}
        screen_name = str(user.get("screen_name") or handle)
        author_name = str(user.get("name") or screen_name)
        imgs: list[str] = []
        for m in (tweet.get("extended_entities") or tweet.get("entities") or {}).get("media") or []:
            mu = m.get("media_url_https") or m.get("media_url")
            if mu:
                imgs.append(str(mu))
        items.append(_build_tweet_item(screen_name, author_name, tid, text, str(tweet.get("created_at") or ""), imgs))
        if len(items) >= max_items:
            break
    return items


async def _try_l3_graphql_intercept(
    handle: str, cookies: str, proxy_url: str, pool: BrowserPool, max_items: int
) -> SocialFetchResult:
    try:
        page = await pool.fetch_l3_stealth(
            f"https://x.com/{handle}",
            cookies=cookies,
            proxy_url=proxy_url,
            xhr_pattern=r"/i/api/graphql/.*/UserTweets",
            wait_selector='article[data-testid="tweet"]',
        )
    except Exception as exc:
        return SocialFetchResult(platform="x", level_used="L3a", error=str(exc))

    if "/i/flow/login" in (page.final_url or ""):
        return SocialFetchResult(
            platform="x",
            level_used=page.level_used,
            auth_expired=True,
            error="SESSION_EXPIRED: X redirected to login flow",
        )

    items: list[WorkerItem] = []
    for xhr in page.xhr_payloads:
        items.extend(parse_x_graphql_usertweets(xhr.get("data"), handle, max_items))
        if len(items) >= max_items:
            break
    return SocialFetchResult(
        platform="x",
        level_used=page.level_used,
        title=f"@{handle} / X",
        site_url=f"https://x.com/{handle}",
        items=items[:max_items],
        error="" if items else "no UserTweets GraphQL response captured",
        notes=[f"Intercepted {len(items)} tweets via L3 XHR GraphQL"] if items else [],
    )


def parse_x_graphql_usertweets(data: Any, handle: str, max_items: int = 25) -> list[WorkerItem]:
    """Recursively extracts tweet_results legacy objects from X's GraphQL UserTweets payload."""
    items: list[WorkerItem] = []
    seen: set[str] = set()

    def walk(node: Any) -> None:
        if len(items) >= max_items:
            return
        if isinstance(node, dict):
            if "tweet_results" in node and isinstance(node["tweet_results"], dict):
                res = node["tweet_results"].get("result") or {}
                if res.get("__typename") == "TweetWithVisibilityResults":
                    res = res.get("tweet") or {}
                legacy = res.get("legacy") or {}
                tid = str(legacy.get("id_str") or res.get("rest_id") or "")
                txt = str(legacy.get("full_text") or "").strip()
                if tid and txt and tid not in seen:
                    seen.add(tid)
                    u_leg = (((res.get("core") or {}).get("user_results") or {}).get("result") or {}).get("legacy") or {}
                    sn = str(u_leg.get("screen_name") or handle)
                    aname = str(u_leg.get("name") or sn)
                    imgs = [
                        str(m.get("media_url_https"))
                        for m in ((legacy.get("extended_entities") or {}).get("media") or [])
                        if m.get("media_url_https")
                    ]
                    items.append(_build_tweet_item(sn, aname, tid, txt, str(legacy.get("created_at") or ""), imgs))
            for v in node.values():
                if isinstance(v, (dict, list)):
                    walk(v)
        elif isinstance(node, list):
            for el in node:
                walk(el)

    walk(data)
    return items


def _build_tweet_item(
    screen_name: str, author_name: str, tweet_id: str, text: str, created_at: str, images: list[str]
) -> WorkerItem:
    clean_title = re.sub(r"\s+", " ", text).strip()
    if len(clean_title) > 90:
        clean_title = clean_title[:87] + "..."
    html_parts = [f"<p>{escape(text).replace(chr(10), '<br/>')}</p>"]
    for img in images:
        html_parts.append(f'<p><img src="{escape(img)}" /></p>')
    link = f"https://x.com/{screen_name}/status/{tweet_id}"
    return WorkerItem(
        guid=link,
        canonical_url=link,
        title=f"{author_name}: {clean_title}",
        author=f"{author_name} (@{screen_name})",
        summary=text,
        content_html="\n".join(html_parts),
        content_text=text,
        image_url=images[0] if images else "",
        published_at=_normalize_date(created_at),
    )
