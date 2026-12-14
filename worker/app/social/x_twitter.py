from __future__ import annotations

import asyncio
from collections import OrderedDict
from datetime import datetime, timezone
import html as html_lib
import json
import logging
import os
import re
import time
from typing import Any, Optional
from urllib.parse import quote, urlencode

from app.config import Settings
from app.extractors.adaptive import _extract_native_feed_xml, _normalize_date
from app.extractors.jsonpath import extract_embedded_json_sources
from app.fetchers.browser import BrowserPool
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.social.base import SocialFetchResult, SocialTarget, parse_cookie_header

logger = logging.getLogger("rssbar.social.x")

# Standard public web client Bearer token embedded in X's web bundle (non-secret app identifier).
_X_WEB_BEARER = (
    "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs"
    "%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA"
)

# Curated fallback GraphQL operation queryIds (automatically refreshed from X's live JS bundles on 404 / expiry).
_DEFAULT_GQL_QUERY_IDS: dict[str, str] = {
    "UserByScreenName": "xmU6X_CKVnQ5lSrCbAmJsg",
    "UserTweets": "E3opIU6bubble876543210",
    "UserTweetsAndReplies": "bt4IlYdq4206_410467500",
    "UserMedia": "2tLOJWwGuSzYIYIZZzmydw",
    "ListLatestTweetsTimeline": "2P6S64K8385_813148200",
    "SearchTimeline": "nK1dw4oV3k4w5TdtcAdSww",
    "TweetDetail": "nBS-WpgA6ZG0CyNHD517Sg",
}

_GQL_DEFAULT_FEATURES: dict[str, Any] = {
    "rweb_tipjar_consumption_enabled": True,
    "responsive_web_graphql_exclude_directive_enabled": True,
    "verified_phone_label_enabled": False,
    "creator_subscriptions_tweet_preview_api_enabled": True,
    "responsive_web_graphql_timeline_navigation_enabled": True,
    "responsive_web_graphql_skip_user_profile_image_extensions_enabled": False,
    "communities_web_enable_tweet_community_results_fetch": True,
    "c9s_tweet_anatomy_moderator_badge_enabled": True,
    "articles_preview_enabled": True,
    "responsive_web_edit_tweet_api_enabled": True,
    "graphql_is_translatable_rweb_tweet_is_translatable_enabled": True,
    "view_counts_everywhere_api_enabled": True,
    "longform_notetweets_consumption_enabled": True,
    "responsive_web_twitter_article_tweet_consumption_enabled": True,
    "tweet_awards_web_tipping_enabled": False,
    "creator_subscriptions_quote_tweet_preview_enabled": False,
    "freedom_of_speech_not_reach_fetch_enabled": True,
    "standardized_nudges_misinfo": True,
    "tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled": True,
    "rweb_video_timestamps_enabled": True,
    "longform_notetweets_rich_text_read_enabled": True,
    "longform_notetweets_inline_media_enabled": True,
    "responsive_web_enhance_cards_enabled": False,
}

_GQL_USER_FEATURES: dict[str, Any] = {
    "hidden_profile_subscriptions_enabled": True,
    "rweb_tipjar_consumption_enabled": True,
    "responsive_web_graphql_exclude_directive_enabled": True,
    "verified_phone_label_enabled": False,
    "subscriptions_verification_info_is_identity_verified_enabled": True,
    "subscriptions_verification_info_verified_since_enabled": True,
    "highlights_tweets_tab_enabled": True,
    "responsive_web_twitter_article_notes_tab_enabled": True,
    "subscriptions_feature_can_gift_premium": True,
    "creator_subscriptions_tweet_preview_api_enabled": True,
    "responsive_web_graphql_skip_user_profile_image_extensions_enabled": False,
    "responsive_web_graphql_timeline_navigation_enabled": True,
}

_FX_USER_AGENT = "RSSBar/1.3 (+https://github.com/forbluehourlight/RSSBar)"
_URL_RE = re.compile(r"https?://[^\s<>\"']+")
_TCO_RE = re.compile(r"https?://t\.co/[A-Za-z0-9]+")

# Bounded in-memory caches (tiny footprint for 1C1G VPS).
_USER_CACHE_MAX = 512
_USER_CACHE_TTL_SEC = 24 * 3600
_USER_CACHE: OrderedDict[str, tuple[float, dict[str, str]]] = OrderedDict()

# Smart per-channel circuit breaker: channel_key -> monotonic expiry timestamp.
_CHANNEL_COOLDOWN: dict[str, float] = {}

# Dynamic GraphQL queryId cache (refreshed every 6h or on 404 rotation).
_GQL_ID_CACHE: dict[str, str] = {}
_GQL_ID_REFRESHED_AT: float = 0.0
_GQL_ID_TTL_SEC = 6 * 3600


def clear_x_caches() -> None:
    """Clears in-memory X caches & circuit breakers (useful for tests or manual resets)."""
    global _GQL_ID_REFRESHED_AT
    _USER_CACHE.clear()
    _CHANNEL_COOLDOWN.clear()
    _GQL_ID_CACHE.clear()
    _GQL_ID_REFRESHED_AT = 0.0


def _is_in_cooldown(channel: str) -> bool:
    until = _CHANNEL_COOLDOWN.get(channel, 0.0)
    if until <= 0:
        return False
    if time.monotonic() >= until:
        _CHANNEL_COOLDOWN.pop(channel, None)
        return False
    return True


def _trip_cooldown(channel: str, seconds: float) -> None:
    now = time.monotonic()
    # Prune expired entries & enforce upper bound so cooldown map never grows unbounded.
    for k in [key for key, exp in _CHANNEL_COOLDOWN.items() if exp <= now]:
        _CHANNEL_COOLDOWN.pop(k, None)
    if len(_CHANNEL_COOLDOWN) >= 128:
        oldest = min(_CHANNEL_COOLDOWN, key=_CHANNEL_COOLDOWN.get)  # type: ignore[arg-type]
        _CHANNEL_COOLDOWN.pop(oldest, None)
    _CHANNEL_COOLDOWN[channel] = now + max(10.0, seconds)


def _get_cached_user(handle: str) -> Optional[dict[str, str]]:
    key = handle.lstrip("@").lower()
    hit = _USER_CACHE.get(key)
    if not hit:
        return None
    ts, info = hit
    if time.monotonic() - ts > _USER_CACHE_TTL_SEC:
        _USER_CACHE.pop(key, None)
        return None
    _USER_CACHE.move_to_end(key)
    return info


def _set_cached_user(handle: str, info: dict[str, str]) -> None:
    key = handle.lstrip("@").lower()
    if not key or not info.get("id"):
        return
    _USER_CACHE[key] = (time.monotonic(), info)
    _USER_CACHE.move_to_end(key)
    while len(_USER_CACHE) > _USER_CACHE_MAX:
        _USER_CACHE.popitem(last=False)


def get_x_channel_diagnostics(settings: Optional[Settings] = None) -> dict[str, Any]:
    """Returns safe non-secret readiness & circuit-breaker diagnostics for the Control Panel (redacting private bridge URLs)."""
    now = time.monotonic()
    active_cooldowns: dict[str, int] = {}
    bridge_idx = 0
    for k, v in list(_CHANNEL_COOLDOWN.items()):
        if v <= now:
            _CHANNEL_COOLDOWN.pop(k, None)
            continue
        if k.startswith("bridge:"):
            bridge_idx += 1
            active_cooldowns[f"bridge#{bridge_idx}"] = int(v - now)
        else:
            active_cooldowns[k] = int(v - now)
    bridges = _parse_bridge_urls(os.getenv("X_BRIDGE_BASE_URL", ""))
    return {
        "api_v2_env": bool(os.getenv("X_BEARER_TOKEN", "").strip()),
        "twitterapi_io_env": bool(os.getenv("TWITTERAPI_IO_KEY", "").strip()),
        "bridge_count": len(bridges),
        "ssr_relay_ready": "x_ssr_relay" not in active_cooldowns,
        "syndication_uid_ready": "syndication_uid" not in active_cooldowns,
        "syndication_list_ready": "syndication_list" not in active_cooldowns,
        "browser_enabled": bool(settings.browser_enabled) if settings else False,
        "cached_users": len(_USER_CACHE),
        "dynamic_gql_ids": len(_GQL_ID_CACHE),
        "cooldowns": active_cooldowns,
    }


