from __future__ import annotations

import asyncio
from collections import OrderedDict
from datetime import datetime, timezone
import hashlib
import html as html_lib
import math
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
from app.social.x_news import (
    clear_x_news_caches,
    fetch_x_news_zero_cookie,
    parse_x_api_v2_news,
    parse_x_graphql_news,
)
from app.social.x_search import (
    clear_x_search_caches,
    fetch_x_gnews_search,
    fetch_x_trends,
    get_decode_cache_size,
    normalize_trend_region,
)

logger = logging.getLogger("rssbar.social.x")

# Standard public web client Bearer token embedded in X's web bundle (non-secret app identifier).
_X_WEB_BEARER = (
    "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs"
    "%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA"
)

# Verified baseline GraphQL operation queryIds (snapshot 2026-12-19). At runtime they are layered under:
#   community daily manifest  <  live authenticated JS bundle scan  <  `X_GRAPHQL_QUERY_IDS` env override
# and transparently refreshed on HTTP 404 / "missing queryId" rotation.
_DEFAULT_GQL_QUERY_IDS: dict[str, str] = {
    "UserByScreenName": "AMIBMjtxEEATh4z8V9GtRg",
    "UserTweets": "mN2hRhHZqFTDnh7vOo1O7A",
    "UserTweetsAndReplies": "JttRpZ1SFc67ffAiIdivOw",
    "UserMedia": "o3AFZstutfMe1EMu7T_Rqg",
    "ListLatestTweetsTimeline": "7yT614JXCjkdG42WhigQ6A",
    "SearchTimeline": "sWZ1gDRWJeyq091NSuyu8A",
    "TweetDetail": "lAupyVZsL-_LtGuRfwzAaQ",
    "TweetResultByRestId": "U8lc5aomF5krJzZ9vJ9wxg",
    "ExploreSidebar": "551DyBC7evwOWBkfOPiEew",
    "ExplorePage": "pacRL-pH8WzSkAzhWAJoGQ",
}

# Community-maintained, daily auto-regenerated manifest of X web GraphQL queryIds + feature flags.
# Override with `X_GRAPHQL_MANIFEST_URL` (set to `off` to disable entirely).
_DEFAULT_GQL_MANIFEST_URL = "https://raw.githubusercontent.com/fa0311/TwitterInternalAPIDocument/master/docs/json/API.json"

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

# Smart scoped circuit breaker: scoped_key -> monotonic expiry timestamp.
# Keys are `channel` (direct egress, no account) or `channel|e:<egress-fp>|a:<account-fp>` so that a 429 on one
# proxy egress / one credential never blocks other egresses or accounts.
_CHANNEL_COOLDOWN: dict[str, float] = {}
# Consecutive-trip strikes for exponential backoff: scoped_key -> (strikes, last_trip_monotonic).
_COOLDOWN_STRIKES: dict[str, tuple[int, float]] = {}
_COOLDOWN_MAX_KEYS = 256
_COOLDOWN_MAX_SEC = 1800.0
_COOLDOWN_STRIKE_WINDOW_SEC = 1800.0

# Dynamic GraphQL queryId cache (refreshed every 6h or on 404 rotation).
_GQL_ID_CACHE: dict[str, str] = {}
_GQL_ID_REFRESHED_AT: float = 0.0
_GQL_ID_TTL_SEC = 6 * 3600
_GQL_FORCE_REFRESH_MIN_GAP_SEC = 600.0
_GQL_LAST_FORCE_REFRESH: float = -1e9
_GQL_ID_SOURCES: dict[str, str] = {}
# Per-operation feature flags learned from the manifest & from X's "features cannot be null" 400 errors.
_GQL_FEATURES_CACHE: dict[str, dict[str, Any]] = {}
_GQL_FEATURE_PATCH: dict[str, bool] = {}
_GQL_DISCOVERY_LOCKS: dict[int, asyncio.Lock] = {}

# x.com SSR Relay health (exposed in diagnostics so the panel can explain why the channel is idle).
_SSR_HEALTH: dict[str, Any] = {"state": "unknown", "at": 0.0, "detail": ""}

# Hydrated long-form tweet cache: tweet_id -> (monotonic_ts, WorkerItem | None for negative cache).
_HYDRATE_CACHE: OrderedDict[str, tuple[float, Optional[WorkerItem]]] = OrderedDict()
_HYDRATE_CACHE_MAX = 384
_HYDRATE_CACHE_TTL_SEC = 12 * 3600
# A failed anonymous-provider request slower than this signals a degraded upstream (park it instead of stacking).
_SLOW_FAILURE_SEC = 4.5


def clear_x_caches() -> None:
    """Clears in-memory X caches & circuit breakers (useful for tests or manual resets)."""
    global _GQL_ID_REFRESHED_AT, _GQL_LAST_FORCE_REFRESH
    _USER_CACHE.clear()
    _CHANNEL_COOLDOWN.clear()
    _COOLDOWN_STRIKES.clear()
    _GQL_ID_CACHE.clear()
    _GQL_ID_SOURCES.clear()
    _GQL_FEATURES_CACHE.clear()
    _GQL_FEATURE_PATCH.clear()
    _GQL_ID_REFRESHED_AT = 0.0
    _GQL_LAST_FORCE_REFRESH = -1e9
    _GQL_REFRESH_TASKS.clear()
    _HYDRATE_CACHE.clear()
    clear_x_search_caches()
    clear_x_news_caches()
    _SSR_HEALTH.update({"state": "unknown", "at": 0.0, "detail": ""})


def _fp(value: str) -> str:
    """Stable, non-reversible short fingerprint of a secret / proxy URL (never logged or exposed raw)."""
    v = (value or "").strip()
    if not v:
        return ""
    return hashlib.sha256(v.encode("utf-8", "ignore")).hexdigest()[:10]


def _ck(channel: str, *, egress: str = "", account: str = "") -> str:
    """Builds a scoped circuit-breaker key. Direct egress + no account collapses to the bare channel name."""
    parts = [channel]
    if egress and egress.strip():
        parts.append(f"e:{_fp(egress)}")
    if account and account.strip():
        parts.append(f"a:{_fp(account)}")
    return "|".join(parts)


def _is_in_cooldown(key: str) -> bool:
    until = _CHANNEL_COOLDOWN.get(key, 0.0)
    if until <= 0:
        return False
    if time.monotonic() >= until:
        _CHANNEL_COOLDOWN.pop(key, None)
        return False
    return True


def _cooldown_remaining(key: str) -> int:
    until = _CHANNEL_COOLDOWN.get(key, 0.0)
    return max(0, int(until - time.monotonic()))


def _trip_cooldown(key: str, seconds: float, *, escalate: bool = True) -> float:
    """Opens the breaker for `key`; repeated trips inside 30 min back off exponentially (capped at 30 min)."""
    now = time.monotonic()
    # Prune expired entries & enforce upper bound so cooldown/strike maps never grow unbounded.
    for k in [k2 for k2, exp in _CHANNEL_COOLDOWN.items() if exp <= now]:
        _CHANNEL_COOLDOWN.pop(k, None)
    for k in [k2 for k2, (_, ts) in _COOLDOWN_STRIKES.items() if now - ts > _COOLDOWN_STRIKE_WINDOW_SEC]:
        _COOLDOWN_STRIKES.pop(k, None)
    while len(_CHANNEL_COOLDOWN) >= _COOLDOWN_MAX_KEYS:
        oldest = min(_CHANNEL_COOLDOWN, key=_CHANNEL_COOLDOWN.get)  # type: ignore[arg-type]
        _CHANNEL_COOLDOWN.pop(oldest, None)
    while len(_COOLDOWN_STRIKES) >= _COOLDOWN_MAX_KEYS:
        _COOLDOWN_STRIKES.pop(next(iter(_COOLDOWN_STRIKES)), None)

    base = max(10.0, float(seconds))
    prev = _COOLDOWN_STRIKES.get(key)
    if escalate:
        strikes = 1
        if prev and now - prev[1] <= _COOLDOWN_STRIKE_WINDOW_SEC:
            strikes = min(prev[0] + 1, 8)
        _COOLDOWN_STRIKES[key] = (strikes, now)
        duration = min(max(base, _COOLDOWN_MAX_SEC), base * (2 ** (strikes - 1)))
    else:
        # Sympathetic (sibling) trips never reset an already-escalated strike count.
        if not prev or now - prev[1] > _COOLDOWN_STRIKE_WINDOW_SEC:
            _COOLDOWN_STRIKES[key] = (1, now)
        duration = base
    # Never shorten a longer cooldown that is already in force (e.g. a 16-min escalated 429 trip).
    _CHANNEL_COOLDOWN[key] = max(_CHANNEL_COOLDOWN.get(key, 0.0), now + duration)
    return duration