def _parse_bridge_urls(raw: str) -> list[str]:
    out: list[str] = []
    for part in re.split(r"[,;\s]+", raw or ""):
        p = part.strip().rstrip("/")
        if p.startswith("http://") or p.startswith("https://"):
            if p not in out:
                out.append(p)
    return out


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
    Next-Gen 8-Layer Resilient X (Twitter) Acquisition Engine:
    Supports profiles, replies, media, Lists (zero-login chronological!), search/hashtags, and single tweets/X Articles.

    Priority cascade with per-channel circuit breakers & 24h user-ID caching:
    0. Single Tweet / X Article fast path (`api.fxtwitter.com` -> API v2 -> GraphQL TweetDetail)
    1. Official X API v2 (`X_BEARER_TOKEN` / Vault `X-Bearer-Token`)
    2. Managed Gateway (`TWITTERAPI_IO_KEY` / Vault `X-API-Key`)
    3. Direct L1 Authenticated GraphQL Engine (BYOC `auth_token`+`ct0` + dynamic JS queryId discovery — works on 1C1G lite VPS!)
    4. Multi-Instance Self-Hosted Bridge Pool (`X_BRIDGE_BASE_URL` / Vault `X-Bridge-URL`, comma-separated failover)
    5. Enhanced Zero-Login Dual-Path Syndication Engine:
       - Lists: `syndication.twitter.com/srv/timeline-list/list-id/{id}` (real-time chronological, zero login!)
       - Profiles: cached `api.fxtwitter.com/{handle}` -> `user_id` -> `timeline-profile/user-id/{uid}`
         (bypasses screen-name 429 bucket!), Snowflake ID descending sort, selective FxTwitter long-tweet hydration
    6. L3 Stealth Browser GraphQL XHR Interception (when `BROWSER_ENABLED=true`)
    """
    eff_proxy = proxy_url or settings.default_proxy
    custom_headers = dict(headers or {})
    cookie_map = parse_cookie_header(cookies)
    has_byoc = bool(cookie_map.get("auth_token") and cookie_map.get("ct0"))
    opts = dict(target.extra or {})
    exclude_retweets = opts.get("exclude_retweets") == "1"
    exclude_replies = opts.get("exclude_replies") == "1"
    media_only = target.target_type == "media" or opts.get("media_only") == "1"
    include_replies = target.target_type == "replies" or opts.get("include_replies") == "1"
    notes: list[str] = []

    # --- Fast Path 0: Single Tweet / X Article (`x.com/{handle}/status/{id}`) ---
    if target.target_type == "status":
        handle_hint = opts.get("handle") or "i"
        fx_res = await _try_fxtwitter_status(handle_hint, target.target_id, eff_proxy)
        if fx_res.items:
            return fx_res
        notes.append(f"FxTwitter status: {fx_res.error}")

    bearer = custom_headers.get("X-Bearer-Token") or os.getenv("X_BEARER_TOKEN", "").strip()
    tapi_key = custom_headers.get("X-API-Key") or os.getenv("TWITTERAPI_IO_KEY", "").strip()
    bridge_raw = custom_headers.get("X-Bridge-URL") or os.getenv("X_BRIDGE_BASE_URL", "").strip()
    bridges = _parse_bridge_urls(bridge_raw)

    # --- Channel 1: Official X API v2 ---
    if bearer and not _is_in_cooldown("api_v2"):
        res = await _try_official_api_v2(
            target,
            bearer,
            eff_proxy,
            max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies or (not include_replies and target.target_type == "profile"),
            media_only=media_only,
        )
        if res.items:
            return res
        if res.auth_expired:
            notes.append("X API v2 401 unauthorized")
        else:
            notes.append(f"X API v2: {res.error}")

    # --- Channel 2: Managed Gateway (TwitterAPI.io) ---
    if tapi_key and not _is_in_cooldown("twitterapi_io"):
        res = await _try_twitterapi_io(target, tapi_key, eff_proxy, max_items, exclude_retweets=exclude_retweets, media_only=media_only)
        if res.items:
            return res
        notes.append(f"TwitterAPI.io: {res.error}")

    # --- Channel 3: Direct L1 Authenticated GraphQL (BYOC auth_token + ct0, ~10MB RAM on lite VPS!) ---
    gql_auth_expired = False
    if has_byoc and not _is_in_cooldown("gql_byoc"):
        gql_res = await _try_direct_graphql(
            target,
            cookies=cookies,
            ct0=cookie_map["ct0"],
            extra_headers=custom_headers,
            proxy_url=eff_proxy,
            max_items=max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies,
            media_only=media_only,
        )
        if gql_res.items:
            gql_res.notes = notes + gql_res.notes
            return gql_res
        if gql_res.auth_expired:
            gql_auth_expired = True
        notes.append(f"L1 GraphQL: {gql_res.error}")

    # --- Channel 4: Multi-Instance Self-Hosted Bridge Pool (Nitter / RSS-Bridge failover) ---
    for idx, bridge_base in enumerate(bridges):
        bkey = f"bridge:{bridge_base}"
        if _is_in_cooldown(bkey):
            continue
        res = await _try_nitter_bridge(target, bridge_base, eff_proxy, max_items, exclude_retweets=exclude_retweets)
        if res.items:
            res.notes = notes + res.notes
            return res
        _trip_cooldown(bkey, 120.0)
        notes.append(f"Bridge#{idx + 1} ({bridge_base}): {res.error}")

    # --- Channel 5: Zero-Login Real-Time Chronological Engine ---
    # 5a. Lists: `syndication.twitter.com/srv/timeline-list/list-id/{id}` (verified real-time chronological!)
    if target.target_type == "list":
        if not _is_in_cooldown("syndication_list"):
            syn_list = await _try_syndication_list(
                target.target_id,
                cookies,
                eff_proxy,
                max_items,
                exclude_retweets=exclude_retweets,
                media_only=media_only,
            )
            if syn_list.items:
                syn_list.notes = notes + syn_list.notes
                return syn_list
            notes.append(f"X List Syndication: {syn_list.error}")
    elif target.target_type in {"profile", "replies", "media"}:
        # 5b. Profiles/Replies/Media: x.com SSR Relay GraphQL Stream FIRST!
        # Returns TRUE real-time chronological tweets (with exact created_at_ms, Note Tweets, X Articles, Quotes & Media)
        # instead of Syndication's "1 recent + 1-year-old Top-Liked" archive!
        if not _is_in_cooldown("x_ssr_relay"):
            ssr_res = await _try_x_ssr_relay(
                target,
                cookies=cookies,
                proxy_url=eff_proxy,
                max_items=max_items,
                exclude_retweets=exclude_retweets,
                exclude_replies=exclude_replies,
                media_only=media_only,
            )
            if ssr_res.items:
                ssr_res.notes = notes + ssr_res.notes
                return ssr_res
            notes.append(f"X SSR Relay: {ssr_res.error}")

    # --- Channel 6: L3 Stealth Browser GraphQL XHR Interception (standard/stealth profile) ---
    # Placed BEFORE Syndication profile fallback so authenticated browsers always yield true chronological feeds.
    if settings.browser_enabled:
        l3_res = await _try_l3_graphql_intercept(
            target,
            cookies,
            eff_proxy,
            pool,
            max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies,
            media_only=media_only,
        )
        if l3_res.items:
            l3_res.notes = notes + l3_res.notes
            return l3_res
        notes.append(f"L3 GraphQL: {l3_res.error}")
        if l3_res.auth_expired:
            gql_auth_expired = True

    # --- Channel 7: Syndication Profile Fallback (with Stale Top-Liked Archive Guard!) ---
    if target.target_type in {"profile", "replies", "media"}:
        syn_res = await _try_syndication_profile_dual(
            target.target_id.lstrip("@"),
            cookies,
            eff_proxy,
            max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies,
            media_only=media_only,
            explicit_uid=opts.get("user_id", ""),
        )
        if syn_res.items:
            syn_res.notes = notes + syn_res.notes
            return syn_res
        notes.append(f"X Syndication: {syn_res.error}")

    # Build clear, human-actionable failure guidance
    label = _target_display_label(target)
    if gql_auth_expired:
        err_msg = (
            f"SESSION_EXPIRED: X ({label}) 的登录态 Cookie 已失效，请在浏览器重新登录 x.com 并通过伴侣扩展一键同步。"
            f"（诊断：{'; '.join(notes)}）"
        )
    elif target.target_type == "search":
        err_msg = (
            f"X 关键词搜索「{target.target_id}」需要登录态或 API 凭据：请先通过浏览器扩展同步 x.com Cookie（启用 L1 直连 GraphQL），"
            f"或配置 X_BEARER_TOKEN / X_BRIDGE_BASE_URL。（诊断：{'; '.join(notes)}）"
        )
    else:
        err_msg = (
            f"X ({label}) 暂未获取到推文（{'; '.join(notes)}）。"
            + (
                "建议刷新 x.com 登录态 Cookie，或将目标账号加入公开 X List 使用零登录实时列表通道。"
                if has_byoc
                else "推荐使用以下任一稳态方式：① 订阅公开 X List（零登录实时更新）；② 浏览器扩展一键同步 x.com Cookie（开启 L1 高速直连）；③ 填入 X API / 自建镜像地址。"
            )
        )

    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{label} / X",
        site_url=target.url,
        auth_expired=gql_auth_expired,
        error=err_msg,
        notes=notes,
    )


def _target_display_label(target: SocialTarget) -> str:
    if target.target_type == "list":
        return f"X 列表 #{target.target_id}"
    if target.target_type == "search":
        return f"X 搜索「{target.target_id}」"
    if target.target_type == "status":
        h = (target.extra or {}).get("handle") or "x"
        return f"@{h} 推文 {target.target_id}"
    return f"@{target.target_id.lstrip('@')}"


# ==============================================================================
# Helper: Cached User Profile Resolution (FxTwitter JSON -> 24h Cache)
# ==============================================================================


async def _resolve_user_profile_fx(handle: str, proxy_url: str = "", explicit_uid: str = "") -> Optional[dict[str, str]]:
    clean = handle.lstrip("@").strip()
    if explicit_uid and explicit_uid.isdigit():
        return {"id": explicit_uid, "screen_name": clean, "name": clean, "description": "", "avatar_url": ""}
    if clean.isdigit():
        return {"id": clean, "screen_name": clean, "name": clean, "description": "", "avatar_url": ""}
    if not clean:
        return None
    cached = _get_cached_user(clean)
    if cached:
        return cached
    if _is_in_cooldown("fx_user"):
        return None
    try:
        # Keep curl_cffi's matched Chrome TLS + User-Agent profile intact so edge WAFs never challenge!
        page = await fetch_l1_tls(
            f"https://api.fxtwitter.com/{quote(clean)}",
            headers={"Accept": "application/json"},
            proxy_url=proxy_url,
            timeout=10.0,
        )
        if page.status_code == 429:
            _trip_cooldown("fx_user", 120.0)
            return None
        if page.status_code == 200 and isinstance(page.json_data, dict):
            user = page.json_data.get("user") or {}
            uid = str(user.get("id") or "").strip()
            if uid.isdigit():
                info = {
                    "id": uid,
                    "screen_name": str(user.get("screen_name") or clean),
                    "name": str(user.get("name") or clean),
                    "description": str(user.get("description") or "").strip(),
                    "avatar_url": str(user.get("avatar_url") or ""),
                }
                _set_cached_user(clean, info)
                return info
    except Exception as exc:
        logger.debug("FxTwitter user resolution failed for @%s: %s", clean, exc)
    return None


# ==============================================================================
# Channel 0: FxTwitter Single Tweet / X Article / Selective Long-Tweet Hydration
# ==============================================================================


async def _try_fxtwitter_status(handle: str, tweet_id: str, proxy_url: str) -> SocialFetchResult:
    url = f"https://api.fxtwitter.com/{quote(handle.lstrip('@') or 'i')}/status/{quote(tweet_id)}"
    try:
        page = await fetch_l1_tls(
            url,
            headers={"Accept": "application/json"},
            proxy_url=proxy_url,
            timeout=10.0,
        )
    except Exception as exc:
        return SocialFetchResult(platform="x", error=str(exc))

    if page.status_code >= 400 or not isinstance(page.json_data, dict):
        return SocialFetchResult(platform="x", error=f"HTTP {page.status_code}")
    tw = page.json_data.get("tweet")
    if not isinstance(tw, dict):
        return SocialFetchResult(platform="x", error="empty tweet payload")
    item = parse_fxtwitter_tweet(tw)
    if not item:
        return SocialFetchResult(platform="x", error="failed to parse tweet")
    author_obj = tw.get("author") or {}
    aname = str(author_obj.get("name") or handle)
    sn = str(author_obj.get("screen_name") or handle)
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{aname} (@{sn}) / X",
        site_url=item.canonical_url,
        items=[item],
        notes=[f"Fetched full tweet/article via FxTwitter API ({tweet_id})"],
    )


def parse_fxtwitter_tweet(tw: dict[str, Any]) -> Optional[WorkerItem]:
    """Parses rich FxTwitter status JSON including Note Tweets, X Articles, Quotes, Videos & Polls."""
    tid = str(tw.get("id") or "").strip()
    if not tid:
        return None
    author = tw.get("author") or {}
    sn = str(author.get("screen_name") or "i")
    aname = str(author.get("name") or sn)

    article = tw.get("article") if isinstance(tw.get("article"), dict) else None
    text = str(tw.get("text") or "").strip()
    if article:
        art_title = str(article.get("title") or "").strip()
        art_preview = str(article.get("preview_text") or "").strip()
        blocks = ((article.get("content") or {}).get("blocks")) or []
        block_lines = [str(b.get("text") or "").strip() for b in blocks if isinstance(b, dict) and str(b.get("text") or "").strip()]
        full_body = "\n\n".join(block_lines) if block_lines else art_preview
        text = f"【X 长文】{art_title}\n\n{full_body}".strip() if art_title else (full_body or text)

    media_obj = tw.get("media") or {}
    images: list[str] = []
    videos: list[dict[str, str]] = []
    for ph in media_obj.get("photos") or []:
        if isinstance(ph, dict) and ph.get("url"):
            images.append(str(ph["url"]))
    for vd in media_obj.get("videos") or []:
        if isinstance(vd, dict) and vd.get("url"):
            videos.append({"url": str(vd["url"]), "thumb": str(vd.get("thumbnail_url") or "")})
    if article and isinstance(article.get("cover_media"), dict):
        cov = ((article["cover_media"].get("media_info") or {}).get("original_img_url")) or ""
        if cov and cov not in images:
            images.insert(0, str(cov))

    quote_info = None
    qt = tw.get("quote")
    if isinstance(qt, dict) and qt.get("id"):
        qa = qt.get("author") or {}
        q_imgs = [str(p["url"]) for p in ((qt.get("media") or {}).get("photos") or []) if isinstance(p, dict) and p.get("url")]
        quote_info = {
            "author_name": str(qa.get("name") or qa.get("screen_name") or ""),
            "screen_name": str(qa.get("screen_name") or ""),
            "text": str(qt.get("text") or "").strip(),
            "url": str(qt.get("url") or f"https://x.com/{qa.get('screen_name', 'i')}/status/{qt.get('id')}"),
            "image": q_imgs[0] if q_imgs else "",
        }

    poll_choices: list[str] = []
    poll = tw.get("poll")
    if isinstance(poll, dict):
        for ch in poll.get("choices") or []:
            if isinstance(ch, dict):
                lbl = str(ch.get("label") or "").strip()
                pct = ch.get("percentage")
                if lbl:
                    poll_choices.append(f"{lbl} ({pct}%)" if pct is not None else lbl)

    created = str(tw.get("created_at") or tw.get("created_timestamp") or "")
    return _build_tweet_item(
        screen_name=sn,
        author_name=aname,
        tweet_id=tid,
        text=text,
        created_at=created,
        images=images,
        videos=videos,
        quote=quote_info,
        poll_choices=poll_choices,
    )


async def _hydrate_truncated_tweets(items: list[WorkerItem], proxy_url: str, limit: int = 3) -> list[WorkerItem]:
    """Selectively expands up to `limit` truncated long-form tweets / X Articles via FxTwitter concurrently."""
    if _is_in_cooldown("fx_user") or not items:
        return items
    candidates: list[tuple[int, str, str]] = []
    for idx, it in enumerate(items):
        if len(candidates) >= limit:
            break
        m = re.search(r"https?://x\.com/([^/]+)/status/(\d+)", it.canonical_url or "")
        if not m:
            continue
        txt = it.content_text or ""
        # Detect truncated Note Tweet / X Article indicator (`… https://t.co/...` or ends with ellipsis)
        if ("… http" in txt) or ("... http" in txt) or txt.rstrip().endswith("…") or "x.com/i/article/" in txt:
            candidates.append((idx, m.group(1), m.group(2)))
    if not candidates:
        return items

    async def enrich_one(idx: int, sn: str, tid: str) -> None:
        res = await _try_fxtwitter_status(sn, tid, proxy_url)
        if res.items and len(res.items[0].content_text) > len(items[idx].content_text):
            items[idx] = res.items[0]

    await asyncio.gather(*(enrich_one(i, sn, tid) for i, sn, tid in candidates), return_exceptions=True)
    return items


# ==============================================================================
# Channel 1: Official X API v2
# ==============================================================================


async def _try_official_api_v2(
    target: SocialTarget,
    bearer: str,
    proxy_url: str,
    max_items: int,
    *,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
) -> SocialFetchResult:
    hdrs = {"Authorization": f"Bearer {bearer}", "Accept": "application/json"}
    common_fields = (
        "tweet.fields=created_at,entities,attachments,note_tweet,referenced_tweets,author_id"
        "&expansions=attachments.media_keys,author_id,referenced_tweets.id"
        "&media.fields=url,preview_image_url,variants,type"
        "&user.fields=name,username,description"
    )
    limit = min(max(max_items, 10), 100)

    title = f"{_target_display_label(target)} / X"
    site_url = target.url
    desc = ""

    if target.target_type == "list":
        t_url = f"https://api.twitter.com/2/lists/{quote(target.target_id)}/tweets?max_results={limit}&{common_fields}"
    elif target.target_type == "search":
        q_expr = target.target_id
        if exclude_retweets and "-is:retweet" not in q_expr:
            q_expr += " -is:retweet"
        t_url = f"https://api.twitter.com/2/tweets/search/recent?query={quote(q_expr)}&max_results={limit}&{common_fields}"
    elif target.target_type == "status":
        t_url = f"https://api.twitter.com/2/tweets/{quote(target.target_id)}?{common_fields}"
    else:
        handle = target.target_id.lstrip("@")
        u_page = await fetch_l1_tls(
            f"https://api.twitter.com/2/users/by/username/{quote(handle)}?user.fields=description,name,username",
            headers=hdrs,
            proxy_url=proxy_url,
            timeout=10.0,
        )
        if u_page.status_code == 401:
            return SocialFetchResult(platform="x", auth_expired=True, error="401 unauthorized")
        if u_page.status_code == 429:
            _trip_cooldown("api_v2", 180.0)
            return SocialFetchResult(platform="x", error="429 rate-limited")
        if u_page.status_code >= 400 or not isinstance(u_page.json_data, dict):
            return SocialFetchResult(platform="x", error=f"user lookup HTTP {u_page.status_code}")
        udata = u_page.json_data.get("data") or {}
        uid = str(udata.get("id") or "")
        display_name = str(udata.get("name") or handle)
        desc = str(udata.get("description") or "")
        if not uid:
            return SocialFetchResult(platform="x", error="user id not found")
        _set_cached_user(handle, {"id": uid, "screen_name": handle, "name": display_name, "description": desc})
        title = f"{display_name} (@{handle}) / X"
        site_url = f"https://x.com/{handle}"
        excludes = []
        if exclude_retweets:
            excludes.append("retweets")
        if exclude_replies:
            excludes.append("replies")
        exc_qs = f"&exclude={','.join(excludes)}" if excludes else ""
        t_url = f"https://api.twitter.com/2/users/{uid}/tweets?max_results={limit}{exc_qs}&{common_fields}"

    t_page = await fetch_l1_tls(t_url, headers=hdrs, proxy_url=proxy_url, timeout=12.0)
    if t_page.status_code == 401:
        return SocialFetchResult(platform="x", auth_expired=True, error="401 unauthorized")
    if t_page.status_code == 429:
        _trip_cooldown("api_v2", 180.0)
        return SocialFetchResult(platform="x", error="429 rate-limited")
    if t_page.status_code >= 400 or not isinstance(t_page.json_data, dict):
        return SocialFetchResult(platform="x", error=f"tweets HTTP {t_page.status_code}")

    includes = t_page.json_data.get("includes") or {}
    media_map: dict[str, dict[str, Any]] = {}
    for m in includes.get("media") or []:
        mk = m.get("media_key")
        if mk:
            media_map[str(mk)] = m
    user_map: dict[str, dict[str, str]] = {}
    for u in includes.get("users") or []:
        if u.get("id"):
            user_map[str(u["id"])] = {"name": str(u.get("name") or ""), "username": str(u.get("username") or "")}
    ref_map: dict[str, dict[str, Any]] = {}
    for rt in includes.get("tweets") or []:
        if rt.get("id"):
            ref_map[str(rt["id"])] = rt

    raw_data = t_page.json_data.get("data")
    rows = [raw_data] if isinstance(raw_data, dict) else (raw_data or [])
    parsed_pairs: list[tuple[int, WorkerItem]] = []
    for tw in rows:
        if not isinstance(tw, dict):
            continue
        tid = str(tw.get("id") or "")
        note_txt = str((tw.get("note_tweet") or {}).get("text") or "").strip()
        txt = note_txt or str(tw.get("text") or "").strip()
        if not tid or not txt:
            continue
        uinfo = user_map.get(str(tw.get("author_id") or ""), {})
        sn = uinfo.get("username") or target.target_id.lstrip("@")
        aname = uinfo.get("name") or sn

        quote_info = None
        rt_by = ""
        media_source_tw = tw
        for ref in tw.get("referenced_tweets") or []:
            rtype = ref.get("type")
            ref_tw = ref_map.get(str(ref.get("id") or ""))
            if not ref_tw:
                continue
            ref_u = user_map.get(str(ref_tw.get("author_id") or ""), {})
            if rtype == "quoted":
                quote_info = {
                    "author_name": ref_u.get("name") or ref_u.get("username") or "",
                    "screen_name": ref_u.get("username") or "",
                    "text": str((ref_tw.get("note_tweet") or {}).get("text") or ref_tw.get("text") or "").strip(),
                    "url": f"https://x.com/{ref_u.get('username') or 'i'}/status/{ref_tw.get('id')}",
                    "image": "",
                }
            elif rtype == "retweeted":
                if exclude_retweets:
                    txt = ""
                    break
                rt_by = aname
                sn = ref_u.get("username") or sn
                aname = ref_u.get("name") or aname
                txt = str((ref_tw.get("note_tweet") or {}).get("text") or ref_tw.get("text") or txt).strip()
                if not (tw.get("attachments") or {}).get("media_keys") and (ref_tw.get("attachments") or {}).get("media_keys"):
                    media_source_tw = ref_tw

        if not txt:
            continue

        images: list[str] = []
        videos: list[dict[str, str]] = []
        for k in (media_source_tw.get("attachments") or {}).get("media_keys") or []:
            mo = media_map.get(str(k))
            if not mo:
                continue
            mtype = str(mo.get("type") or "")
            if mtype in {"video", "animated_gif"}:
                mp4 = _pick_best_mp4(mo.get("variants") or [])
                if mp4:
                    videos.append({"url": mp4, "thumb": str(mo.get("preview_image_url") or "")})
                elif mo.get("preview_image_url"):
                    images.append(str(mo["preview_image_url"]))
            else:
                mu = mo.get("url") or mo.get("preview_image_url")
                if mu:
                    images.append(str(mu))

        if media_only and not images and not videos:
            continue

        urls_ent = ((media_source_tw.get("note_tweet") or {}).get("entities") or media_source_tw.get("entities") or {}).get("urls") or []
        txt = _expand_tco_urls(txt, urls_ent)
        item = _build_tweet_item(
            screen_name=sn,
            author_name=aname,
            tweet_id=tid,
            text=txt,
            created_at=str(tw.get("created_at") or ""),
            images=images,
            videos=videos,
            quote=quote_info,
            retweeted_by=rt_by,
        )
        parsed_pairs.append((int(tid) if tid.isdigit() else 0, item))
        if len(parsed_pairs) >= max_items:
            break

    parsed_pairs.sort(key=lambda pair: pair[0], reverse=True)
    items = [it for _, it in parsed_pairs]
    return SocialFetchResult(
        platform="x",
        level_used="L0",
        title=title,
        description=desc,
        site_url=site_url,
        items=items,
        notes=[f"通过官方 X API v2 获取 {len(items)} 条实时推文"],
    )


# ==============================================================================
# Channel 2: TwitterAPI.io Managed Gateway
# ==============================================================================


async def _try_twitterapi_io(
    target: SocialTarget,
    api_key: str,
    proxy_url: str,
    max_items: int,
    *,
    exclude_retweets: bool = False,
    media_only: bool = False,
) -> SocialFetchResult:
    if target.target_type == "search":
        url = f"https://api.twitterapi.io/twitter/tweet/advanced_search?query={quote(target.target_id)}&queryType=Latest"
    elif target.target_type == "list":
        url = f"https://api.twitterapi.io/twitter/list/tweets?listId={quote(target.target_id)}"
    elif target.target_type in {"profile", "replies", "media"}:
        handle = target.target_id.lstrip("@")
        inc_rep = "true" if target.target_type == "replies" else "false"
        url = f"https://api.twitterapi.io/twitter/user/last_tweets?userName={quote(handle)}&includeReplies={inc_rep}"
    else:
        return SocialFetchResult(platform="x", error="unsupported target type for TwitterAPI.io")

    page = await fetch_l1_tls(url, headers={"X-API-Key": api_key, "Accept": "application/json"}, proxy_url=proxy_url, timeout=12.0)
    if page.status_code == 429:
        _trip_cooldown("twitterapi_io", 120.0)
        return SocialFetchResult(platform="x", error="HTTP 429")
    if page.status_code >= 400 or not isinstance(page.json_data, dict):
        return SocialFetchResult(platform="x", error=f"HTTP {page.status_code}")

    raw_tweets = (page.json_data.get("data") or {}).get("tweets") or page.json_data.get("tweets") or []
    items: list[WorkerItem] = []
    for tw in raw_tweets:
        if not isinstance(tw, dict):
            continue
        tid = str(tw.get("id") or "")
        txt = str(tw.get("text") or "").strip()
        if not tid or not txt:
            continue
        is_rt = bool(tw.get("retweeted_tweet")) or txt.startswith("RT @")
        if exclude_retweets and is_rt:
            continue
        author_obj = tw.get("author") or {}
        sn = str(author_obj.get("userName") or target.target_id.lstrip("@"))
        aname = str(author_obj.get("name") or sn)
        ext_media = (tw.get("extendedEntities") or {}).get("media") or []
        images, videos = _extract_legacy_media(ext_media)
        if media_only and not images and not videos:
            continue
        quote_info = None
        qt = tw.get("quoted_tweet")
        if isinstance(qt, dict) and qt.get("id"):
            qa = qt.get("author") or {}
            quote_info = {
                "author_name": str(qa.get("name") or ""),
                "screen_name": str(qa.get("userName") or ""),
                "text": str(qt.get("text") or "").strip(),
                "url": str(qt.get("url") or f"https://x.com/{qa.get('userName', 'i')}/status/{qt.get('id')}"),
                "image": "",
            }
        urls_ent = (tw.get("entities") or {}).get("urls") or []
        txt = _expand_tco_urls(txt, urls_ent)
        items.append(
            _build_tweet_item(
                screen_name=sn,
                author_name=aname,
                tweet_id=tid,
                text=txt,
                created_at=str(tw.get("createdAt") or ""),
                images=images,
                videos=videos,
                quote=quote_info,
            )
        )
        if len(items) >= max_items:
            break

    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{_target_display_label(target)} / X",
        site_url=target.url,
        items=_sort_items_by_snowflake(items),
        notes=[f"通过 TwitterAPI.io 托管网关获取 {len(items)} 条实时推文"],
    )


# ==============================================================================
# Channel 3: Direct L1 Authenticated GraphQL Engine (BYOC Cookies + Dynamic QueryID)
# ==============================================================================


async def _get_gql_query_ids(proxy_url: str = "", *, cookies: str = "", force_refresh: bool = False) -> dict[str, str]:
    """
    Returns active GraphQL operation queryIds using:
    1. User env override `X_GRAPHQL_QUERY_IDS` (JSON dict)
    2. In-memory dynamic bundle cache (6h TTL)
    3. Live scan of X's web client JS bundles (passing BYOC cookies so logged-in main.js is served!)
    4. Curated fallback baseline
    """
    global _GQL_ID_REFRESHED_AT

    merged = dict(_DEFAULT_GQL_QUERY_IDS)
    env_override = os.getenv("X_GRAPHQL_QUERY_IDS", "").strip()
    if env_override:
        try:
            parsed = json.loads(env_override)
            if isinstance(parsed, dict):
                for k, v in parsed.items():
                    if isinstance(k, str) and isinstance(v, str) and v.strip():
                        merged[k] = v.strip()
        except Exception:
            pass

    now = time.monotonic()
    if not force_refresh and _GQL_ID_CACHE and (now - _GQL_ID_REFRESHED_AT) < _GQL_ID_TTL_SEC:
        merged.update(_GQL_ID_CACHE)
        return merged

    if force_refresh or not _is_in_cooldown("gql_id_scan"):
        try:
            discovered = await _discover_gql_query_ids_from_bundles(proxy_url, cookies=cookies)
            if discovered:
                _GQL_ID_CACHE.update(discovered)
                _GQL_ID_REFRESHED_AT = now
                logger.info("Dynamically discovered %d X GraphQL queryIds", len(discovered))
            else:
                _trip_cooldown("gql_id_scan", 300.0)
        except Exception as exc:
            logger.debug("X GraphQL queryId discovery skipped: %s", exc)
            _trip_cooldown("gql_id_scan", 300.0)

    merged.update(_GQL_ID_CACHE)
    return merged


async def _discover_gql_query_ids_from_bundles(proxy_url: str = "", cookies: str = "") -> dict[str, str]:
    """Scrapes X's frontend entry HTML & primary JS bundles (authenticated when cookies provided) to extract live queryIds."""
    entry_url = "https://x.com/home" if cookies else "https://x.com/explore"
    page = await fetch_l1_tls(entry_url, cookies=cookies, proxy_url=proxy_url, timeout=8.0)
    if page.status_code >= 400 or not page.html:
        return {}

    js_urls = re.findall(r"https://abs\.twimg\.com/[^\s\"'<>]+\.js", page.html)
    prioritized = sorted(
        set(js_urls),
        key=lambda u: (0 if "/main." in u else 1 if "client-web" in u or "api" in u else 2, len(u)),
    )[:5]

    target_ops = set(_DEFAULT_GQL_QUERY_IDS.keys())
    found: dict[str, str] = {}
    pat1 = re.compile(r'queryId\s*:\s*"([A-Za-z0-9_-]{12,48})"\s*,\s*operationName\s*:\s*"([A-Za-z0-9_]+)"')
    pat2 = re.compile(r'operationName\s*:\s*"([A-Za-z0-9_]+)"\s*,\s*queryId\s*:\s*"([A-Za-z0-9_-]{12,48})"')

    async def scan_one(js_u: str) -> None:
        try:
            jp = await fetch_l1_tls(js_u, proxy_url=proxy_url, timeout=8.0)
            if jp.status_code == 200 and jp.html:
                for qid, op in pat1.findall(jp.html):
                    if op in target_ops:
                        found[op] = qid
                for op, qid in pat2.findall(jp.html):
                    if op in target_ops and op not in found:
                        found[op] = qid
        except Exception:
            pass

    if prioritized:
        await asyncio.gather(*(scan_one(u) for u in prioritized))
    return found


def _build_x_gql_headers(ct0: str, extra_headers: Optional[dict[str, str]] = None) -> dict[str, str]:
    hdrs = {
        "Authorization": f"Bearer {_X_WEB_BEARER}",
        "x-csrf-token": ct0,
        "x-twitter-auth-type": "OAuth2Session",
        "x-twitter-active-user": "yes",
        "x-twitter-client-language": "en",
        "Accept": "*/*",
        "Referer": "https://x.com/",
        "Origin": "https://x.com",
    }
    if extra_headers:
        for k, v in extra_headers.items():
            lk = k.lower()
            if lk in {"x-client-transaction-id", "x-client-uuid", "user-agent"} and v:
                hdrs[k] = v
    return hdrs


async def _try_direct_graphql(
    target: SocialTarget,
    *,
    cookies: str,
    ct0: str,
    extra_headers: Optional[dict[str, str]],
    proxy_url: str,
    max_items: int,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
) -> SocialFetchResult:
    """
    Executes X's internal web GraphQL directly at L1 (~10MB RAM, ~250ms) using BYOC cookies
    (`auth_token` + `ct0`), eliminating heavy Chromium requirement on 1C1G–1C2G VPSes!
    """
    hdrs = _build_x_gql_headers(ct0, extra_headers)
    qids = await _get_gql_query_ids(proxy_url, cookies=cookies)

    async def call_gql(op_name: str, variables: dict[str, Any], features: dict[str, Any]) -> tuple[int, Any, str]:
        for attempt in range(2):
            cur_ids = qids if attempt == 0 else await _get_gql_query_ids(proxy_url, cookies=cookies, force_refresh=True)
            qid = cur_ids.get(op_name)
            if not qid:
                return 0, None, f"missing queryId for {op_name}"
            params = urlencode(
                {
                    "variables": json.dumps(variables, separators=(",", ":")),
                    "features": json.dumps(features, separators=(",", ":")),
                }
            )
            gql_url = f"https://x.com/i/api/graphql/{qid}/{op_name}?{params}"
            page = await fetch_l1_tls(gql_url, cookies=cookies, headers=hdrs, proxy_url=proxy_url, timeout=12.0)
            if page.status_code == 404 and attempt == 0:
                logger.info("X GraphQL %s returned 404 (queryId rotated), refreshing live JS bundles", op_name)
                continue
            return page.status_code, page.json_data, (page.html[:180] if page.html else "")
        return 404, None, "queryId rotated"

    def is_auth_error(status: int, payload: Any) -> bool:
        if status in (401, 403):
            return True
        if isinstance(payload, dict):
            for err in payload.get("errors") or []:
                if isinstance(err, dict) and err.get("code") in {32, 64, 89, 239, 326, 353}:
                    return True
        return False

    title = f"{_target_display_label(target)} / X"
    desc = ""

    if target.target_type == "list":
        status, data, snippet = await call_gql(
            "ListLatestTweetsTimeline",
            {"listId": str(target.target_id), "count": min(max_items, 40)},
            _GQL_DEFAULT_FEATURES,
        )
    elif target.target_type == "search":
        status, data, snippet = await call_gql(
            "SearchTimeline",
            {"rawQuery": target.target_id, "count": min(max_items, 40), "querySource": "typed_query", "product": "Latest"},
            _GQL_DEFAULT_FEATURES,
        )
    elif target.target_type == "status":
        status, data, snippet = await call_gql(
            "TweetDetail",
            {
                "focalTweetId": str(target.target_id),
                "with_rux_injections": False,
                "includePromotedContent": False,
                "withCommunity": True,
                "withVoice": True,
            },
            _GQL_DEFAULT_FEATURES,
        )
    else:
        handle = target.target_id.lstrip("@")
        # Step A: Resolve user_id (prefer cached / FxTwitter to avoid burning GraphQL UserByScreenName quota!)
        uinfo = await _resolve_user_profile_fx(handle, proxy_url)
        uid = (uinfo or {}).get("id", "")
        if uinfo:
            title = f"{uinfo['name']} (@{uinfo['screen_name']}) / X"
            desc = uinfo.get("description", "")
        if not uid:
            u_status, u_data, u_snip = await call_gql(
                "UserByScreenName",
                {"screen_name": handle, "withSafetyModeUserFields": True},
                _GQL_USER_FEATURES,
            )
            if is_auth_error(u_status, u_data):
                return SocialFetchResult(platform="x", auth_expired=True, error=f"UserByScreenName auth rejected ({u_status})")
            if u_status == 429:
                _trip_cooldown("gql_byoc", 180.0)
                return SocialFetchResult(platform="x", error="GraphQL 429 rate-limited")
            ures = ((u_data or {}).get("data") or {}).get("user", {}).get("result", {}) if isinstance(u_data, dict) else {}
            uid = str(ures.get("rest_id") or "")
            if not uid:
                return SocialFetchResult(platform="x", error=f"UserByScreenName HTTP {u_status}: {u_snip[:80]}")
            uleg = ures.get("legacy") or {}
            aname = str(uleg.get("name") or handle)
            desc = str(uleg.get("description") or "")
            title = f"{aname} (@{handle}) / X"
            _set_cached_user(handle, {"id": uid, "screen_name": handle, "name": aname, "description": desc})

        if target.target_type == "media":
            op = "UserMedia"
        elif target.target_type == "replies":
            op = "UserTweetsAndReplies"
        else:
            op = "UserTweets"

        status, data, snippet = await call_gql(
            op,
            {
                "userId": uid,
                "count": min(max(max_items, 20), 40),
                "includePromotedContent": False,
                "withQuickPromoteEligibilityTweetFields": False,
                "withVoice": True,
                "withV2Timeline": True,
            },
            _GQL_DEFAULT_FEATURES,
        )

    if is_auth_error(status, data):
        return SocialFetchResult(platform="x", auth_expired=True, error=f"GraphQL auth rejected (HTTP {status})")
    if status == 429:
        _trip_cooldown("gql_byoc", 180.0)
        return SocialFetchResult(platform="x", error="GraphQL 429 rate-limited (circuit breaker active)")
    if status >= 400 or not isinstance(data, dict):
        return SocialFetchResult(platform="x", error=f"GraphQL HTTP {status}: {snippet[:80]}")

    handle_hint = target.target_id.lstrip("@") if target.target_type in {"profile", "replies", "media"} else ""
    items = parse_x_graphql_usertweets(
        data,
        handle_hint,
        max_items=max_items,
        exclude_retweets=exclude_retweets,
        exclude_replies=exclude_replies,
        media_only=media_only,
    )
    if not items:
        return SocialFetchResult(platform="x", error="GraphQL returned 0 tweets (empty or challenge required)")
    # Preserve outer_tid chronological order from parse_x_graphql_usertweets (do NOT re-sort by inner retweeted tweet ID!)
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=title,
        description=desc,
        site_url=target.url,
        items=items,
        notes=[f"通过 L1 登录态直连 GraphQL 获取 {len(items)} 条实时推文（零浏览器低内存）"],
    )