def _note_success(key: str, started_at: Optional[float] = None) -> None:
    """Resets breaker strikes after a healthy response so the next incident starts from the base cooldown.

    When `started_at` (time.monotonic() at request start) is given, a breaker tripped by a concurrent request
    AFTER this one began (e.g. a fresh 429) is left untouched.
    """
    if started_at is not None:
        prev = _COOLDOWN_STRIKES.get(key)
        if prev and prev[1] >= started_at:
            return
    _COOLDOWN_STRIKES.pop(key, None)
    _CHANNEL_COOLDOWN.pop(key, None)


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
    """
    Returns safe non-secret readiness & circuit-breaker diagnostics for the Control Panel.
    Bridge URLs, proxy egresses and account fingerprints are all redacted to ordinal labels.
    Readiness flags are evaluated for the default egress (`DEFAULT_RESIDENTIAL_PROXY` or direct).
    """
    now = time.monotonic()
    active_cooldowns: dict[str, int] = {}
    bridge_idx = 0
    scope_idx: dict[str, int] = {}
    for k, v in sorted(_CHANNEL_COOLDOWN.items()):
        if v <= now:
            _CHANNEL_COOLDOWN.pop(k, None)
            continue
        base = k.split("|", 1)[0]
        if base.startswith("bridge:"):
            bridge_idx += 1
            label = f"bridge#{bridge_idx}"
        elif "|" in k:
            scope_idx[base] = scope_idx.get(base, 0) + 1
            label = f"{base}@scope#{scope_idx[base]}"
        else:
            label = base
        active_cooldowns[label] = int(v - now)

    egress = (settings.default_proxy if settings else "") or ""

    def ready(channel: str) -> bool:
        return not _is_in_cooldown(_ck(channel, egress=egress))

    ssr_ready = ready("x_ssr_relay")
    fx_timeline_ready = ready("fx_timeline")
    gnews_search_ready = ready("x_gnews_search")
    trends_ready = ready("fx_trends") or ready("x_trends24") or ready("x_getdaytrends")
    news_ready = gnews_search_ready or bool(os.getenv("X_BEARER_TOKEN", "").strip())
    bridges = _parse_bridge_urls(os.getenv("X_BRIDGE_BASE_URL", ""))
    gql_age = int(now - _GQL_ID_REFRESHED_AT) if _GQL_ID_REFRESHED_AT > 0 else -1
    return {
        "api_v2_env": bool(os.getenv("X_BEARER_TOKEN", "").strip()),
        "twitterapi_io_env": bool(os.getenv("TWITTERAPI_IO_KEY", "").strip()),
        "bridge_count": len(bridges),
        "ssr_relay_ready": ssr_ready,
        "ssr_relay_state": str(_SSR_HEALTH.get("state") or "unknown"),
        "fx_timeline_ready": fx_timeline_ready,
        "zero_login_ready": ssr_ready or fx_timeline_ready,
        "gnews_search_ready": gnews_search_ready,
        "trends_ready": trends_ready,
        "news_ready": news_ready,
        "gnews_decode_cache": get_decode_cache_size(),
        "syndication_uid_ready": ready("syndication_uid"),
        "syndication_list_ready": ready("syndication_list"),
        "browser_enabled": bool(settings.browser_enabled) if settings else False,
        "cached_users": len(_USER_CACHE),
        "hydrated_cache": len(_HYDRATE_CACHE),
        "dynamic_gql_ids": len(_GQL_ID_CACHE),
        "gql_ids_sources": sorted(set(_GQL_ID_SOURCES.values())),
        "gql_ids_age_sec": gql_age,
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


_X_FETCH_BUDGET_SEC = float(os.getenv("X_FETCH_BUDGET_SEC", "38") or 38)


async def _guarded_channel(name: str, coro: Any, deadline: float, *, cap: float = 15.0) -> SocialFetchResult:
    """Runs one acquisition channel with exception isolation and a per-channel / whole-cascade time cap."""
    remaining = deadline - asyncio.get_running_loop().time()
    if remaining < 1.0:
        coro.close()
        return SocialFetchResult(platform="x", error=f"{name}: skipped (request time budget exhausted)")
    limit = min(cap, remaining)
    try:
        return await asyncio.wait_for(coro, timeout=limit)
    except asyncio.TimeoutError:
        return SocialFetchResult(platform="x", error=f"{name}: timeout after {limit:.0f}s")
    except Exception as exc:
        logger.warning("X channel %s raised %s: %s", name, type(exc).__name__, exc)
        return SocialFetchResult(platform="x", error=f"{name}: {type(exc).__name__}: {exc}")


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
    Next-Gen Resilient X (Twitter) Acquisition Engine:
    Supports profiles, replies, media, Lists (zero-login chronological!), search/hashtags, and single tweets/X Articles.

    Priority cascade with egress/account-scoped circuit breakers (exponential backoff) & 24h user-ID caching:
    0. Single Tweet / X Article anonymous chain (FxTwitter v1 -> FxTwitter v2 -> vxTwitter -> Syndication tweet-result)
    1. Official X API v2 (`X_BEARER_TOKEN` / Vault `X-Bearer-Token`)
    2. Managed Gateway (`TWITTERAPI_IO_KEY` / Vault `X-API-Key`)
    3. Direct L1 Authenticated GraphQL Engine (BYOC `auth_token`+`ct0`; queryIds layered from defaults, a daily
       community manifest, live JS bundle scan and env override; auto-patches missing feature flags)
    4. Multi-Instance Self-Hosted Bridge Pool (`X_BRIDGE_BASE_URL` / Vault `X-Bridge-URL`, comma-separated failover)
    5. Zero-Login Real-Time Engine:
       5a. Lists: `syndication.twitter.com/srv/timeline-list/list-id/{id}`
       5b. Profiles: `x.com` SSR Relay stream (multi-strategy blob decoder, detects `isSsrDisabled` per egress)
       5c. Profiles/Media: FxTwitter v2 timeline API (`/2/profile/{handle}/statuses|media`, real-time chronological)
       5d. Single tweet: `x.com/{handle}/status/{id}` SSR Relay focal-tweet extraction
    6. L3 Stealth Browser GraphQL XHR Interception (when `BROWSER_ENABLED=true`)
    7. Syndication profile fallback with pinned-aware stale Top-Liked archive guard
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
    no_cookie = opts.get("no_cookie") == "1"
    search_product = opts.get("product") or "latest"
    search_window = opts.get("window") or ""
    search_lang = opts.get("lang") or "auto"
    notes: list[str] = []
    # Whole-cascade wall-clock budget (kept below the worker request budget) so slow early channels can
    # never starve every later zero-login fallback, and one channel raising never aborts the cascade.
    deadline = asyncio.get_running_loop().time() + _X_FETCH_BUDGET_SEC

    # --- Fast Path: X Trending Topics (100% zero-login, zero ban risk!) ---
    if target.target_type == "trends":
        return await _guarded_channel('X Trends', fetch_x_trends(
            opts.get("region") or target.target_id or "worldwide",
            proxy_url=eff_proxy,
            max_items=max_items,
            fetch_json_fn=_fetch_json_anonymous,
            is_cooldown_fn=_is_in_cooldown,
            trip_cooldown_fn=_trip_cooldown,
            note_success_fn=_note_success,
            ck_fn=_ck,
        ), deadline, cap=30.0)

    # --- Fast Path 0: Single Tweet / X Article (`x.com/{handle}/status/{id}`) — multi-provider anonymous chain ---
    if target.target_type == "status":
        handle_hint = opts.get("handle") or "i"
        anon_res = await _guarded_channel('anonymous status', _fetch_status_anonymous(handle_hint, target.target_id, eff_proxy), deadline, cap=15.0)
        if anon_res.items:
            return anon_res
        notes.extend(anon_res.notes or [f"anonymous status: {anon_res.error}"])

    bearer = custom_headers.get("X-Bearer-Token") or os.getenv("X_BEARER_TOKEN", "").strip()
    tapi_key = custom_headers.get("X-API-Key") or os.getenv("TWITTERAPI_IO_KEY", "").strip()
    bridge_raw = custom_headers.get("X-Bridge-URL") or os.getenv("X_BRIDGE_BASE_URL", "").strip()
    bridges = _parse_bridge_urls(bridge_raw)

    # --- Channel 1: Official X API v2 (breaker scoped per bearer token) ---
    if bearer and not _is_in_cooldown(_ck("api_v2", account=bearer)):
        res = await _guarded_channel('X API v2', _try_official_api_v2(
            target,
            bearer,
            eff_proxy,
            max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies or (not include_replies and target.target_type == "profile"),
            media_only=media_only,
        ), deadline, cap=15.0)
        if res.items:
            _note_success(_ck("api_v2", account=bearer))
            return res
        if res.auth_expired:
            notes.append("X API v2 401 unauthorized")
        else:
            notes.append(f"X API v2: {res.error}")

    # --- Channel 2: Managed Gateway (TwitterAPI.io, breaker scoped per API key) ---
    if tapi_key and not _is_in_cooldown(_ck("twitterapi_io", account=tapi_key)):
        res = await _guarded_channel('TwitterAPI.io', _try_twitterapi_io(target, tapi_key, eff_proxy, max_items, exclude_retweets=exclude_retweets, media_only=media_only), deadline, cap=15.0)
        if res.items:
            _note_success(_ck("twitterapi_io", account=tapi_key))
            return res
        notes.append(f"TwitterAPI.io: {res.error}")

    # --- Channel 2b: Safe Zero-Cookie Opt-In (protects personal X account when `no_cookie=1`) ---
    is_protected_search = target.target_type == "search" and no_cookie
    is_protected_news = target.target_type == "news" and no_cookie
    if is_protected_search:
        gnews_res = await _guarded_channel('Zero-Cookie Search', fetch_x_gnews_search(
            target.target_id,
            proxy_url=eff_proxy,
            max_items=max_items,
            product=search_product,
            window=search_window,
            lang=search_lang,
            exclude_retweets=exclude_retweets,
            media_only=media_only,
            fetch_json_fn=_fetch_json_anonymous,
            is_cooldown_fn=_is_in_cooldown,
            trip_cooldown_fn=_trip_cooldown,
            note_success_fn=_note_success,
            ck_fn=_ck,
            parse_fx_fn=parse_fxtwitter_tweet,
            parse_vx_fn=parse_vxtwitter_tweet,
        ), deadline, cap=20.0)
        if gnews_res.items:
            gnews_res.notes = notes + gnews_res.notes
            return gnews_res
        notes.append(f"Zero-Cookie Search: {gnews_res.error}")
    elif is_protected_news:
        news_res = await _guarded_channel("Zero-Cookie Today's News", fetch_x_news_zero_cookie(
            opts.get("q") or ("" if opts.get("story_id") else target.target_id),
            proxy_url=eff_proxy,
            max_items=max_items,
            window=search_window or "3d",
            lang=search_lang,
            story_id=opts.get("story_id") or "",
            is_cooldown_fn=_is_in_cooldown,
            trip_cooldown_fn=_trip_cooldown,
            note_success_fn=_note_success,
            ck_fn=_ck,
        ), deadline, cap=20.0)
        if news_res.items:
            news_res.notes = notes + news_res.notes
            return news_res
        notes.append(f"Zero-Cookie Today's News: {news_res.error}")

    # --- Channel 3: Direct L1 Authenticated GraphQL (BYOC auth_token + ct0, breaker scoped per X account) ---
    gql_auth_expired = False
    gql_key = _ck("gql_byoc", account=cookie_map.get("auth_token", ""))
    if has_byoc and not (is_protected_search or is_protected_news) and not _is_in_cooldown(gql_key):
        gql_res = await _guarded_channel('L1 GraphQL', _try_direct_graphql(
            target,
            cookies=cookies,
            ct0=cookie_map["ct0"],
            extra_headers=custom_headers,
            proxy_url=eff_proxy,
            max_items=max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies,
            media_only=media_only,
        ), deadline, cap=25.0)
        if gql_res.items:
            _note_success(gql_key)
            gql_res.notes = notes + gql_res.notes
            return gql_res
        if gql_res.auth_expired:
            gql_auth_expired = True
            # Stop replaying a rejected session on every poll (a new auth_token yields a new breaker key).
            _trip_cooldown(gql_key, _COOLDOWN_MAX_SEC, escalate=False)
        notes.append(f"L1 GraphQL: {gql_res.error}")

    # --- Channel 4: Multi-Instance Self-Hosted Bridge Pool (Nitter / RSS-Bridge failover) ---
    for idx, bridge_base in enumerate(bridges):
        bkey = _ck(f"bridge:{bridge_base}", egress=eff_proxy)
        if _is_in_cooldown(bkey):
            continue
        res = await _guarded_channel('Bridge', _try_nitter_bridge(target, bridge_base, eff_proxy, max_items, exclude_retweets=exclude_retweets), deadline, cap=12.0)
        if res.items:
            _note_success(bkey)
            res.notes = notes + res.notes
            return res
        _trip_cooldown(bkey, 120.0)
        notes.append(f"Bridge#{idx + 1}: {res.error}")

    # --- Channel 5: Zero-Login Real-Time Chronological Engine ---
    if target.target_type == "list":
        # 5a. Lists: `syndication.twitter.com/srv/timeline-list/list-id/{id}` (verified real-time chronological!)
        if not _is_in_cooldown(_ck("syndication_list", egress=eff_proxy)):
            syn_list = await _guarded_channel('X List Syndication', _try_syndication_list(
                target.target_id,
                cookies,
                eff_proxy,
                max_items,
                exclude_retweets=exclude_retweets,
                media_only=media_only,
            ), deadline, cap=15.0)
            if syn_list.items:
                syn_list.notes = notes + syn_list.notes
                return syn_list
            notes.append(f"X List Syndication: {syn_list.error}")
    elif target.target_type in {"profile", "replies", "media", "status"}:
        # 5b/5d. x.com SSR Relay GraphQL Stream (TRUE real-time chronological tweets with exact created_at_ms,
        # Note Tweets, X Articles, Quotes & Media) — skipped automatically while X disables SSR on this egress.
        if not _is_in_cooldown(_ck("x_ssr_relay", egress=eff_proxy)):
            ssr_res = await _guarded_channel('X SSR Relay', _try_x_ssr_relay(
                target,
                cookies=cookies,
                proxy_url=eff_proxy,
                max_items=max_items,
                exclude_retweets=exclude_retweets,
                exclude_replies=exclude_replies,
                media_only=media_only,
            ), deadline, cap=15.0)
            if ssr_res.items:
                ssr_res.notes = notes + ssr_res.notes
                return ssr_res
            notes.append(f"X SSR Relay: {ssr_res.error}")
        else:
            notes.append(f"X SSR Relay: skipped ({_SSR_HEALTH.get('state', 'cooldown')})")

        # 5c. FxTwitter v2 zero-login real-time timeline (profiles / replies / media).
        if target.target_type in {"profile", "replies", "media"} and not _is_in_cooldown(_ck("fx_timeline", egress=eff_proxy)):
            fx_tl = await _guarded_channel('FxTwitter timeline', _try_fxtwitter_timeline(
                target,
                proxy_url=eff_proxy,
                max_items=max_items,
                exclude_retweets=exclude_retweets,
                exclude_replies=exclude_replies,
                media_only=media_only,
                explicit_uid=opts.get("user_id", ""),
            ), deadline, cap=15.0)
            if fx_tl.items:
                fx_tl.notes = notes + fx_tl.notes
                return fx_tl
            notes.append(f"FxTwitter timeline: {fx_tl.error}")
    elif target.target_type == "search" and not no_cookie:
        # 5d. Zero-Cookie X Keyword Search fallback (Google News RSS -> incremental Fbv4je decode -> dual-provider hydration)
        gnews_res = await _guarded_channel('Zero-Cookie Search', fetch_x_gnews_search(
            target.target_id,
            proxy_url=eff_proxy,
            max_items=max_items,
            product=search_product,
            window=search_window,
            lang=search_lang,
            exclude_retweets=exclude_retweets,
            media_only=media_only,
            fetch_json_fn=_fetch_json_anonymous,
            is_cooldown_fn=_is_in_cooldown,
            trip_cooldown_fn=_trip_cooldown,
            note_success_fn=_note_success,
            ck_fn=_ck,
            parse_fx_fn=parse_fxtwitter_tweet,
            parse_vx_fn=parse_vxtwitter_tweet,
        ), deadline, cap=20.0)
        if gnews_res.items:
            gnews_res.notes = notes + gnews_res.notes
            return gnews_res
        notes.append(f"Zero-Cookie Search: {gnews_res.error}")
    elif target.target_type == "news" and not no_cookie:
        # 5e. Zero-Cookie X Today's News fallback (`site:x.com/i/trending` + batch Fbv4je decode)
        news_res = await _guarded_channel("Zero-Cookie Today's News", fetch_x_news_zero_cookie(
            opts.get("q") or ("" if opts.get("story_id") else target.target_id),
            proxy_url=eff_proxy,
            max_items=max_items,
            window=search_window or "3d",
            lang=search_lang,
            story_id=opts.get("story_id") or "",
            is_cooldown_fn=_is_in_cooldown,
            trip_cooldown_fn=_trip_cooldown,
            note_success_fn=_note_success,
            ck_fn=_ck,
        ), deadline, cap=20.0)
        if news_res.items:
            news_res.notes = notes + news_res.notes
            return news_res
        notes.append(f"Zero-Cookie Today's News: {news_res.error}")

    # --- Channel 6: L3 Stealth Browser GraphQL XHR Interception (standard/stealth profile) ---
    # Placed BEFORE Syndication profile fallback so authenticated browsers always yield true chronological feeds.
    # Respect `no_cookie=1`: never touch personal BYOC cookies in L3 search/news fallback.
    if settings.browser_enabled and not (is_protected_search or is_protected_news):
        l3_res = await _guarded_channel('L3 GraphQL', _try_l3_graphql_intercept(
            target,
            cookies,
            eff_proxy,
            pool,
            max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies,
            media_only=media_only,
        ), deadline, cap=30.0)
        if l3_res.items:
            l3_res.notes = notes + l3_res.notes
            return l3_res
        notes.append(f"L3 GraphQL: {l3_res.error}")
        # Anonymous L3 sessions are always bounced to /i/flow/login for search/list/news: that is NOT an
        # expired session. Only flag auth_expired when the user actually supplied BYOC cookies.
        if l3_res.auth_expired and has_byoc:
            gql_auth_expired = True

    # --- Channel 7: Syndication Profile Fallback (with pinned-aware Stale Top-Liked Archive Guard!) ---
    if target.target_type in {"profile", "replies", "media"}:
        syn_res = await _guarded_channel('X Syndication', _try_syndication_profile_dual(
            target.target_id.lstrip("@"),
            cookies,
            eff_proxy,
            max_items,
            exclude_retweets=exclude_retweets,
            exclude_replies=exclude_replies,
            media_only=media_only,
            explicit_uid=opts.get("user_id", ""),
        ), deadline, cap=15.0)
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
    elif target.target_type == "news":
        err_msg = (
            f"X Today's News 暂未获取到新闻话题：请尝试放宽时间范围（如 7d）、清空筛选关键词，"
            f"或配置官方 X API v2（/2/news/search）或登录态 Cookie。（诊断：{'; '.join(notes)}）"
        )
    elif target.target_type == "search":
        err_msg = (
            f"X 关键词搜索「{target.target_id}」暂未获取到推文：请尝试放宽时间范围（如 7d）、调整关键词，"
            f"或补充官方 X API / TwitterAPI.io / 自建镜像地址。（诊断：{'; '.join(notes)}）"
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
    if target.target_type == "news":
        q_lbl = (target.extra or {}).get("q") or ("" if (target.extra or {}).get("story_id") else target.target_id)
        return f"X Today's News · {q_lbl}" if q_lbl else "X Today's News"
    if target.target_type == "trends":
        _slug, label = normalize_trend_region((target.extra or {}).get("region") or target.target_id)
        return f"X 实时热搜榜 · {label}"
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
    ck = _ck("fx_user", egress=proxy_url)
    data: Any = None
    if not _is_in_cooldown(ck):
        # Keep curl_cffi's matched Chrome TLS + User-Agent profile intact so edge WAFs never challenge!
        _status, fx_data, err = await _fetch_json_anonymous(f"https://api.fxtwitter.com/{quote(clean)}", proxy_url, "fx_user")
        if not err and isinstance(fx_data, dict) and isinstance(fx_data.get("user"), dict):
            data = fx_data["user"]
        else:
            logger.debug("FxTwitter user resolution failed for @%s: %s", clean, err)
    if data is None and not _is_in_cooldown(_ck("vx_user", egress=proxy_url)):
        # Independent second provider (numeric user IDs are immutable, so a cached upstream copy is fine).
        _status, vx_data, err = await _fetch_json_anonymous(f"https://api.vxtwitter.com/{quote(clean)}", proxy_url, "vx_user")
        if not err and isinstance(vx_data, dict) and vx_data.get("id") and not vx_data.get("protected"):
            data = {
                "id": vx_data.get("id"),
                "screen_name": vx_data.get("screen_name"),
                "name": vx_data.get("name"),
                "description": vx_data.get("description"),
                "avatar_url": vx_data.get("profile_image_url"),
            }
    if not isinstance(data, dict):
        return None
    user = data
    uid = str(user.get("id") or "").strip()
    if not uid.isdigit():
        return None
    info = {
        "id": uid,
        "screen_name": str(user.get("screen_name") or clean),
        "name": str(user.get("name") or clean),
        "description": str(user.get("description") or "").strip(),
        "avatar_url": str(user.get("avatar_url") or ""),
    }
    _set_cached_user(clean, info)
    return info


# ==============================================================================
# Channel 0: Anonymous Single Tweet / X Article Chain + Selective Long-Tweet Hydration
# ==============================================================================


async def _fetch_json_anonymous(
    url: str,
    proxy_url: str,
    breaker: str,
    *,
    headers: Optional[dict[str, str]] = None,
    forbidden_cooldown: float = 0.0,
) -> tuple[int, Any, str]:
    """Shared anonymous JSON GET with egress-scoped breaker handling. Returns (status, json, error)."""
    ck = _ck(breaker, egress=proxy_url)
    started = time.monotonic()
    try:
        page = await fetch_l1_tls(url, headers={"Accept": "application/json", **(headers or {})}, proxy_url=proxy_url, timeout=10.0)
    except Exception as exc:
        _trip_cooldown(ck, 60.0)
        return 0, None, str(exc)[:160]
    elapsed = time.monotonic() - started
    if page.status_code == 429:
        _trip_cooldown(ck, 120.0)
        if breaker in ("fx_status", "fx_status_v2"):
            other = "fx_status_v2" if breaker == "fx_status" else "fx_status"
            _trip_cooldown(_ck(other, egress=proxy_url), 120.0, escalate=False)
        return 429, None, "HTTP 429 rate-limited"
    if page.status_code == 403 and forbidden_cooldown > 0:
        _trip_cooldown(ck, forbidden_cooldown, escalate=False)
        return 403, None, "HTTP 403 forbidden"
    if page.status_code in (502, 503, 504):
        # Gateway-level outage of the provider: park briefly. Plain 500s are often target-specific, so never trip on them.
        _trip_cooldown(ck, 60.0)
        return page.status_code, None, f"HTTP {page.status_code}"
    if page.status_code >= 400 or not isinstance(page.json_data, dict):
        # Plain 4xx (deleted tweet, unknown account) is a target-specific answer, not provider degradation.
        if elapsed >= _SLOW_FAILURE_SEC and not (400 <= page.status_code < 500):
            # Provider is degraded (slow upstream timeouts surfacing as 404/500): park it so later polls don't stack
            # multi-second failures; also park sibling FxTwitter breakers sharing the same upstream.
            _trip_cooldown(ck, 90.0)
            if breaker.startswith("fx_"):
                for sibling in ("fx_user", "fx_status", "fx_status_v2", "fx_timeline", "fx_trends"):
                    if sibling != breaker:
                        _trip_cooldown(_ck(sibling, egress=proxy_url), 90.0, escalate=False)
            return page.status_code, None, f"HTTP {page.status_code} (provider degraded, {elapsed:.1f}s)"
        return page.status_code, None, f"HTTP {page.status_code}"
    _note_success(ck, started)
    return page.status_code, page.json_data, ""


def _status_result(item: WorkerItem, author_name: str, screen_name: str, note: str) -> SocialFetchResult:
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{author_name} (@{screen_name}) / X",
        site_url=item.canonical_url,
        items=[item],
        notes=[note],
    )


async def _try_fxtwitter_status(handle: str, tweet_id: str, proxy_url: str) -> SocialFetchResult:
    url = f"https://api.fxtwitter.com/{quote(handle.lstrip('@') or 'i')}/status/{quote(tweet_id)}"
    status, data, err = await _fetch_json_anonymous(url, proxy_url, "fx_status")
    if err:
        return SocialFetchResult(platform="x", error=err)
    tw = data.get("tweet")
    if not isinstance(tw, dict):
        return SocialFetchResult(platform="x", error="empty tweet payload")
    item = parse_fxtwitter_tweet(tw)
    if not item:
        return SocialFetchResult(platform="x", error="failed to parse tweet")
    author_obj = tw.get("author") or {}
    return _status_result(
        item,
        str(author_obj.get("name") or handle),
        str(author_obj.get("screen_name") or handle),
        f"Fetched full tweet/article via FxTwitter API ({tweet_id})",
    )


async def _try_fxtwitter_status_v2(handle: str, tweet_id: str, proxy_url: str) -> SocialFetchResult:
    status, data, err = await _fetch_json_anonymous(f"https://api.fxtwitter.com/2/status/{quote(tweet_id)}", proxy_url, "fx_status_v2")
    if err:
        return SocialFetchResult(platform="x", error=err)
    tw = data.get("status") or data.get("tweet")
    if not isinstance(tw, dict):
        return SocialFetchResult(platform="x", error="empty status payload")
    item = parse_fxtwitter_tweet(tw)
    if not item:
        return SocialFetchResult(platform="x", error="failed to parse status")
    author_obj = tw.get("author") or data.get("author") or {}
    return _status_result(
        item,
        str(author_obj.get("name") or handle),
        str(author_obj.get("screen_name") or handle),
        f"Fetched tweet via FxTwitter v2 API ({tweet_id})",
    )


async def _try_vxtwitter_status(handle: str, tweet_id: str, proxy_url: str) -> SocialFetchResult:
    url = f"https://api.vxtwitter.com/{quote(handle.lstrip('@') or 'Twitter')}/status/{quote(tweet_id)}"
    status, data, err = await _fetch_json_anonymous(url, proxy_url, "vx_status")
    if err:
        return SocialFetchResult(platform="x", error=err)
    item = parse_vxtwitter_tweet(data)
    if not item:
        return SocialFetchResult(platform="x", error="failed to parse vxTwitter payload")
    sn = str(data.get("user_screen_name") or handle)
    return _status_result(item, str(data.get("user_name") or sn), sn, f"Fetched tweet via vxTwitter API ({tweet_id})")


_RADIX_DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"


def _js_number_to_radix(value: float, radix: int = 36) -> str:
    """Faithful port of V8 `DoubleToRadixCString` (JS `Number.prototype.toString(radix)`) for positive doubles."""
    if not math.isfinite(value) or value < 0:
        return "0"
    integer = math.floor(value)
    fraction = value - integer
    delta = max(math.nextafter(0.0, 1.0), 0.5 * (math.nextafter(value, math.inf) - value))
    frac_digits: list[int] = []
    if fraction >= delta:
        while True:
            fraction *= radix
            delta *= radix
            digit = int(fraction)
            frac_digits.append(digit)
            fraction -= digit
            if (fraction > 0.5 or (fraction == 0.5 and (digit & 1))) and fraction + delta > 1:
                while True:
                    if not frac_digits:
                        integer += 1
                        break
                    last = frac_digits.pop()
                    if last + 1 < radix:
                        frac_digits.append(last + 1)
                        break
                break
            if fraction < delta:
                break
    ip = int(integer)
    out = ""
    while True:
        out = _RADIX_DIGITS[ip % radix] + out
        ip //= radix
        if ip == 0:
            break
    if frac_digits:
        out += "." + "".join(_RADIX_DIGITS[d] for d in frac_digits)
    return out


def _syndication_tweet_token(tweet_id: str) -> str:
    """Token expected by `cdn.syndication.twimg.com/tweet-result` (same derivation as X's official embed widget)."""
    try:
        val = (int(tweet_id) / 1e15) * math.pi
    except (TypeError, ValueError):
        return "0"
    return re.sub(r"(0+|\.)", "", _js_number_to_radix(val, 36)) or "0"


async def _try_syndication_tweet_result(handle: str, tweet_id: str, proxy_url: str) -> SocialFetchResult:
    url = f"https://cdn.syndication.twimg.com/tweet-result?id={quote(tweet_id)}&lang=en&token={_syndication_tweet_token(tweet_id)}"
    status, data, err = await _fetch_json_anonymous(
        url,
        proxy_url,
        "synd_tweet",
        headers={"Referer": "https://platform.twitter.com/"},
        forbidden_cooldown=6 * 3600.0,
    )
    if err:
        return SocialFetchResult(platform="x", error=err)
    item = parse_syndication_tweet_result(data)
    if not item:
        return SocialFetchResult(platform="x", error="tombstone / unparsable syndication tweet")
    user = data.get("user") or {}
    sn = str(user.get("screen_name") or handle)
    return _status_result(item, str(user.get("name") or sn), sn, f"Fetched tweet via X embed syndication ({tweet_id})")


async def _fetch_status_anonymous(
    handle: str,
    tweet_id: str,
    proxy_url: str,
    *,
    include_syndication: bool = True,
) -> SocialFetchResult:
    """
    Zero-credential single-tweet chain with per-provider, per-egress circuit breakers:
    FxTwitter v1 (X Articles full blocks) -> FxTwitter v2 -> vxTwitter -> X embed syndication `tweet-result`.
    """
    providers: list[tuple[str, Any]] = [
        ("fx_status", _try_fxtwitter_status),
        ("fx_status_v2", _try_fxtwitter_status_v2),
        ("vx_status", _try_vxtwitter_status),
    ]
    if include_syndication:
        providers.append(("synd_tweet", _try_syndication_tweet_result))
    notes: list[str] = []
    for breaker, fn in providers:
        if _is_in_cooldown(_ck(breaker, egress=proxy_url)):
            notes.append(f"{breaker}: cooldown")
            continue
        try:
            res = await fn(handle, tweet_id, proxy_url)
        except Exception as exc:  # defensive: one provider must never break the chain
            notes.append(f"{breaker}: {str(exc)[:120]}")
            continue
        if res.items:
            res.notes = notes + res.notes
            return res
        notes.append(f"{breaker}: {res.error}")
    return SocialFetchResult(platform="x", error="; ".join(notes) or "all anonymous status providers failed", notes=notes)


def _fx_extract_media(media_obj: Any) -> tuple[list[str], list[dict[str, str]]]:
    """Normalizes FxTwitter v1 (`photos`/`videos`) and v2 (`all`) media payloads."""
    images: list[str] = []
    videos: list[dict[str, str]] = []
    if not isinstance(media_obj, dict):
        return images, videos
    photos = media_obj.get("photos") or []
    vids = media_obj.get("videos") or []
    if not photos and not vids:
        for m in media_obj.get("all") or []:
            if not isinstance(m, dict):
                continue
            if str(m.get("type") or "") in {"video", "gif", "animated_gif"}:
                vids.append(m)
            else:
                photos.append(m)
    for ph in photos:
        if isinstance(ph, dict) and ph.get("url") and str(ph["url"]) not in images:
            images.append(str(ph["url"]))
    for vd in vids:
        if isinstance(vd, dict) and vd.get("url"):
            videos.append({"url": str(vd["url"]), "thumb": str(vd.get("thumbnail_url") or "")})
    return images, videos


def parse_fxtwitter_tweet(tw: dict[str, Any]) -> Optional[WorkerItem]:
    """Parses rich FxTwitter v1/v2 status JSON incl. Note Tweets, X Articles, Quotes, Reposts, Videos & Polls."""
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

    images, videos = _fx_extract_media(tw.get("media"))
    if article and isinstance(article.get("cover_media"), dict):
        cov = ((article["cover_media"].get("media_info") or {}).get("original_img_url")) or ""
        if cov and cov not in images:
            images.insert(0, str(cov))

    quote_info = None
    qt = tw.get("quote")
    if isinstance(qt, dict) and qt.get("id"):
        qa = qt.get("author") or {}
        q_imgs, _ = _fx_extract_media(qt.get("media"))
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

    retweeted_by = ""
    rp = tw.get("reposted_by")
    if isinstance(rp, dict):
        retweeted_by = str(rp.get("name") or rp.get("screen_name") or "")

    created = str(tw.get("created_at") or "")
    if not created and tw.get("created_timestamp"):
        created = _epoch_ms_to_iso(tw.get("created_timestamp"))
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
        retweeted_by=retweeted_by,
    )