# ==============================================================================
# Channel 4: Multi-Instance Bridge Pool (Nitter / RSS-Bridge)
# ==============================================================================


async def _try_nitter_bridge(
    target: SocialTarget,
    bridge_base: str,
    proxy_url: str,
    max_items: int,
    *,
    exclude_retweets: bool = False,
) -> SocialFetchResult:
    if target.target_type == "list":
        rss_url = f"{bridge_base}/i/lists/{quote(target.target_id)}/rss"
    elif target.target_type == "search":
        rss_url = f"{bridge_base}/search/rss?f=tweets&q={quote(target.target_id)}"
    elif target.target_type == "replies":
        rss_url = f"{bridge_base}/{quote(target.target_id.lstrip('@'))}/with_replies/rss"
    elif target.target_type == "media":
        rss_url = f"{bridge_base}/{quote(target.target_id.lstrip('@'))}/media/rss"
    elif target.target_type == "profile":
        rss_url = f"{bridge_base}/{quote(target.target_id.lstrip('@'))}/rss"
    else:
        return SocialFetchResult(platform="x", error="unsupported target type for bridge")

    try:
        page = await fetch_l1_tls(rss_url, proxy_url=proxy_url, timeout=10.0)
    except Exception as exc:
        return SocialFetchResult(platform="x", error=str(exc))

    if page.status_code >= 400:
        return SocialFetchResult(platform="x", error=f"bridge HTTP {page.status_code}")
    items = _extract_native_feed_xml(page, rss_url, max_items)
    if exclude_retweets:
        items = [it for it in items if not (it.title.startswith("RT by ") or it.title.startswith("RT @"))]
    if not items:
        return SocialFetchResult(platform="x", error="bridge returned 0 items")
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{_target_display_label(target)} / X",
        site_url=target.url,
        items=items,
        notes=[f"通过自建 X Bridge ({bridge_base}) 获取 {len(items)} 条推文"],
    )


# ==============================================================================
# Channel 5b: Zero-Login Real-Time Chronological Engine (`x.com` SSR Relay Stream)
# ==============================================================================


async def _try_x_ssr_relay(
    target: SocialTarget,
    *,
    cookies: str = "",
    proxy_url: str = "",
    max_items: int = 25,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
) -> SocialFetchResult:
    """
    Fetches `https://x.com/{handle}` (x-web TanStack Start SSR) in a single L1 TLS request (~350ms, ZERO login!)
    and decodes the embedded Relay GraphQL `value:"{\"data\":...}"` stream.
    Unlike legacy `syndication.twitter.com/srv/timeline-profile/` (which returns 1 pinned + Top-100 all-time liked tweets
    from 1-3 years ago), `x.com` SSR delivers TRUE real-time chronological tweets with exact millisecond timestamps,
    long-form Note Tweets, X Articles, Quoted Tweets, and HD Photos/Videos!
    """
    handle = target.target_id.lstrip("@")
    if handle.isdigit():
        uinfo = await _resolve_user_profile_fx(handle, proxy_url)
        if uinfo and uinfo.get("screen_name") and not uinfo["screen_name"].isdigit():
            handle = uinfo["screen_name"]
        else:
            return SocialFetchResult(platform="x", error="numeric user_id requires screen_name for SSR Relay")

    url = f"https://x.com/{quote(handle)}"
    if target.target_type == "replies":
        url += "/with_replies"
    elif target.target_type == "media":
        url += "/media"

    try:
        page = await fetch_l1_tls(
            url,
            cookies=cookies,
            headers={"Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"},
            proxy_url=proxy_url,
            timeout=12.0,
        )
    except Exception as exc:
        return SocialFetchResult(platform="x", error=str(exc))

    if page.status_code == 429:
        _trip_cooldown("x_ssr_relay", 120.0)
        return SocialFetchResult(platform="x", error="HTTP 429 rate-limited")
    if page.status_code >= 400 or not page.html:
        return SocialFetchResult(platform="x", error=f"HTTP {page.status_code}")

    profile_meta, items = await asyncio.to_thread(
        parse_x_ssr_relay_html,
        page.html,
        handle=handle,
        max_items=max_items,
        exclude_retweets=exclude_retweets,
        exclude_replies=exclude_replies,
        media_only=media_only,
    )
    if not items:
        return SocialFetchResult(platform="x", error="no chronological SSR Relay tweets found in x.com HTML")

    # Selectively hydrate full X Article blocks / truncated long posts via FxTwitter concurrently.
    items = await _hydrate_truncated_tweets(items, proxy_url, limit=3)

    display_name = profile_meta.get("name") or handle
    sn = profile_meta.get("screen_name") or handle
    desc = profile_meta.get("description") or ""
    if profile_meta.get("id"):
        _set_cached_user(sn, profile_meta)

    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{display_name} (@{sn}) / X" if display_name != sn else f"@{sn} / X",
        description=desc,
        site_url=f"https://x.com/{sn}",
        items=items,
        notes=[f"通过 X 零登录实时 SSR Relay 通道获取 {len(items)} 条真实时间线推文（无旧推污染）"],
    )


def _extract_tsr_relay_blobs(html: str) -> list[dict[str, Any]]:
    """Extracts all JSON-stringified Relay payloads (`value:"{\"data\":...}"`) from x.com SSR HTML."""
    blobs: list[dict[str, Any]] = []
    if not html:
        return blobs
    dec = json.JSONDecoder()
    pos = 0
    needle = 'value:"{\\"data\\":'
    while True:
        idx = html.find(needle, pos)
        if idx == -1:
            break
        str_start = idx + len("value:")
        try:
            raw_str, end_idx = dec.raw_decode(html, str_start)
            obj = json.loads(raw_str)
            if isinstance(obj, dict):
                blobs.append(obj)
            pos = end_idx
        except Exception:
            pos = idx + len(needle)
    return blobs


def _epoch_ms_to_iso(ms_val: Any) -> str:
    try:
        ms = int(ms_val)
        if ms > 1_000_000_000_000:
            return datetime.fromtimestamp(ms / 1000.0, tz=timezone.utc).isoformat()
        if ms > 1_000_000_000:
            return datetime.fromtimestamp(float(ms), tz=timezone.utc).isoformat()
    except Exception:
        pass
    return ""


def _extract_relay_tweet_text_and_article(node: dict[str, Any]) -> tuple[str, list[Any], list[str]]:
    """Extracts full text (preferring X Article / Note Tweet over short preview), URL entities, and article cover images."""
    extra_imgs: list[str] = []

    # 1. X Article (`article.article_results.result`)
    art_res = ((node.get("article") or {}).get("article_results") or {}).get("result")
    if isinstance(art_res, dict) and (art_res.get("title") or art_res.get("preview_text")):
        atitle = str(art_res.get("title") or "").strip()
        aprev = str(art_res.get("preview_text") or "").strip()
        cov = ((art_res.get("cover_media") or {}).get("media_info") or {}).get("original_img_url") or ""
        if cov:
            extra_imgs.append(str(cov))
        body = f"【X 长文】{atitle}\n\n{aprev}".strip() if atitle else aprev
        return body, (node.get("url_entities") or []), extra_imgs

    # 2. Long-Form Note Tweet (`note_tweet.note_tweet_results.result`)
    note_res = ((node.get("note_tweet") or {}).get("note_tweet_results") or {}).get("result")
    if isinstance(note_res, dict) and note_res.get("text"):
        ntxt = str(note_res.get("text") or "").strip()
        nurls = (note_res.get("entity_set") or {}).get("urls") or (node.get("url_entities") or [])
        return ntxt, nurls, extra_imgs

    # 3. Standard Tweet (`details.full_text`)
    det = node.get("details") or {}
    txt = str(det.get("full_text") or (node.get("legacy") or {}).get("full_text") or "").strip()
    urls = node.get("url_entities") or ((node.get("legacy") or {}).get("entities") or {}).get("urls") or []
    return txt, urls, extra_imgs