def parse_vxtwitter_tweet(data: dict[str, Any]) -> Optional[WorkerItem]:
    """Parses `api.vxtwitter.com` status JSON (text, media_extended, qrt quotes, articles, polls)."""
    if not isinstance(data, dict):
        return None
    tid = str(data.get("tweetID") or data.get("id") or "").strip()
    text = str(data.get("text") or "").strip()
    if not tid:
        return None
    sn = str(data.get("user_screen_name") or "i")
    aname = str(data.get("user_name") or sn)
    article = data.get("article") if isinstance(data.get("article"), dict) else None
    if article:
        atitle = str(article.get("title") or "").strip()
        aprev = str(article.get("preview_text") or article.get("description") or "").strip()
        text = f"【X 长文】{atitle}\n\n{aprev}".strip() if atitle else (aprev or text)
    if not text:
        return None

    def media_of(obj: dict[str, Any]) -> tuple[list[str], list[dict[str, str]]]:
        imgs: list[str] = []
        vids: list[dict[str, str]] = []
        for m in obj.get("media_extended") or []:
            if not isinstance(m, dict) or not m.get("url"):
                continue
            if str(m.get("type") or "") in {"video", "gif"}:
                vids.append({"url": str(m["url"]), "thumb": str(m.get("thumbnail_url") or "")})
            else:
                imgs.append(str(m["url"]))
        return imgs, vids

    images, videos = media_of(data)
    quote_info = None
    qrt = data.get("qrt")
    if isinstance(qrt, dict) and (qrt.get("tweetID") or qrt.get("text")):
        q_imgs, _ = media_of(qrt)
        q_sn = str(qrt.get("user_screen_name") or "i")
        quote_info = {
            "author_name": str(qrt.get("user_name") or q_sn),
            "screen_name": q_sn,
            "text": str(qrt.get("text") or "").strip(),
            "url": str(qrt.get("tweetURL") or f"https://x.com/{q_sn}/status/{qrt.get('tweetID', '')}").replace("twitter.com/", "x.com/"),
            "image": q_imgs[0] if q_imgs else "",
        }
    poll_choices: list[str] = []
    for opt in ((data.get("pollData") or {}).get("options") or []):
        if isinstance(opt, dict) and opt.get("name"):
            pct = opt.get("percent")
            poll_choices.append(f"{opt['name']} ({pct}%)" if pct is not None else str(opt["name"]))
    created = _epoch_ms_to_iso(data.get("date_epoch")) or str(data.get("date") or "")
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