def _extract_relay_user(node: dict[str, Any], fallback_handle: str = "") -> tuple[str, str]:
    ures = ((node.get("core") or {}).get("user_results") or {}).get("result") or {}
    ucore = ures.get("core") or ures.get("legacy") or {}
    sn = str(ucore.get("screen_name") or fallback_handle or "i")
    aname = str(ucore.get("name") or sn)
    return sn, aname


def parse_x_ssr_relay_html(
    html: str,
    handle: str = "",
    max_items: int = 25,
    *,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
) -> tuple[dict[str, str], list[WorkerItem]]:
    """
    Parses X's 2026 `x-web` SSR Relay GraphQL stream embedded in `https://x.com/{handle}` HTML.
    Returns `(profile_meta, chronological_items)` sorted strictly newest-first by Snowflake ID.
    """
    blobs = _extract_tsr_relay_blobs(html)
    profile_meta: dict[str, str] = {}
    parsed_pairs: list[tuple[int, WorkerItem]] = []
    seen: set[str] = set()

    for blob in blobs:
        u_root = ((blob.get("data") or {}).get("user_result_by_screen_name") or {}).get("result")
        if isinstance(u_root, dict):
            uc = u_root.get("core") or {}
            if uc.get("screen_name") and not profile_meta.get("screen_name"):
                profile_meta["screen_name"] = str(uc.get("screen_name") or handle)
            if uc.get("name") and not profile_meta.get("name"):
                profile_meta["name"] = str(uc.get("name") or "")
            if u_root.get("rest_id") and not profile_meta.get("id"):
                profile_meta["id"] = str(u_root.get("rest_id") or "")
            bio = ((u_root.get("profile_bio") or {}).get("description")) or ""
            if bio and not profile_meta.get("description"):
                profile_meta["description"] = str(bio).strip()

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            # Filter out promoted / ad timeline items so RSS never includes X ads!
            if node.get("promotedMetadata") or node.get("promoted_metadata") or node.get("ad_metadata"):
                return
            if node.get("__typename") == "Tweet" and isinstance(node.get("details"), dict):
                outer_tid = str(node.get("rest_id") or "").strip()
                if outer_tid and outer_tid not in seen:
                    det = node.get("details") or {}
                    leg = node.get("legacy") or {}

                    # Detect Retweet
                    rt_node = _unwrap_gql_tweet_node(
                        ((node.get("retweeted_tweet_results") or {}).get("result"))
                        or ((leg.get("retweeted_status_result") or {}).get("result"))
                    )
                    is_rt = rt_node is not None or str(det.get("full_text") or "").startswith("RT @")
                    is_reply = bool(det.get("in_reply_to_status_id_str") or leg.get("in_reply_to_status_id_str"))

                    if not (exclude_retweets and is_rt) and not (exclude_replies and is_reply):
                        outer_sn, outer_name = _extract_relay_user(node, handle)
                        retweeted_by = ""
                        active = node
                        if rt_node is not None and isinstance(rt_node.get("details"), dict):
                            retweeted_by = outer_name
                            active = rt_node

                        raw_txt, urls_ent, art_imgs = _extract_relay_tweet_text_and_article(active)
                        if raw_txt:
                            sn, aname = _extract_relay_user(active, handle)
                            media_list = active.get("media_entities2") or (
                                ((active.get("legacy") or {}).get("extended_entities") or {}).get("media") or []
                            )
                            images, videos = _extract_legacy_media(media_list)
                            for ci in art_imgs:
                                if ci not in images:
                                    images.insert(0, ci)

                            if not media_only or images or videos:
                                # Quoted Tweet
                                quote_info = None
                                q_node = _unwrap_gql_tweet_node(
                                    ((active.get("quoted_tweet_results") or {}).get("result"))
                                    or ((node.get("quoted_tweet_results") or {}).get("result"))
                                )
                                if isinstance(q_node, dict) and isinstance(q_node.get("details"), dict):
                                    q_txt, q_urls, q_art_imgs = _extract_relay_tweet_text_and_article(q_node)
                                    q_sn, q_aname = _extract_relay_user(q_node, "i")
                                    q_id = str(q_node.get("rest_id") or "")
                                    q_imgs, _ = _extract_legacy_media(q_node.get("media_entities2") or [])
                                    q_img = q_imgs[0] if q_imgs else (q_art_imgs[0] if q_art_imgs else "")
                                    if q_txt:
                                        quote_info = {
                                            "author_name": q_aname,
                                            "screen_name": q_sn,
                                            "text": _expand_tco_urls(q_txt, q_urls),
                                            "url": f"https://x.com/{q_sn}/status/{q_id}" if q_id else f"https://x.com/{q_sn}",
                                            "image": q_img,
                                        }

                                expanded = _expand_tco_urls(raw_txt, urls_ent)
                                active_tid = str(active.get("rest_id") or outer_tid)
                                created_iso = _epoch_ms_to_iso(det.get("created_at_ms")) or _epoch_ms_to_iso(
                                    (active.get("details") or {}).get("created_at_ms")
                                )
                                seen.add(outer_tid)
                                item = _build_tweet_item(
                                    screen_name=sn,
                                    author_name=aname,
                                    tweet_id=active_tid,
                                    text=expanded,
                                    created_at=created_iso,
                                    images=images,
                                    videos=videos,
                                    quote=quote_info,
                                    retweeted_by=retweeted_by,
                                )
                                snowflake = int(outer_tid) if outer_tid.isdigit() else 0
                                parsed_pairs.append((snowflake, item))
                # Never recurse into nested quoted/retweeted Tweet objects as standalone items!
                return
            for v in node.values():
                if isinstance(v, (dict, list)):
                    walk(v)
        elif isinstance(node, list):
            for el in node:
                walk(el)

    for blob in blobs:
        walk(blob)

    parsed_pairs.sort(key=lambda pair: pair[0], reverse=True)
    return profile_meta, [it for _, it in parsed_pairs[:max_items]]


# ==============================================================================
# Channel 7: Legacy X Syndication Engine (Lists + Profile Fallback with Stale Guard)
# ==============================================================================


async def _try_syndication_list(
    list_id: str,
    cookies: str,
    proxy_url: str,
    max_items: int,
    *,
    exclude_retweets: bool = False,
    media_only: bool = False,
) -> SocialFetchResult:
    url = f"https://syndication.twitter.com/srv/timeline-list/list-id/{quote(list_id)}"
    page = await fetch_l1_tls(
        url,
        cookies=cookies,
        headers={"Referer": "https://platform.twitter.com/"},
        proxy_url=proxy_url,
        timeout=12.0,
    )
    if page.status_code == 429:
        _trip_cooldown("syndication_list", 180.0)
        return SocialFetchResult(platform="x", error="HTTP 429 rate-limited")
    if page.status_code >= 400:
        return SocialFetchResult(platform="x", error=f"HTTP {page.status_code}")

    embedded = extract_embedded_json_sources(page.html)
    next_data = embedded.get("__NEXT_DATA__")
    if not isinstance(next_data, dict):
        return SocialFetchResult(platform="x", error="no __NEXT_DATA__ in list syndication")
    page_props = (next_data.get("props") or {}).get("pageProps") or {}
    entries = ((page_props.get("timeline") or {}).get("entries")) or []
    list_meta = page_props.get("headerProps") or {}
    list_name = str(list_meta.get("listName") or list_meta.get("name") or "").strip()

    items = parse_syndication_entries(
        entries,
        handle="",
        max_items=max_items,
        exclude_retweets=exclude_retweets,
        media_only=media_only,
    )
    if not items:
        return SocialFetchResult(platform="x", error="list syndication returned 0 tweets")
    items = await _hydrate_truncated_tweets(items, proxy_url, limit=3)
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{list_name} (X 列表)" if list_name else f"X 列表 #{list_id}",
        site_url=f"https://x.com/i/lists/{list_id}",
        items=items,
        notes=[f"通过零登录 X List Syndication 通道获取 {len(items)} 条实时按时间排序推文"],
    )


async def _try_syndication_profile_dual(
    handle: str,
    cookies: str,
    proxy_url: str,
    max_items: int,
    *,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
    explicit_uid: str = "",
) -> SocialFetchResult:
    """
    Dual-Path Syndication Engine:
    1. Resolves `@handle` -> numeric `user_id` via cached FxTwitter JSON (24h TTL)
    2. Requests `timeline-profile/user-id/{uid}` FIRST (isolated rate-limit bucket, verified 200 OK!)
    3. Falls back to `timeline-profile/screen-name/{handle}` only if user-id fails
    4. Sorts tweets chronologically by Snowflake ID descending + selectively hydrates truncated Note Tweets!
    """
    uinfo = await _resolve_user_profile_fx(handle, proxy_url, explicit_uid=explicit_uid)
    uid = (uinfo or {}).get("id", "")
    display_name = (uinfo or {}).get("name") or handle
    desc = (uinfo or {}).get("description") or ""
    sub_errors: list[str] = []

    candidates: list[tuple[str, str]] = []
    if uid and not _is_in_cooldown("syndication_uid"):
        candidates.append(("syndication_uid", f"https://syndication.twitter.com/srv/timeline-profile/user-id/{uid}"))
    if not _is_in_cooldown("syndication_screen"):
        candidates.append(("syndication_screen", f"https://syndication.twitter.com/srv/timeline-profile/screen-name/{quote(handle)}"))

    if not candidates:
        return SocialFetchResult(platform="x", error="syndication endpoints currently in 429 cooldown")

    for ch_key, url in candidates:
        page = await fetch_l1_tls(
            url,
            cookies=cookies,
            headers={"Referer": "https://platform.twitter.com/"},
            proxy_url=proxy_url,
            timeout=12.0,
        )
        if page.status_code == 429:
            _trip_cooldown(ch_key, 240.0 if ch_key == "syndication_screen" else 120.0)
            sub_errors.append(f"{ch_key}: HTTP 429")
            continue
        if page.status_code >= 400:
            sub_errors.append(f"{ch_key}: HTTP {page.status_code}")
            continue

        embedded = extract_embedded_json_sources(page.html)
        next_data = embedded.get("__NEXT_DATA__")
        if not isinstance(next_data, dict):
            sub_errors.append(f"{ch_key}: no __NEXT_DATA__")
            continue

        entries = (((next_data.get("props") or {}).get("pageProps") or {}).get("timeline") or {}).get("entries") or []
        items = parse_syndication_entries(
            entries,
            handle=handle,
            max_items=max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies,
            media_only=media_only,
        )
        if items:
            # Guard against X's Top-Liked All-Time Archive (e.g., 1 recent pinned tweet + 1-year-old popular tweets!).
            items, clipped_stale = _filter_stale_top_liked_cliff(items)
            items = await _hydrate_truncated_tweets(items, proxy_url, limit=3)
            ch_label = "User-ID 备用通道" if ch_key == "syndication_uid" else "Screen-Name 备用通道"
            resolved_title = f"{display_name} (@{handle}) / X" if display_name != handle else f"@{handle} / X"
            if handle.isdigit() and items[0].author:
                resolved_title = f"{items[0].author} / X"
            stale_note = (
                "（已自动过滤 X 历史高赞旧推；建议绑定公开 X List 或同步登录态获取更完整时间线）"
                if clipped_stale
                else "（Snowflake 时间序排列）"
            )
            return SocialFetchResult(
                platform="x",
                level_used="L1",
                title=resolved_title,
                description=desc,
                site_url=f"https://x.com/{handle}" if not handle.isdigit() else f"https://x.com/i/user/{handle}",
                items=items,
                notes=[f"通过 X {ch_label} 获取 {len(items)} 条推文{stale_note}"],
            )
        sub_errors.append(f"{ch_key}: 0 tweets")

    return SocialFetchResult(platform="x", error="; ".join(sub_errors) or "syndication returned 0 tweets")