def parse_syndication_tweet_result(data: dict[str, Any]) -> Optional[WorkerItem]:
    """Parses X embed `cdn.syndication.twimg.com/tweet-result` JSON (the official embedded-tweet widget payload)."""
    if not isinstance(data, dict) or data.get("__typename") == "TweetTombstone":
        return None
    tid = str(data.get("id_str") or data.get("id") or "").strip()
    if not tid:
        return None
    user = data.get("user") or {}
    sn = str(user.get("screen_name") or "i")
    aname = str(user.get("name") or sn)
    note = ((data.get("note_tweet") or {}).get("note_tweet_results") or {}).get("result") or {}
    if isinstance(note, dict) and note.get("text"):
        raw = str(note.get("text") or "")
        urls = (note.get("entity_set") or {}).get("urls") or []
    else:
        raw = str(data.get("text") or data.get("full_text") or "")
        urls = (data.get("entities") or {}).get("urls") or []
    text = _expand_tco_urls(raw.strip(), urls)
    if not text:
        return None
    images, videos = _extract_legacy_media(data.get("mediaDetails") or [])
    quote_info = None
    qt = data.get("quoted_tweet")
    if isinstance(qt, dict) and (qt.get("id_str") or qt.get("text")):
        qu = qt.get("user") or {}
        q_sn = str(qu.get("screen_name") or "i")
        q_imgs, _ = _extract_legacy_media(qt.get("mediaDetails") or [])
        quote_info = {
            "author_name": str(qu.get("name") or q_sn),
            "screen_name": q_sn,
            "text": _expand_tco_urls(str(qt.get("text") or "").strip(), (qt.get("entities") or {}).get("urls") or []),
            "url": f"https://x.com/{q_sn}/status/{qt.get('id_str', '')}",
            "image": q_imgs[0] if q_imgs else "",
        }
    return _build_tweet_item(
        screen_name=sn,
        author_name=aname,
        tweet_id=tid,
        text=text,
        created_at=str(data.get("created_at") or ""),
        images=images,
        videos=videos,
        quote=quote_info,
    )


_HYDRATE_URL_RE = re.compile(r"https?://(?:x|twitter)\.com/([^/]+)/status/(\d+)")


def _hydrate_limit_default() -> int:
    try:
        return max(0, min(20, int(os.getenv("X_HYDRATE_LIMIT", "8"))))
    except ValueError:
        return 8


def _needs_hydration(it: WorkerItem) -> bool:
    """Detects truncated Note Tweets / X Article previews (`… https://t.co/...`, self `i/web/status` links, ellipsis)."""
    txt = it.content_text or ""
    if not txt:
        return False
    body = txt.split("\n\n[引用 @", 1)[0].rstrip()
    return (
        "… http" in body
        or "... http" in body
        or body.endswith("…")
        or "x.com/i/article/" in body
        or "/i/web/status/" in body
    )


def _cache_hydrated(tid: str, item: Optional[WorkerItem]) -> None:
    _HYDRATE_CACHE[tid] = (time.monotonic(), item)
    _HYDRATE_CACHE.move_to_end(tid)
    while len(_HYDRATE_CACHE) > _HYDRATE_CACHE_MAX:
        _HYDRATE_CACHE.popitem(last=False)


def _merge_hydrated(orig: WorkerItem, full: WorkerItem) -> WorkerItem:
    """Keeps the timeline context (repost banner, timeline timestamp, media fallback) while upgrading the body."""
    update: dict[str, Any] = {}
    if orig.title.startswith("🔁") and not full.title.startswith("🔁"):
        update["title"] = "🔁 " + full.title
        first_para = orig.content_html.split("\n", 1)[0]
        if first_para.startswith("<p><em>🔁"):
            update["content_html"] = first_para + "\n" + full.content_html
    if orig.published_at:
        update["published_at"] = orig.published_at
    if not full.image_url and orig.image_url:
        update["image_url"] = orig.image_url
    return full.model_copy(update=update) if update else full


async def _hydrate_truncated_tweets(items: list[WorkerItem], proxy_url: str, limit: Optional[int] = None) -> list[WorkerItem]:
    """
    Expands truncated long-form tweets / X Articles via the anonymous status chain:
    - adaptive budget (`X_HYDRATE_LIMIT`, default 8) with 3-way bounded concurrency and a 15s overall deadline
    - 12h positive/negative LRU cache so recurring polls never re-download the same tweets
    """
    if not items:
        return items
    budget = _hydrate_limit_default() if limit is None else max(0, int(limit))
    now = time.monotonic()
    candidates: list[tuple[int, str, str]] = []
    for idx, it in enumerate(items):
        m = _HYDRATE_URL_RE.search(it.canonical_url or "")
        if not m or not _needs_hydration(it):
            continue
        tid = m.group(2)
        cached = _HYDRATE_CACHE.get(tid)
        if cached and now - cached[0] <= _HYDRATE_CACHE_TTL_SEC:
            _HYDRATE_CACHE.move_to_end(tid)
            if cached[1] is not None and len(cached[1].content_text) > len(it.content_text):
                items[idx] = _merge_hydrated(it, cached[1])
            continue
        if len(candidates) < budget:
            candidates.append((idx, m.group(1), tid))
    if not candidates or _is_in_cooldown(_ck("fx_status", egress=proxy_url)):
        return items

    sem = asyncio.Semaphore(3)

    async def enrich_one(idx: int, sn: str, tid: str) -> None:
        async with sem:
            res = await _fetch_status_anonymous(sn, tid, proxy_url, include_syndication=False)
        if not res.items:
            return  # transient failure: do not negative-cache
        best = res.items[0]
        if len(best.content_text) > len(items[idx].content_text):
            _cache_hydrated(tid, best)
            items[idx] = _merge_hydrated(items[idx], best)
        else:
            _cache_hydrated(tid, None)

    try:
        await asyncio.wait_for(
            asyncio.gather(*(enrich_one(i, sn, tid) for i, sn, tid in candidates), return_exceptions=True),
            timeout=15.0,
        )
    except asyncio.TimeoutError:
        logger.debug("X hydration deadline reached; keeping partially hydrated items")
    return items


# ==============================================================================
# Channel 5c: FxTwitter v2 Zero-Login Real-Time Timeline
# ==============================================================================


async def _try_fxtwitter_timeline(
    target: SocialTarget,
    *,
    proxy_url: str = "",
    max_items: int = 25,
    exclude_retweets: bool = False,
    exclude_replies: bool = False,
    media_only: bool = False,
    explicit_uid: str = "",
) -> SocialFetchResult:
    """
    `api.fxtwitter.com/2/profile/{handle}/statuses|media`: anonymous, real-time, activity-ordered timeline incl.
    reposts (with reposter context), self-thread replies, quotes, HD photos & MP4 videos.
    """
    handle = target.target_id.lstrip("@").strip()
    if handle.isdigit():
        cached = _get_cached_user(handle)
        if cached and cached.get("screen_name") and not cached["screen_name"].isdigit():
            handle = cached["screen_name"]
        else:
            return SocialFetchResult(platform="x", error="numeric user_id requires screen_name for FxTwitter timeline")
    if not handle:
        return SocialFetchResult(platform="x", error="empty handle")
    tab = "media" if target.target_type == "media" else "statuses"
    url = f"https://api.fxtwitter.com/2/profile/{quote(handle)}/{tab}"
    status, data, err = await _fetch_json_anonymous(url, proxy_url, "fx_timeline")
    if status == 500 and not _is_in_cooldown(_ck("fx_timeline", egress=proxy_url)):
        await asyncio.sleep(0.6)  # transient upstream render error: one polite retry
        status, data, err = await _fetch_json_anonymous(url, proxy_url, "fx_timeline")
    if err:
        if status == 404:
            return SocialFetchResult(platform="x", error="HTTP 404 (account not found, protected or suspended)")
        return SocialFetchResult(platform="x", error=err)
    results = data.get("results") or []
    if not isinstance(results, list) or not results:
        return SocialFetchResult(platform="x", error="FxTwitter timeline returned 0 tweets")

    items: list[WorkerItem] = []
    seen: set[str] = set()
    profile_author: dict[str, Any] = {}
    for tw in results:
        if not isinstance(tw, dict) or tw.get("type") not in (None, "status"):
            continue
        author = tw.get("author") or {}
        reposted_by = tw.get("reposted_by") if isinstance(tw.get("reposted_by"), dict) else None
        if not profile_author:
            if reposted_by and str(reposted_by.get("screen_name") or "").lower() == handle.lower():
                profile_author = dict(reposted_by)
            elif str(author.get("screen_name") or "").lower() == handle.lower():
                profile_author = dict(author)
        if exclude_retweets and reposted_by:
            continue
        if exclude_replies and isinstance(tw.get("replying_to"), dict):
            continue
        it = parse_fxtwitter_tweet(tw)
        if not it or it.guid in seen:
            continue
        if media_only and not (it.image_url or it.enclosure_url):
            continue
        seen.add(it.guid)
        items.append(it)
        if len(items) >= max_items:
            break
    if not items:
        return SocialFetchResult(platform="x", error="FxTwitter timeline returned 0 tweets after filters")

    info = _get_cached_user(handle) or {}
    if profile_author.get("id"):
        info = {
            "id": str(profile_author.get("id") or ""),
            "screen_name": str(profile_author.get("screen_name") or handle),
            "name": str(profile_author.get("name") or info.get("name") or handle),
            "description": str(profile_author.get("description") or info.get("description") or "").strip(),
            "avatar_url": str(profile_author.get("avatar_url") or ""),
        }
        _set_cached_user(handle, info)
    sn = info.get("screen_name") or handle
    display = info.get("name") or sn
    items = await _hydrate_truncated_tweets(items, proxy_url)
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{display} (@{sn}) / X" if display != sn else f"@{sn} / X",
        description=info.get("description", ""),
        site_url=f"https://x.com/{sn}",
        items=items,
        notes=[f"通过 FxTwitter v2 零登录实时时间线获取 {len(items)} 条推文（无旧推污染）"],
    )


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

    if target.target_type == "news":
        q_news = ((target.extra or {}).get("q") or ("" if (target.extra or {}).get("story_id") else target.target_id) or "").strip()
        win_news = (target.extra or {}).get("window") or "3d"
        max_age_h = {"1h": 6, "1d": 48, "3d": 120, "7d": 216, "30d": 840}.get(win_news, 120)
        news_q = q_news or "news"
        n_url = (
            f"https://api.x.com/2/news/search?query={quote(news_q)}"
            f"&max_age_hours={max_age_h}&max_results={min(max(max_items, 1), 100)}"
            "&news.fields=name,category,summary,hook,contexts,keywords,updated_at,disclaimer"
        )
        n_page = await fetch_l1_tls(n_url, headers=hdrs, proxy_url=proxy_url, timeout=12.0)
        if n_page.status_code == 401:
            return SocialFetchResult(platform="x", auth_expired=True, error="401 unauthorized")
        if n_page.status_code == 429:
            _trip_cooldown(_ck("api_v2", account=bearer), 180.0)
            return SocialFetchResult(platform="x", error="429 rate-limited")
        if n_page.status_code >= 400 or not isinstance(n_page.json_data, dict):
            return SocialFetchResult(platform="x", error=f"news search HTTP {n_page.status_code}")
        n_items = parse_x_api_v2_news(n_page.json_data, query=q_news, max_items=max_items)
        if not n_items:
            return SocialFetchResult(platform="x", error="API v2 /2/news/search returned 0 stories")
        return SocialFetchResult(
            platform="x",
            level_used="L0",
            title=f"X Today's News · {q_news}" if q_news else "X Today's News",
            description="通过官方 X API v2 /2/news/search 获取的 Today's News",
            site_url=site_url,
            items=n_items,
            notes=[f"通过官方 X API v2 /2/news/search 获取 {len(n_items)} 条 Today's News"],
        )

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
            _trip_cooldown(_ck("api_v2", account=bearer), 180.0)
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
        _trip_cooldown(_ck("api_v2", account=bearer), 180.0)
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
        _trip_cooldown(_ck("twitterapi_io", account=api_key), 120.0)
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


def _gql_discovery_lock() -> asyncio.Lock:
    """One discovery lock per running event loop (prevents scan stampedes when many X sources poll at once)."""
    loop_id = id(asyncio.get_running_loop())
    lock = _GQL_DISCOVERY_LOCKS.get(loop_id)
    if lock is None:
        if len(_GQL_DISCOVERY_LOCKS) > 8:
            _GQL_DISCOVERY_LOCKS.clear()
        lock = asyncio.Lock()
        _GQL_DISCOVERY_LOCKS[loop_id] = lock
    return lock