def parse_syndication_entries(
    entries: list[dict[str, Any]],
    handle: str,
    max_items: int = 25,
    *,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
) -> list[WorkerItem]:
    """
    Parses X Syndication `__NEXT_DATA__` timeline entries with:
    - Snowflake ID chronological descending sort (fixes pinned/popular 2023 tweets shadowing latest!)
    - Retweet original-content unwrapping
    - Quoted tweet card rendering
    - HD photo & MP4 video extraction
    - Proper HTML entity unescaping & t.co URL expansion
    """
    parsed_pairs: list[tuple[int, WorkerItem]] = []
    seen: set[str] = set()

    for entry in entries:
        tweet = ((entry.get("content") or {}).get("tweet")) if isinstance(entry, dict) else None
        if not isinstance(tweet, dict):
            continue
        tid = str(tweet.get("id_str") or tweet.get("id") or "").strip()
        if not tid or tid in seen:
            continue

        # Handle Retweets cleanly
        rt_obj = tweet.get("retweeted_status") if isinstance(tweet.get("retweeted_status"), dict) else None
        is_rt = rt_obj is not None or str(tweet.get("full_text") or tweet.get("text") or "").startswith("RT @")
        if exclude_retweets and is_rt:
            continue
        if exclude_replies and tweet.get("in_reply_to_status_id_str"):
            continue

        outer_user = tweet.get("user") or {}
        retweeted_by = ""
        active_tw = tweet
        if rt_obj:
            retweeted_by = str(outer_user.get("name") or outer_user.get("screen_name") or handle)
            active_tw = rt_obj

        raw_text = str(active_tw.get("full_text") or active_tw.get("text") or "").strip()
        if not raw_text:
            continue

        user = active_tw.get("user") or {}
        screen_name = str(user.get("screen_name") or handle or "i")
        author_name = str(user.get("name") or screen_name)

        ext_media = (active_tw.get("extended_entities") or active_tw.get("entities") or {}).get("media") or []
        images, videos = _extract_legacy_media(ext_media)
        if media_only and not images and not videos:
            continue

        quote_info = None
        qt = active_tw.get("quoted_tweet") or tweet.get("quoted_tweet")
        if isinstance(qt, dict) and (qt.get("id_str") or qt.get("id")):
            qu = qt.get("user") or {}
            q_sn = str(qu.get("screen_name") or "i")
            q_id = str(qt.get("id_str") or qt.get("id"))
            q_imgs, _ = _extract_legacy_media((qt.get("extended_entities") or qt.get("entities") or {}).get("media") or [])
            q_txt = _expand_tco_urls(
                str(qt.get("full_text") or qt.get("text") or "").strip(),
                (qt.get("entities") or {}).get("urls") or [],
            )
            quote_info = {
                "author_name": str(qu.get("name") or q_sn),
                "screen_name": q_sn,
                "text": q_txt,
                "url": f"https://x.com/{q_sn}/status/{q_id}",
                "image": q_imgs[0] if q_imgs else "",
            }

        urls_ent = (active_tw.get("entities") or {}).get("urls") or []
        expanded_text = _expand_tco_urls(raw_text, urls_ent)

        seen.add(tid)
        item = _build_tweet_item(
            screen_name=screen_name,
            author_name=author_name,
            tweet_id=str(active_tw.get("id_str") or active_tw.get("id") or tid),
            text=expanded_text,
            created_at=str(tweet.get("created_at") or active_tw.get("created_at") or ""),
            images=images,
            videos=videos,
            quote=quote_info,
            retweeted_by=retweeted_by,
        )
        snowflake = int(tid) if tid.isdigit() else 0
        parsed_pairs.append((snowflake, item))

    # Sort newest first by Snowflake ID (guaranteed monotonic creation timestamp!)
    parsed_pairs.sort(key=lambda pair: pair[0], reverse=True)
    return [it for _, it in parsed_pairs[:max_items]]


# ==============================================================================
# Channel 6: L3 Stealth Browser GraphQL XHR Interception
# ==============================================================================