def _gql_env_overrides() -> dict[str, str]:
    raw = os.getenv("X_GRAPHQL_QUERY_IDS", "").strip()
    if not raw:
        return {}
    try:
        parsed = json.loads(raw)
    except Exception:
        logger.warning("X_GRAPHQL_QUERY_IDS is not valid JSON; ignoring override")
        return {}
    if not isinstance(parsed, dict):
        return {}
    return {k: v.strip() for k, v in parsed.items() if isinstance(k, str) and isinstance(v, str) and _GQL_QID_RE.fullmatch(v.strip())}


_GQL_QID_RE = re.compile(r"[A-Za-z0-9_-]{16,48}")


_GQL_REFRESH_TASKS: dict[int, "asyncio.Task[None]"] = {}
_GQL_REFRESH_WAIT_SEC = float(os.getenv("X_GQL_REFRESH_WAIT_SEC", "12") or 12)


def _gql_merged_view() -> dict[str, str]:
    out = dict(_DEFAULT_GQL_QUERY_IDS)
    out.update(_GQL_ID_CACHE)
    out.update(_gql_env_overrides())
    return out


async def _get_gql_query_ids(proxy_url: str = "", *, cookies: str = "", force_refresh: bool = False) -> dict[str, str]:
    """
    Returns active GraphQL operation queryIds, layered (lowest -> highest precedence):
    1. Verified baseline snapshot (`_DEFAULT_GQL_QUERY_IDS`)
    2. Community daily manifest (`X_GRAPHQL_MANIFEST_URL`, also yields per-operation feature flags)
    3. Live scan of X's web client JS bundles (authenticated with BYOC cookies so the logged-in client is served)
    4. User env override `X_GRAPHQL_QUERY_IDS` (JSON dict)
    Refreshes every 6h with stale-while-revalidate: once ids were discovered in this process, an expired cache is
    served immediately while ONE background task rescans (no X fetch ever queues behind a bundle scan). Only the
    first discovery and forced refreshes (404 rotation, coalesced to 1 / 10 min) wait, and at most
    `X_GQL_REFRESH_WAIT_SEC` seconds; a slower scan keeps running in the background.
    """
    global _GQL_LAST_FORCE_REFRESH

    now = time.monotonic()
    fresh = bool(_GQL_ID_CACHE) and (now - _GQL_ID_REFRESHED_AT) < _GQL_ID_TTL_SEC
    if force_refresh and now - _GQL_LAST_FORCE_REFRESH < _GQL_FORCE_REFRESH_MIN_GAP_SEC:
        force_refresh = False  # coalesce bursts of 404s into a single refresh window
    if fresh and not force_refresh:
        return _gql_merged_view()

    scan_key = _ck("gql_id_scan", egress=proxy_url)
    if not force_refresh and _is_in_cooldown(scan_key):
        return _gql_merged_view()

    if force_refresh:
        _GQL_LAST_FORCE_REFRESH = now
    task = _ensure_gql_refresh_task(proxy_url, cookies, force_refresh)
    if _GQL_ID_REFRESHED_AT > 0 and not force_refresh:
        return _gql_merged_view()  # stale-while-revalidate
    done, _ = await asyncio.wait({task}, timeout=max(1.0, _GQL_REFRESH_WAIT_SEC))
    if not done:
        logger.info("X GraphQL queryId refresh still running after %.0fs; serving current ids", _GQL_REFRESH_WAIT_SEC)
    return _gql_merged_view()


def _ensure_gql_refresh_task(proxy_url: str, cookies: str, force_refresh: bool) -> "asyncio.Task[None]":
    """Single-flight refresh per event loop; the task reference is kept so it is never garbage-collected mid-scan."""
    loop = asyncio.get_running_loop()
    loop_id = id(loop)
    task = _GQL_REFRESH_TASKS.get(loop_id)
    if task is not None and not task.done() and task.get_loop() is loop:
        return task
    if len(_GQL_REFRESH_TASKS) > 8:
        for key in [k for k, t in _GQL_REFRESH_TASKS.items() if t.done()]:
            _GQL_REFRESH_TASKS.pop(key, None)
    task = asyncio.create_task(_refresh_gql_query_ids(proxy_url, cookies, force_refresh))
    _GQL_REFRESH_TASKS[loop_id] = task
    return task


async def _refresh_gql_query_ids(proxy_url: str, cookies: str, force_refresh: bool) -> None:
    global _GQL_ID_REFRESHED_AT
    scan_key = _ck("gql_id_scan", egress=proxy_url)
    try:
        async with _gql_discovery_lock():
            # Another coroutine may have refreshed while we waited for the lock.
            if not force_refresh and _GQL_ID_CACHE and (time.monotonic() - _GQL_ID_REFRESHED_AT) < _GQL_ID_TTL_SEC:
                return
            manifest_res, bundle_res = await asyncio.gather(
                _fetch_gql_manifest(proxy_url),
                _discover_gql_query_ids_from_bundles(proxy_url, cookies=cookies),
                return_exceptions=True,
            )
            discovered: dict[str, str] = {}
            sources: dict[str, str] = {}
            if isinstance(manifest_res, dict):
                for op, qid in manifest_res.items():
                    discovered[op] = qid
                    sources[op] = "manifest"
            elif isinstance(manifest_res, BaseException):
                logger.debug("X GraphQL manifest skipped: %s", manifest_res)
            if isinstance(bundle_res, dict):
                for op, qid in bundle_res.items():
                    discovered[op] = qid
                    sources[op] = "bundle"
            elif isinstance(bundle_res, BaseException):
                logger.debug("X GraphQL bundle scan skipped: %s", bundle_res)

            if discovered:
                _GQL_ID_CACHE.update(discovered)
                _GQL_ID_SOURCES.update(sources)
                _GQL_ID_REFRESHED_AT = time.monotonic()
                _note_success(scan_key)
                logger.info("Refreshed %d X GraphQL queryIds (%s)", len(discovered), ",".join(sorted(set(sources.values()))))
            else:
                _trip_cooldown(scan_key, 300.0)
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # never let a background refresh die with an unretrieved exception
        logger.warning("X GraphQL queryId refresh failed: %s", exc)
        _trip_cooldown(scan_key, 300.0)


async def _fetch_gql_manifest(proxy_url: str = "") -> dict[str, str]:
    """
    Downloads the community daily-regenerated X GraphQL manifest and extracts queryIds (+ feature flags) for the
    operations RSSBar uses. Accepts `{"graphql": {Op: {"queryId", "features"}}}` or any list of
    `{"queryId", "operationName"}` entries. Parsed once per refresh window and immediately discarded (1C1G friendly).
    """
    url = os.getenv("X_GRAPHQL_MANIFEST_URL", _DEFAULT_GQL_MANIFEST_URL).strip()
    if not url or url.lower() in {"off", "0", "false", "none", "disabled"}:
        return {}
    ck = _ck("gql_manifest", egress=proxy_url)
    if _is_in_cooldown(ck):
        return {}
    page = await fetch_l1_tls(url, headers={"Accept": "application/json"}, proxy_url=proxy_url, timeout=15.0)
    data = page.json_data
    if data is None and page.html:
        try:
            data = json.loads(page.html)
        except Exception:
            data = None
    if page.status_code >= 400 or not isinstance(data, (dict, list)):
        _trip_cooldown(ck, 1800.0, escalate=False)
        return {}

    wanted = set(_DEFAULT_GQL_QUERY_IDS.keys())
    found: dict[str, str] = {}

    def take(op: Any, qid: Any, features: Any) -> None:
        if not isinstance(op, str) or op not in wanted or not isinstance(qid, str) or not _GQL_QID_RE.fullmatch(qid):
            return
        found[op] = qid
        if isinstance(features, dict) and features:
            _GQL_FEATURES_CACHE[op] = {k: v for k, v in features.items() if isinstance(k, str) and isinstance(v, bool)}

    graphql = data.get("graphql") if isinstance(data, dict) else None
    if isinstance(graphql, dict):
        for op, spec in graphql.items():
            if isinstance(spec, dict):
                take(op, spec.get("queryId"), spec.get("features"))
    if not found:
        stack: list[Any] = [data]
        budget = 200_000
        while stack and budget > 0:
            budget -= 1
            node = stack.pop()
            if isinstance(node, dict):
                if "queryId" in node and "operationName" in node:
                    take(node.get("operationName"), node.get("queryId"), node.get("features"))
                stack.extend(v for v in node.values() if isinstance(v, (dict, list)))
            elif isinstance(node, list):
                stack.extend(v for v in node if isinstance(v, (dict, list)))
    if found:
        _note_success(ck)
    else:
        _trip_cooldown(ck, 1800.0, escalate=False)
    return found


_GQL_BUNDLE_PATTERNS = (
    re.compile(r"""queryId\s*:\s*["'`]([A-Za-z0-9_-]{16,48})["'`]\s*,\s*operationName\s*:\s*["'`]([A-Za-z0-9_]+)["'`]"""),
    re.compile(r"""operationName\s*:\s*["'`]([A-Za-z0-9_]+)["'`]\s*,\s*(?:operationType\s*:\s*["'`]\w+["'`]\s*,\s*)?queryId\s*:\s*["'`]([A-Za-z0-9_-]{16,48})["'`]"""),
)
_GQL_BUNDLE_MAX_SCAN = 12
_JS_URL_RE = re.compile(r"""https://abs\.twimg\.com/[^\s"'<>`]+?\.js""")
_JS_REL_RE = re.compile(r"""["'`](/responsive-web/client-web[^"'`\s]+?\.js)["'`]""")
_CHUNK_MAP_RE = re.compile(r'"((?:endpoints|api|bundle\.[A-Za-z]*(?:Timeline|Profile|Tweet|Search|List)[A-Za-z]*)[A-Za-z0-9_.-]*)":"([0-9a-f]{5,12})"')


def _extract_query_ids_from_js(js: str, wanted: set[str], found: dict[str, str]) -> None:
    for qid, op in _GQL_BUNDLE_PATTERNS[0].findall(js):
        if op in wanted:
            found.setdefault(op, qid)
    for op, qid in _GQL_BUNDLE_PATTERNS[1].findall(js):
        if op in wanted:
            found.setdefault(op, qid)


def _rank_bundle_url(u: str) -> tuple[int, int]:
    low = u.lower()
    if "/main." in low:
        rank = 0
    elif "endpoints" in low or "/api." in low or ".api" in low:
        rank = 1
    elif "client-web" in low and ("timeline" in low or "profile" in low or "tweet" in low):
        rank = 2
    elif "client-web" in low:
        rank = 3
    else:
        rank = 4
    return rank, len(u)


async def _discover_gql_query_ids_from_bundles(proxy_url: str = "", cookies: str = "") -> dict[str, str]:
    """
    Scrapes X's entry HTML (authenticated when cookies are provided) and up to 12 prioritized JS bundles —
    including lazy endpoint chunks resolved from the webpack chunk map — to extract live legacy GraphQL queryIds.
    Stops early as soon as every wanted operation is resolved.
    """
    entry_url = "https://x.com/home" if cookies else "https://x.com/explore"
    page = await fetch_l1_tls(entry_url, cookies=cookies, proxy_url=proxy_url, timeout=8.0)
    if page.status_code >= 400 or not page.html:
        return {}
    html = page.html
    wanted = set(_DEFAULT_GQL_QUERY_IDS.keys())
    found: dict[str, str] = {}
    _extract_query_ids_from_js(html, wanted, found)

    urls: set[str] = set(_JS_URL_RE.findall(html))
    urls.update("https://abs.twimg.com" + rel for rel in _JS_REL_RE.findall(html))
    scanned: set[str] = set()

    async def fetch_js(js_u: str) -> str:
        try:
            jp = await fetch_l1_tls(js_u, proxy_url=proxy_url, timeout=8.0)
            return jp.html if jp.status_code == 200 and jp.html else ""
        except Exception:
            return ""

    for _round in range(2):
        batch = sorted(urls - scanned, key=_rank_bundle_url)[: max(0, _GQL_BUNDLE_MAX_SCAN - len(scanned))]
        if not batch or wanted.issubset(found):
            break
        scanned.update(batch)
        bodies = await asyncio.gather(*(fetch_js(u) for u in batch))
        for body in bodies:
            if not body:
                continue
            _extract_query_ids_from_js(body, wanted, found)
            # Resolve lazily-loaded endpoint chunks referenced from the runtime chunk map (`"endpoints.X":"hash"`).
            for name, chash in _CHUNK_MAP_RE.findall(body):
                urls.add(f"https://abs.twimg.com/responsive-web/client-web/{name}.{chash}a.js")
        if wanted.issubset(found):
            break
    return found


def _gql_features_for(op_name: str, base: dict[str, Any]) -> dict[str, Any]:
    feats = dict(base)
    feats.update(_GQL_FEATURES_CACHE.get(op_name) or {})
    feats.update(_GQL_FEATURE_PATCH)
    return feats


_MISSING_FEATURES_RE = re.compile(r"features? cannot be null:\s*([A-Za-z0-9_,\s]+)", re.IGNORECASE)


def _learn_missing_features(payload: Any, snippet: str) -> bool:
    """Parses X's `The following features cannot be null: a, b` 400 errors and patches them in (returns True if learned)."""
    texts: list[str] = [snippet or ""]
    if isinstance(payload, dict):
        for err in payload.get("errors") or []:
            if isinstance(err, dict):
                texts.append(str(err.get("message") or ""))
    learned = False
    for t in texts:
        m = _MISSING_FEATURES_RE.search(t)
        if not m:
            continue
        for name in re.split(r"[,\s]+", m.group(1)):
            name = name.strip()
            if name and re.fullmatch(r"[a-z0-9_]{3,96}", name) and name not in _GQL_FEATURE_PATCH:
                _GQL_FEATURE_PATCH[name] = True
                learned = True
    if len(_GQL_FEATURE_PATCH) > 256:
        _GQL_FEATURE_PATCH.clear()
    return learned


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
    gql_key = _ck("gql_byoc", account=parse_cookie_header(cookies).get("auth_token", ""))
    qids = await _get_gql_query_ids(proxy_url, cookies=cookies)

    async def call_gql(op_name: str, variables: dict[str, Any], features: dict[str, Any]) -> tuple[int, Any, str]:
        """
        Self-healing GraphQL call: refreshes queryIds on 404 / missing id, and learns missing feature flags from
        X's `features cannot be null` 400 responses (max 3 attempts, rotation refreshes are coalesced globally).
        """
        nonlocal qids
        rotated = False
        patched = False
        last: tuple[int, Any, str] = (404, None, "queryId rotated")
        for _attempt in range(3):
            qid = qids.get(op_name)
            if not qid:
                if rotated:
                    return 0, None, f"missing queryId for {op_name}"
                rotated = True
                qids = await _get_gql_query_ids(proxy_url, cookies=cookies, force_refresh=True)
                continue
            params = urlencode(
                {
                    "variables": json.dumps(variables, separators=(",", ":")),
                    "features": json.dumps(_gql_features_for(op_name, features), separators=(",", ":")),
                }
            )
            gql_url = f"https://x.com/i/api/graphql/{qid}/{op_name}?{params}"
            page = await fetch_l1_tls(gql_url, cookies=cookies, headers=hdrs, proxy_url=proxy_url, timeout=12.0)
            body = page.html or ""
            last = (page.status_code, page.json_data, body[:180])
            if page.status_code == 404 and not rotated:
                logger.info("X GraphQL %s returned 404 (queryId rotated), refreshing queryIds", op_name)
                rotated = True
                fresh = await _get_gql_query_ids(proxy_url, cookies=cookies, force_refresh=True)
                if fresh.get(op_name) == qid:
                    # Nothing new discovered — drop the stale dynamic id so the baseline / manifest id is tried next time.
                    _GQL_ID_CACHE.pop(op_name, None)
                    fresh = await _get_gql_query_ids(proxy_url, cookies=cookies)
                    if fresh.get(op_name) == qid:
                        return last
                qids = fresh
                continue
            if page.status_code == 400 and not patched and _learn_missing_features(page.json_data, body[:2000]):
                logger.info("X GraphQL %s requested new feature flags; retrying with learned features", op_name)
                patched = True
                continue
            return last
        return last

    def is_auth_error(status: int, payload: Any) -> bool:
        # 401 is an unambiguous session rejection. A bare 403 is usually WAF / risk-control (226) / region
        # gating: only treat it as expired when X returns an explicit authentication error code.
        if status == 401:
            return True
        if isinstance(payload, dict):
            for err in payload.get("errors") or []:
                if isinstance(err, dict) and err.get("code") in {32, 64, 89, 239, 326, 353}:
                    return True
        return False

    title = f"{_target_display_label(target)} / X"
    desc = ""

    if target.target_type == "news":
        q_news = ((target.extra or {}).get("q") or ("" if (target.extra or {}).get("story_id") else target.target_id) or "").strip()
        last_err = ""
        for op_name in ("ExploreSidebar", "ExplorePage"):
            status, data, snippet = await call_gql(op_name, {}, _GQL_DEFAULT_FEATURES)
            if is_auth_error(status, data):
                return SocialFetchResult(platform="x", auth_expired=True, error=f"{op_name} auth rejected ({status})")
            if status == 429:
                _trip_cooldown(gql_key, 180.0)
                return SocialFetchResult(platform="x", error="GraphQL 429 rate-limited")
            if status >= 400 or not isinstance(data, dict):
                last_err = f"{op_name} HTTP {status}: {snippet[:60]}"
                continue
            n_items = parse_x_graphql_news(data, query=q_news, max_items=max_items)
            if n_items:
                return SocialFetchResult(
                    platform="x",
                    level_used="L1",
                    title=f"X Today's News · {q_news}" if q_news else "X Today's News",
                    description="通过 X 登录态 GraphQL 获取的实时 Today's News",
                    site_url=target.url,
                    items=n_items,
                    notes=[f"通过 L1 GraphQL ({op_name}) 获取 {len(n_items)} 条 Today's News（含原生分类/热度/配图）"],
                )
            last_err = f"{op_name} returned 0 news stories"
        return SocialFetchResult(platform="x", error=last_err or "ExploreSidebar returned 0 news stories")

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
                _trip_cooldown(gql_key, 180.0)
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
        _trip_cooldown(gql_key, 180.0)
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


def _record_ssr_health(state: str, detail: str = "") -> None:
    _SSR_HEALTH.update({"state": state, "at": time.time(), "detail": detail[:160]})