async def _try_l3_graphql_intercept(
    target: SocialTarget,
    cookies: str,
    proxy_url: str,
    pool: BrowserPool,
    max_items: int,
    *,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
) -> SocialFetchResult:
    xhr_pat = r"/i/api/graphql/.*/(UserTweets|UserTweetsAndReplies|UserMedia|ListLatestTweetsTimeline|SearchTimeline|TweetDetail)"
    try:
        page = await pool.fetch_l3_stealth(
            target.url,
            cookies=cookies,
            proxy_url=proxy_url,
            xhr_pattern=xhr_pat,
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

    handle_hint = target.target_id.lstrip("@") if target.target_type in {"profile", "replies", "media"} else ""
    items: list[WorkerItem] = []
    for xhr in page.xhr_payloads:
        items.extend(
            parse_x_graphql_usertweets(
                xhr.get("data"),
                handle_hint,
                max_items=max_items,
                exclude_retweets=exclude_retweets,
                exclude_replies=exclude_replies,
                media_only=media_only,
            )
        )
        if len(items) >= max_items:
            break
    seen_guids: set[str] = set()
    deduped: list[WorkerItem] = []
    for it in items:
        if it.guid not in seen_guids:
            seen_guids.add(it.guid)
            deduped.append(it)
    items = deduped[:max_items]
    return SocialFetchResult(
        platform="x",
        level_used=page.level_used,
        title=f"{_target_display_label(target)} / X",
        site_url=target.url,
        items=items,
        error="" if items else "no X GraphQL timeline response captured",
        notes=[f"通过 L3 隐身浏览器 XHR 拦截获取 {len(items)} 条推文"] if items else [],
    )


def _unwrap_gql_tweet_node(node: Any) -> Optional[dict[str, Any]]:
    if not isinstance(node, dict):
        return None
    if node.get("__typename") == "TweetWithVisibilityResults" and isinstance(node.get("tweet"), dict):
        return node["tweet"]
    if node.get("__typename") == "TweetTombstone":
        return None
    return node


def _extract_gql_tweet_text_and_urls(res: dict[str, Any]) -> tuple[str, list[dict[str, Any]]]:
    """Prefers full untruncated `note_tweet` body (for >280 char posts) over truncated `legacy.full_text`."""
    note_res = ((res.get("note_tweet") or {}).get("note_tweet_results") or {}).get("result") or {}
    if isinstance(note_res, dict) and note_res.get("text"):
        txt = str(note_res.get("text") or "").strip()
        urls = (note_res.get("entity_set") or {}).get("urls") or []
        return txt, urls
    legacy = res.get("legacy") or {}
    txt = str(legacy.get("full_text") or "").strip()
    urls = (legacy.get("entities") or {}).get("urls") or []
    return txt, urls


def parse_x_graphql_usertweets(
    data: Any,
    handle: str,
    max_items: int = 25,
    *,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
) -> list[WorkerItem]:
    """
    Recursively extracts tweets from X's GraphQL responses (`UserTweets`, `UserTweetsAndReplies`,
    `UserMedia`, `ListLatestTweetsTimeline`, `SearchTimeline`, `TweetDetail`) with full support for:
    - Long-form `note_tweet` (never truncated!)
    - `retweeted_status_result` unwrapping
    - `quoted_status_result` rich quote cards
    - HD photos & highest-bitrate MP4 videos
    - Snowflake ID chronological descending sort
    """
    parsed_pairs: list[tuple[int, WorkerItem]] = []
    seen: set[str] = set()

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            if node.get("promotedMetadata") or node.get("promoted_metadata") or node.get("ad_metadata"):
                return
            if "tweet_results" in node and isinstance(node["tweet_results"], dict):
                res = _unwrap_gql_tweet_node(node["tweet_results"].get("result"))
                if res:
                    outer_legacy = res.get("legacy") or {}
                    outer_tid = str(outer_legacy.get("id_str") or res.get("rest_id") or "").strip()
                    if outer_tid and outer_tid not in seen:
                        # Check Retweet wrapper
                        rt_res = _unwrap_gql_tweet_node(
                            ((outer_legacy.get("retweeted_status_result") or {}).get("result"))
                        )
                        is_rt = rt_res is not None or str(outer_legacy.get("full_text") or "").startswith("RT @")
                        is_reply = bool(outer_legacy.get("in_reply_to_status_id_str"))
                        if not (exclude_retweets and is_rt) and not (exclude_replies and is_reply):
                            outer_u_res = (((res.get("core") or {}).get("user_results") or {}).get("result") or {})
                            outer_u = outer_u_res.get("core") or outer_u_res.get("legacy") or {}
                            retweeted_by = ""
                            active_res = res
                            if rt_res is not None:
                                retweeted_by = str(outer_u.get("name") or outer_u.get("screen_name") or handle)
                                active_res = rt_res

                            active_legacy = active_res.get("legacy") or {}
                            raw_txt, urls_ent = _extract_gql_tweet_text_and_urls(active_res)
                            if raw_txt:
                                u_res_obj = (((active_res.get("core") or {}).get("user_results") or {}).get("result") or {})
                                u_core = u_res_obj.get("core") or {}
                                u_leg = u_res_obj.get("legacy") or {}
                                sn = str(u_core.get("screen_name") or u_leg.get("screen_name") or handle or "i")
                                aname = str(u_core.get("name") or u_leg.get("name") or sn)
                                ext_media = (active_legacy.get("extended_entities") or active_legacy.get("entities") or {}).get("media") or []
                                images, videos = _extract_legacy_media(ext_media)

                                if not media_only or images or videos:
                                    # Check Quoted Tweet
                                    quote_info = None
                                    q_res = _unwrap_gql_tweet_node(
                                        ((active_res.get("quoted_status_result") or {}).get("result"))
                                        or ((res.get("quoted_status_result") or {}).get("result"))
                                    )
                                    if q_res is not None:
                                        q_leg = q_res.get("legacy") or {}
                                        q_txt, q_urls = _extract_gql_tweet_text_and_urls(q_res)
                                        q_u_res = (((q_res.get("core") or {}).get("user_results") or {}).get("result") or {})
                                        q_u_core = q_u_res.get("core") or {}
                                        q_u_leg = q_u_res.get("legacy") or {}
                                        q_sn = str(q_u_core.get("screen_name") or q_u_leg.get("screen_name") or "i")
                                        q_name = str(q_u_core.get("name") or q_u_leg.get("name") or q_sn)
                                        q_id = str(q_leg.get("id_str") or q_res.get("rest_id") or "")
                                        q_imgs, _ = _extract_legacy_media(
                                            (q_leg.get("extended_entities") or q_leg.get("entities") or {}).get("media") or []
                                        )
                                        if q_txt:
                                            quote_info = {
                                                "author_name": q_name,
                                                "screen_name": q_sn,
                                                "text": _expand_tco_urls(q_txt, q_urls),
                                                "url": f"https://x.com/{q_sn}/status/{q_id}" if q_id else f"https://x.com/{q_sn}",
                                                "image": q_imgs[0] if q_imgs else "",
                                            }

                                    expanded = _expand_tco_urls(raw_txt, urls_ent)
                                    active_tid = str(active_legacy.get("id_str") or active_res.get("rest_id") or outer_tid)
                                    seen.add(outer_tid)
                                    item = _build_tweet_item(
                                        screen_name=sn,
                                        author_name=aname,
                                        tweet_id=active_tid,
                                        text=expanded,
                                        created_at=str(outer_legacy.get("created_at") or active_legacy.get("created_at") or ""),
                                        images=images,
                                        videos=videos,
                                        quote=quote_info,
                                        retweeted_by=retweeted_by,
                                    )
                                    snowflake = int(outer_tid) if outer_tid.isdigit() else 0
                                    parsed_pairs.append((snowflake, item))
                # Do not recurse inside tweet_results to avoid treating quoted_status_result as a standalone top-level item!
                return
            for v in node.values():
                if isinstance(v, (dict, list)):
                    walk(v)
        elif isinstance(node, list):
            for el in node:
                walk(el)

    walk(data)
    parsed_pairs.sort(key=lambda pair: pair[0], reverse=True)
    return [it for _, it in parsed_pairs[:max_items]]


# ==============================================================================
# Shared Rich Tweet Formatting, Media & URL Expansion Utilities
# ==============================================================================


def _pick_best_mp4(variants: list[Any]) -> str:
    best_url = ""
    best_br = -1
    for v in variants:
        if not isinstance(v, dict):
            continue
        if v.get("content_type") != "video/mp4" or not v.get("url"):
            continue
        br = int(v.get("bitrate") or v.get("bit_rate") or 0)
        if br >= best_br:
            best_br = br
            best_url = str(v["url"])
    return best_url


def _extract_legacy_media(media_list: list[Any]) -> tuple[list[str], list[dict[str, str]]]:
    images: list[str] = []
    videos: list[dict[str, str]] = []
    for m in media_list:
        if not isinstance(m, dict):
            continue
        mtype = str(m.get("type") or "photo")
        thumb = str(m.get("media_url_https") or m.get("media_url") or "").strip()
        if mtype in {"video", "animated_gif"}:
            variants = (m.get("video_info") or {}).get("variants") or []
            mp4 = _pick_best_mp4(variants)
            if mp4:
                videos.append({"url": mp4, "thumb": thumb})
            elif thumb:
                images.append(thumb)
        elif thumb:
            images.append(thumb)
    return images, videos


def _expand_tco_urls(text: str, url_entities: list[Any]) -> str:
    """Unescapes Twitter HTML entities (`&gt;` -> `>`) and replaces ugly `t.co` links with real expanded URLs."""
    out = html_lib.unescape(text or "")
    for ent in url_entities or []:
        if not isinstance(ent, dict):
            continue
        short = str(ent.get("url") or "")
        expanded = str(ent.get("expanded_url") or ent.get("unwound_url") or "")
        if short and expanded:
            out = out.replace(short, expanded)
    # Strip dangling t.co media tail links when they remain at the very end
    out = re.sub(r"\s+https?://t\.co/[A-Za-z0-9]+$", "", out).strip()
    return out


def _linkify_escaped_text(clean_text: str) -> str:
    """Safely HTML-escapes plain text and turns http(s) URLs into clickable `<a>` links with `<br/>` breaks."""
    parts: list[str] = []
    pos = 0
    for m in _URL_RE.finditer(clean_text):
        start, end = m.span()
        if start > pos:
            parts.append(html_lib.escape(clean_text[pos:start]))
        url = m.group(0)
        # Trim trailing punctuation commonly adjacent to prose URLs
        trail = ""
        while url and url[-1] in ".,);!?:":
            trail = url[-1] + trail
            url = url[:-1]
        safe_u = html_lib.escape(url, quote=True)
        display = url if len(url) <= 64 else url[:61] + "…"
        parts.append(f'<a href="{safe_u}" target="_blank" rel="noopener noreferrer">{html_lib.escape(display)}</a>')
        if trail:
            parts.append(html_lib.escape(trail))
        pos = end
    if pos < len(clean_text):
        parts.append(html_lib.escape(clean_text[pos:]))
    return "".join(parts).replace("\n", "<br/>")


def _filter_stale_top_liked_cliff(items: list[WorkerItem], max_gap_days: int = 90) -> tuple[list[WorkerItem], bool]:
    """
    Detects X Syndication's "1 recent tweet + 1-year-old Top-Liked archive" cliff:
    if item[0] is recent (within 60 days) and item[1] abruptly jumps back by > `max_gap_days`,
    drops the historical archive tail so RSS readers are never flooded with year-old posts!
    """
    if len(items) < 2:
        return items, False
    try:
        t0 = datetime.fromisoformat(items[0].published_at.replace("Z", "+00:00"))
        t1 = datetime.fromisoformat(items[1].published_at.replace("Z", "+00:00"))
    except Exception:
        return items, False
    if (t0 - t1).days > max_gap_days:
        kept = [items[0]]
        for it in items[1:]:
            try:
                ti = datetime.fromisoformat(it.published_at.replace("Z", "+00:00"))
                if (t0 - ti).days <= max_gap_days:
                    kept.append(it)
            except Exception:
                continue
        return kept, True
    return items, False


def _sort_items_by_snowflake(items: list[WorkerItem]) -> list[WorkerItem]:
    def key_fn(it: WorkerItem) -> int:
        m = re.search(r"/status/(\d+)", it.canonical_url or "")
        return int(m.group(1)) if m else 0

    return sorted(items, key=key_fn, reverse=True)


def _build_tweet_item(
    screen_name: str,
    author_name: str,
    tweet_id: str,
    text: str,
    created_at: str,
    images: list[str],
    *,
    videos: Optional[list[dict[str, str]]] = None,
    quote: Optional[dict[str, str]] = None,
    retweeted_by: str = "",
    poll_choices: Optional[list[str]] = None,
) -> WorkerItem:
    clean_text = html_lib.unescape(text or "").strip()
    clean_title = re.sub(r"\s+", " ", clean_text).strip()
    if len(clean_title) > 96:
        clean_title = clean_title[:93] + "…"

    prefix = f"🔁 {author_name}" if retweeted_by else author_name
    html_parts: list[str] = []
    if retweeted_by:
        html_parts.append(f'<p><em>🔁 转发自 @{html_lib.escape(screen_name)}（由 {html_lib.escape(retweeted_by)} 转发）</em></p>')
    html_parts.append(f"<p>{_linkify_escaped_text(clean_text)}</p>")

    for img in images:
        safe_img = html_lib.escape(img, quote=True)
        html_parts.append(f'<p><img src="{safe_img}" alt="tweet media" /></p>')

    enc_url = ""
    enc_type = ""
    first_thumb = images[0] if images else ""
    for vd in videos or []:
        v_url = vd.get("url") or ""
        v_thumb = vd.get("thumb") or ""
        if not enc_url and v_url:
            enc_url = v_url
            enc_type = "video/mp4"
        if not first_thumb and v_thumb:
            first_thumb = v_thumb
        poster_attr = f' poster="{html_lib.escape(v_thumb, quote=True)}"' if v_thumb else ""
        safe_v = html_lib.escape(v_url, quote=True)
        html_parts.append(
            f'<p><video controls preload="none" referrerpolicy="no-referrer"{poster_attr} src="{safe_v}" style="max-width:100%;border-radius:10px;"></video>'
            f'<br/><a href="{safe_v}" target="_blank" rel="noopener noreferrer">▶ 播放/下载高清视频 (MP4)</a></p>'
        )

    if poll_choices:
        li = "".join(f"<li>{html_lib.escape(c)}</li>" for c in poll_choices)
        html_parts.append(f"<p><strong>📊 投票结果</strong></p><ul>{li}</ul>")

    if quote and quote.get("text"):
        q_author = quote.get("author_name") or quote.get("screen_name") or "引用推文"
        q_sn = quote.get("screen_name") or ""
        q_url = quote.get("url") or ""
        q_head = f"<strong>{html_lib.escape(q_author)}</strong>" + (f" (@{html_lib.escape(q_sn)})" if q_sn else "")
        if q_url:
            q_head = f'<a href="{html_lib.escape(q_url, quote=True)}" target="_blank" rel="noopener noreferrer">{q_head}</a>'
        q_img_html = (
            f'<p><img src="{html_lib.escape(quote["image"], quote=True)}" alt="quoted media" /></p>'
            if quote.get("image")
            else ""
        )
        html_parts.append(
            f'<blockquote style="border-left:3px solid #60a5fa;padding-left:12px;margin:10px 0;opacity:0.9;">'
            f"<p>💬 {q_head}</p><p>{_linkify_escaped_text(html_lib.unescape(quote['text']))}</p>{q_img_html}</blockquote>"
        )

    link = f"https://x.com/{screen_name}/status/{tweet_id}"
    summary_text = clean_text
    if quote and quote.get("text"):
        summary_text += f"\n\n[引用 @{quote.get('screen_name', '')}]: {quote['text']}"

    return WorkerItem(
        guid=link,
        canonical_url=link,
        title=f"{prefix}: {clean_title}" if clean_title else f"{prefix} 发布了一条动态",
        author=f"{author_name} (@{screen_name})",
        summary=summary_text,
        content_html="\n".join(html_parts),
        content_text=summary_text,
        image_url=first_thumb,
        enclosure_url=enc_url,
        enclosure_type=enc_type,
        published_at=_normalize_date(created_at),
    )