_SSR_DISABLED_RE = re.compile(r'"isSsrDisabled"\s*:\s*true')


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
    Fetches `https://x.com/{handle}` (or a single `/status/{id}` page) via x-web TanStack Start SSR in a single L1 TLS
    request (~350ms, ZERO login) and decodes the embedded Relay GraphQL stream with a multi-strategy decoder.
    Detects X's per-egress `isSsrDisabled` switch and parks the channel (30 min, scoped to this egress) instead of
    wasting a request every poll; schema drift is surfaced in diagnostics (`ssr_relay_state`).
    """
    ck = _ck("x_ssr_relay", egress=proxy_url)
    focal_id = ""
    if target.target_type == "status":
        focal_id = str(target.target_id)
        handle = ((target.extra or {}).get("handle") or "i").lstrip("@") or "i"
    else:
        handle = target.target_id.lstrip("@")
        if handle.isdigit():
            uinfo = await _resolve_user_profile_fx(handle, proxy_url)
            if uinfo and uinfo.get("screen_name") and not uinfo["screen_name"].isdigit():
                handle = uinfo["screen_name"]
            else:
                return SocialFetchResult(platform="x", error="numeric user_id requires screen_name for SSR Relay")

    if focal_id:
        url = f"https://x.com/{quote(handle)}/status/{quote(focal_id)}"
    else:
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
        return SocialFetchResult(platform="x", error=str(exc)[:160])

    if page.status_code == 429:
        _trip_cooldown(ck, 120.0)
        _record_ssr_health("rate_limited", "HTTP 429")
        return SocialFetchResult(platform="x", error="HTTP 429 rate-limited")
    if page.status_code >= 400 or not page.html:
        return SocialFetchResult(platform="x", error=f"HTTP {page.status_code}")

    profile_meta, items = await asyncio.to_thread(
        parse_x_ssr_relay_html,
        page.html,
        handle=handle,
        max_items=max_items if not focal_id else 200,
        exclude_retweets=exclude_retweets,
        exclude_replies=exclude_replies and not focal_id,
        media_only=media_only and not focal_id,
    )
    if focal_id:
        items = [it for it in items if it.canonical_url.endswith(f"/status/{focal_id}")][:1]

    if not items:
        if _SSR_DISABLED_RE.search(page.html):
            _trip_cooldown(ck, 1800.0, escalate=False)
            _record_ssr_health("disabled", "x.com isSsrDisabled=true on this egress")
            return SocialFetchResult(platform="x", error="x.com 已对当前出口关闭 SSR 预渲染（isSsrDisabled），30 分钟后自动重试")
        if not _extract_tsr_relay_blobs(page.html):
            _trip_cooldown(ck, 600.0)
            _record_ssr_health("schema_miss", f"no Relay payload in {len(page.html)}B HTML")
            return SocialFetchResult(platform="x", error="x.com HTML 中未发现 Relay 数据流（页面结构可能已变更）")
        _record_ssr_health("empty", "Relay payload present but 0 tweets after filters")
        return SocialFetchResult(platform="x", error="no chronological SSR Relay tweets found in x.com HTML")

    _note_success(ck)
    _record_ssr_health("ok")
    # Selectively hydrate full X Article blocks / truncated long posts via the anonymous status chain.
    items = await _hydrate_truncated_tweets(items, proxy_url)

    display_name = profile_meta.get("name") or handle
    sn = profile_meta.get("screen_name") or handle
    desc = profile_meta.get("description") or ""
    if profile_meta.get("id") and not focal_id:
        _set_cached_user(sn, profile_meta)

    if focal_id:
        it0 = items[0]
        author = it0.author or f"@{handle}"
        return SocialFetchResult(
            platform="x",
            level_used="L1",
            title=f"{author} / X",
            site_url=it0.canonical_url,
            items=items,
            notes=[f"通过 X 零登录 SSR Relay 通道获取单条推文 ({focal_id})"],
        )
    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"{display_name} (@{sn}) / X" if display_name != sn else f"@{sn} / X",
        description=desc,
        site_url=f"https://x.com/{sn}",
        items=items,
        notes=[f"通过 X 零登录实时 SSR Relay 通道获取 {len(items)} 条真实时间线推文（无旧推污染）"],
    )


_RELAY_BLOB_MAX = 96
_RELAY_STR_MAX_BYTES = 8 * 1024 * 1024
# JSON-stringified Relay payload starts: a JS/JSON string literal whose content begins with `{"data":` or `{"errors":`.
_RELAY_STR_START_RE = re.compile(r'"\{\\"(?:data|errors)\\"\s*:')
# Raw (non-stringified) hydration objects: `{"data":{"user...` / `{"data":{"tweet...` etc.
_RELAY_RAW_START_RE = re.compile(r'\{"data"\s*:\s*\{"(?:user|tweet|threaded|timeline|list|search)')


def _extract_tsr_relay_blobs(html: str) -> list[dict[str, Any]]:
    """
    Multi-strategy extractor for Relay GraphQL payloads embedded in x.com SSR HTML:
    1. JSON-stringified literals in any key form (`value:"{\\"data\\":...}"`, `"value":"..."`, `data:"..."`)
    2. Raw JSON hydration objects (`{"data":{"user_result_by_screen_name":...}}`) e.g. inside
       `<script type="application/json">` or future non-stringified streams
    Bounded (96 blobs, 8MB per literal) to stay safe on 1C1G VPSes.
    """
    blobs: list[dict[str, Any]] = []
    if not html:
        return blobs
    dec = json.JSONDecoder()
    covered: list[tuple[int, int]] = []

    def inside_covered(pos: int) -> bool:
        return any(a <= pos < b for a, b in covered)

    pos = 0
    while len(blobs) < _RELAY_BLOB_MAX:
        m = _RELAY_STR_START_RE.search(html, pos)
        if not m:
            break
        start = m.start()
        try:
            raw_str, end_idx = dec.raw_decode(html, start)
            if isinstance(raw_str, str) and len(raw_str) <= _RELAY_STR_MAX_BYTES:
                obj = json.loads(raw_str)
                if isinstance(obj, dict) and ("data" in obj or "errors" in obj):
                    blobs.append(obj)
                    covered.append((start, end_idx))
            pos = max(end_idx, m.end())
        except Exception:
            pos = m.end()

    pos = 0
    while len(blobs) < _RELAY_BLOB_MAX:
        m = _RELAY_RAW_START_RE.search(html, pos)
        if not m:
            break
        start = m.start()
        if inside_covered(start):
            pos = m.end()
            continue
        try:
            obj, end_idx = dec.raw_decode(html, start)
            if isinstance(obj, dict):
                blobs.append(obj)
                covered.append((start, end_idx))
            pos = max(end_idx, m.end())
        except Exception:
            pos = m.end()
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
        bdata = blob.get("data") if isinstance(blob.get("data"), dict) else {}
        u_wrap = bdata.get("user_result_by_screen_name") or bdata.get("user")
        u_root = u_wrap.get("result") if isinstance(u_wrap, dict) else None
        if isinstance(u_root, dict):
            uc = u_root.get("core") or u_root.get("legacy") or {}
            if uc.get("screen_name") and not profile_meta.get("screen_name"):
                profile_meta["screen_name"] = str(uc.get("screen_name") or handle)
            if uc.get("name") and not profile_meta.get("name"):
                profile_meta["name"] = str(uc.get("name") or "")
            if u_root.get("rest_id") and not profile_meta.get("id"):
                profile_meta["id"] = str(u_root.get("rest_id") or "")
            bio = ((u_root.get("profile_bio") or {}).get("description")) or (u_root.get("legacy") or {}).get("description") or ""
            if bio and not profile_meta.get("description"):
                profile_meta["description"] = str(bio).strip()

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            # Filter out promoted / ad timeline items so RSS never includes X ads!
            if node.get("promotedMetadata") or node.get("promoted_metadata") or node.get("ad_metadata"):
                return
            if node.get("__typename") == "Tweet" and (
                isinstance(node.get("details"), dict) or isinstance(node.get("legacy"), dict)
            ):
                outer_tid = str(node.get("rest_id") or (node.get("legacy") or {}).get("id_str") or "").strip()
                if outer_tid and outer_tid not in seen:
                    det = node.get("details") or {}
                    leg = node.get("legacy") or {}

                    # Detect Retweet
                    rt_node = _unwrap_gql_tweet_node(
                        ((node.get("retweeted_tweet_results") or {}).get("result"))
                        or ((leg.get("retweeted_status_result") or {}).get("result"))
                    )
                    is_rt = rt_node is not None or str(det.get("full_text") or leg.get("full_text") or "").startswith("RT @")
                    is_reply = bool(det.get("in_reply_to_status_id_str") or leg.get("in_reply_to_status_id_str"))

                    if not (exclude_retweets and is_rt) and not (exclude_replies and is_reply):
                        outer_sn, outer_name = _extract_relay_user(node, handle)
                        retweeted_by = ""
                        active = node
                        if rt_node is not None and (
                            isinstance(rt_node.get("details"), dict) or isinstance(rt_node.get("legacy"), dict)
                        ):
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
                                if isinstance(q_node, dict) and (
                                    isinstance(q_node.get("details"), dict) or isinstance(q_node.get("legacy"), dict)
                                ):
                                    q_txt, q_urls, q_art_imgs = _extract_relay_tweet_text_and_article(q_node)
                                    q_sn, q_aname = _extract_relay_user(q_node, "i")
                                    q_id = str(q_node.get("rest_id") or "")
                                    q_imgs, _ = _extract_legacy_media(
                                        q_node.get("media_entities2")
                                        or ((q_node.get("legacy") or {}).get("extended_entities") or {}).get("media")
                                        or []
                                    )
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
                                active_tid = str(active.get("rest_id") or (active.get("legacy") or {}).get("id_str") or outer_tid)
                                created_iso = (
                                    _epoch_ms_to_iso(det.get("created_at_ms"))
                                    or _epoch_ms_to_iso((active.get("details") or {}).get("created_at_ms"))
                                    or str(leg.get("created_at") or (active.get("legacy") or {}).get("created_at") or "")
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
        _trip_cooldown(_ck("syndication_list", egress=proxy_url), 180.0)
        return SocialFetchResult(platform="x", error="HTTP 429 rate-limited")
    if page.status_code >= 400:
        return SocialFetchResult(platform="x", error=f"HTTP {page.status_code}")

    embedded = await asyncio.to_thread(extract_embedded_json_sources, page.html)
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
    items = await _hydrate_truncated_tweets(items, proxy_url)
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
    if uid and not _is_in_cooldown(_ck("syndication_uid", egress=proxy_url)):
        candidates.append(("syndication_uid", f"https://syndication.twitter.com/srv/timeline-profile/user-id/{uid}"))
    if not _is_in_cooldown(_ck("syndication_screen", egress=proxy_url)):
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
            _trip_cooldown(_ck(ch_key, egress=proxy_url), 240.0 if ch_key == "syndication_screen" else 120.0)
            sub_errors.append(f"{ch_key}: HTTP 429")
            continue
        if page.status_code >= 400:
            sub_errors.append(f"{ch_key}: HTTP {page.status_code}")
            continue

        embedded = await asyncio.to_thread(extract_embedded_json_sources, page.html)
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
            items, clipped_stale = _filter_stale_top_liked_cliff(items, pinned_ids=_extract_syndication_pinned_ids(entries))
            items = await _hydrate_truncated_tweets(items, proxy_url)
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


_TWITTER_EPOCH_MS = 1288834974657
_STATUS_ID_RE = re.compile(r"/status/(\d+)")


def _snowflake_to_datetime(tid: str) -> Optional[datetime]:
    """Decodes the creation time embedded in an X Snowflake ID (exact to the millisecond for post-2010 tweets)."""
    try:
        val = int(tid)
    except (TypeError, ValueError):
        return None
    if val < (1 << 22):
        return None
    ms = (val >> 22) + _TWITTER_EPOCH_MS
    try:
        return datetime.fromtimestamp(ms / 1000.0, tz=timezone.utc)
    except (OverflowError, OSError, ValueError):
        return None


def _item_tweet_id(it: WorkerItem) -> str:
    m = _STATUS_ID_RE.search(it.canonical_url or it.guid or "")
    return m.group(1) if m else ""


def _item_datetime(it: WorkerItem) -> Optional[datetime]:
    """Published timestamp, falling back to the Snowflake-encoded creation time when dates are missing/invalid."""
    if it.published_at:
        try:
            dt = datetime.fromisoformat(it.published_at.replace("Z", "+00:00"))
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            pass
    return _snowflake_to_datetime(_item_tweet_id(it))


def _extract_syndication_pinned_ids(entries: list[Any]) -> set[str]:
    """Collects pinned tweet IDs advertised by Syndication user objects / pinned entry markers."""
    pinned: set[str] = set()
    for entry in entries or []:
        if not isinstance(entry, dict):
            continue
        tweet = (entry.get("content") or {}).get("tweet") if isinstance(entry.get("content"), dict) else None
        if not isinstance(tweet, dict):
            continue
        tid = str(tweet.get("id_str") or tweet.get("id") or "")
        marker = f"{entry.get('entry_id', '')} {entry.get('type', '')} {entry.get('sort_index', '')}".lower()
        if tid and ("pin" in marker or tweet.get("is_pinned") is True):
            pinned.add(tid)
        for user_obj in (tweet.get("user"), (tweet.get("retweeted_status") or {}).get("user") if isinstance(tweet.get("retweeted_status"), dict) else None):
            if isinstance(user_obj, dict):
                for pid in user_obj.get("pinned_tweet_ids_str") or []:
                    if str(pid).isdigit():
                        pinned.add(str(pid))
    return pinned


def _filter_stale_top_liked_cliff(
    items: list[WorkerItem],
    max_gap_days: int = 90,
    *,
    pinned_ids: Optional[set[str]] = None,
    now: Optional[datetime] = None,
    recent_days: int = 60,
) -> tuple[list[WorkerItem], bool]:
    """
    Detects X Syndication's "few recent tweets + 1-year-old Top-Liked archive" cliff, robust to pinned tweets:
    1. Pinned tweets (explicit IDs) are excluded from cliff detection so an old pinned post can never mask
       (or fake) the cliff.
    2. Remaining tweets are ordered by real time (published date, Snowflake fallback) and scanned for the FIRST
       gap larger than `max_gap_days` between consecutive tweets — not just items[0] vs items[1].
    3. Only clips when the newest non-pinned tweet is recent (within `recent_days`): inactive accounts keep their
       genuine history instead of being wrongly truncated.
    Everything older than the cliff (including stale pinned tweets) is dropped; original order is preserved.
    """
    if len(items) < 2:
        return items, False
    pinned = {p for p in (pinned_ids or set()) if p}
    now_dt = now or datetime.now(timezone.utc)
    timeline: list[tuple[datetime, int]] = []
    for idx, it in enumerate(items):
        if _item_tweet_id(it) in pinned:
            continue
        dt = _item_datetime(it)
        if dt is not None:
            timeline.append((dt, idx))
    if len(timeline) < 2:
        return items, False
    timeline.sort(key=lambda pair: pair[0], reverse=True)
    newest = timeline[0][0]
    if (now_dt - newest).days > recent_days:
        return items, False

    boundary: Optional[datetime] = None
    for (t_a, _), (t_b, _) in zip(timeline, timeline[1:]):
        if (t_a - t_b).days > max_gap_days:
            boundary = t_a
            break
    if boundary is None:
        return items, False

    kept: list[WorkerItem] = []
    for it in items:
        dt = _item_datetime(it)
        if dt is None or dt >= boundary:
            kept.append(it)
    if not kept or len(kept) == len(items):
        return items, False
    return kept, True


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
