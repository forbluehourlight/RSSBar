from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any, Optional
from urllib.parse import parse_qs, quote, urlparse

from app.models.schemas import WorkerItem


class SessionExpiredError(RuntimeError):
    """Raised when a walled-garden platform rejects or expires BYOC cookies/tokens (triggers HITL alert)."""

    def __init__(self, platform: str, domain: str, message: str):
        super().__init__(message)
        self.platform = platform
        self.domain = domain


X_TREND_REGIONS: dict[str, tuple[str, str]] = {
    "worldwide": ("", "全球"),
    "global": ("", "全球"),
    "us": ("united-states", "美国"),
    "united-states": ("united-states", "美国"),
    "jp": ("japan", "日本"),
    "japan": ("japan", "日本"),
    "uk": ("united-kingdom", "英国"),
    "gb": ("united-kingdom", "英国"),
    "united-kingdom": ("united-kingdom", "英国"),
    "tw": ("taiwan", "台湾"),
    "taiwan": ("taiwan", "台湾"),
    "hk": ("hong-kong", "香港"),
    "hong-kong": ("hong-kong", "香港"),
    "sg": ("singapore", "新加坡"),
    "singapore": ("singapore", "新加坡"),
    "kr": ("korea", "韩国"),
    "korea": ("korea", "韩国"),
    "ca": ("canada", "加拿大"),
    "canada": ("canada", "加拿大"),
    "au": ("australia", "澳大利亚"),
    "australia": ("australia", "澳大利亚"),
    "de": ("germany", "德国"),
    "germany": ("germany", "德国"),
    "fr": ("france", "法国"),
    "france": ("france", "法国"),
}


def normalize_x_trend_region(raw: str) -> tuple[str, str]:
    """Maps any region alias to a whitelisted `(slug, zh_label)` tuple."""
    key = (raw or "worldwide").strip().lower()
    return X_TREND_REGIONS.get(key, ("", "全球"))


@dataclass
class SocialTarget:
    platform: str  # x | xiaohongshu | zhihu | wechat_mp | bluesky | telegram
    target_type: str  # profile | column | hot | account | search | article
    target_id: str
    url: str
    domain: str
    extra: dict[str, str] = field(default_factory=dict)


@dataclass
class SocialFetchResult:
    platform: str
    level_used: str = "L1"
    title: str = ""
    description: str = ""
    site_url: str = ""
    items: list[WorkerItem] = field(default_factory=list)
    auth_expired: bool = False
    error: str = ""
    notes: list[str] = field(default_factory=list)


def parse_cookie_header(cookie_str: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for pair in (cookie_str or "").split(";"):
        if "=" in pair:
            k, v = pair.split("=", 1)
            k = k.strip()
            if k:
                out[k] = v.strip()
    return out


def sanitize_js_initial_state(raw_js: str) -> Any:
    """
    Converts JavaScript object literals emitted in window.__INITIAL_STATE__
    (e.g. Xiaohongshu's `undefined` values) into strict JSON safely.
    """
    if not raw_js:
        return None
    # Replace bare JS `undefined` values outside quoted strings with JSON `null`.
    cleaned = re.sub(r'(?<=[:\[,\s])undefined(?=[,\]\}\s])', "null", raw_js)
    cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
    try:
        return json.loads(cleaned)
    except Exception:
        return None


def extract_initial_state_from_html(html: str) -> Any:
    """Extracts window.__INITIAL_STATE__ = {...} from SSR HTML (Xiaohongshu / Zhihu / Vue SSR)."""
    if not html:
        return None
    start_m = re.search(r"window\.__INITIAL_STATE__\s*=\s*(?=\{)", html)
    if start_m:
        # Take the whole script body up to </script>: a lazy `{.*?};` match truncates at the first `};`
        # that appears INSIDE a JSON string value (titles, descriptions), yielding None.
        end = html.find("</script>", start_m.end())
        blob = html[start_m.end(): end if end >= 0 else len(html)].strip()
        blob = blob.rstrip(";").rstrip()
        parsed = sanitize_js_initial_state(blob)
        if parsed is not None:
            return parsed
        # Trailing statements after the object (`...};window.foo=1`): decode just the leading JSON value.
        cleaned = re.sub(r'(?<=[:\[,\s])undefined(?=[,\]\}\s])', "null", blob)
        cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
        try:
            obj, _end = json.JSONDecoder().raw_decode(cleaned)
            return obj
        except Exception:
            pass
    m = re.search(r"window\.__INITIAL_STATE__\s*=\s*(\{.*?\})\s*(?:;|</script>)", html, re.S)
    if not m:
        return None
    return sanitize_js_initial_state(m.group(1))


def parse_social_url(raw_url: str) -> Optional[SocialTarget]:
    """
    Auto-recognizes walled-garden & federated social URLs so One-Click Discover
    routes them directly to the dedicated high-precision Social Adapter!
    """
    u = urlparse(raw_url.strip())
    host = (u.hostname or "").lower()
    path = (u.path or "").strip("/")
    parts = [p for p in path.split("/") if p]
    qs = parse_qs(u.query)

    # 1. X / Twitter (profiles, replies, media, lists, search/hashtags, single tweets & X Articles)
    if raw_url.strip().lower().startswith("x://"):
        x_rest = raw_url.strip()[4:].strip("/")
        x_parts = [p for p in x_rest.split("/") if p]
        if len(x_parts) >= 2 and x_parts[0].lower() == "list":
            lid = x_parts[1]
            return SocialTarget(
                platform="x",
                target_type="list",
                target_id=lid,
                url=f"https://x.com/i/lists/{lid}",
                domain="x.com",
            )
        if len(x_parts) >= 2 and x_parts[0].lower() == "search":
            q_str = "/".join(x_parts[1:])
            return SocialTarget(
                platform="x",
                target_type="search",
                target_id=q_str,
                url=f"https://x.com/search?q={q_str}",
                domain="x.com",
            )
        if x_parts and x_parts[0].lower() == "news":
            topic = "/".join(x_parts[1:]).strip()
            clean_url = f"https://x.com/i/news?q={quote(topic)}" if topic else "https://x.com/i/news"
            return SocialTarget(
                platform="x",
                target_type="news",
                target_id=topic,
                url=clean_url,
                domain="x.com",
                extra={"q": topic} if topic else {},
            )
        if x_parts and x_parts[0].lower() == "trends":
            raw_region = x_parts[1].lower() if len(x_parts) >= 2 else "worldwide"
            slug, _label = normalize_x_trend_region(raw_region)
            region = slug or "worldwide"
            return SocialTarget(
                platform="x",
                target_type="trends",
                target_id=region,
                url=f"https://x.com/i/trends?region={region}" if region != "worldwide" else "https://x.com/i/trends",
                domain="x.com",
                extra={"region": region},
            )
        if x_parts:
            handle = x_parts[-1].lstrip("@")
            return SocialTarget(
                platform="x",
                target_type="profile",
                target_id=handle,
                url=f"https://x.com/{handle}",
                domain="x.com",
            )

    if host in {
        "x.com",
        "www.x.com",
        "twitter.com",
        "www.twitter.com",
        "mobile.twitter.com",
        "fxtwitter.com",
        "www.fxtwitter.com",
        "vxtwitter.com",
        "fixupx.com",
    }:
        extra_opts: dict[str, str] = {}
        for opt_key in ("exclude_retweets", "exclude_replies", "include_replies", "media_only", "no_cookie"):
            vals = qs.get(opt_key)
            if vals and vals[0].strip().lower() in {"1", "true", "yes", "on"}:
                extra_opts[opt_key] = "1"
        prod_raw = ((qs.get("product") or [""])[0] or "").strip().lower()
        f_raw = ((qs.get("f") or [""])[0] or "").strip().lower()
        if prod_raw in {"top", "latest"}:
            extra_opts["product"] = prod_raw
        elif f_raw == "top":
            extra_opts["product"] = "top"
        elif f_raw == "live":
            extra_opts["product"] = "latest"
        win_raw = ((qs.get("window") or [""])[0] or "").strip().lower()
        if win_raw in {"1h", "1d", "3d", "7d", "30d"}:
            extra_opts["window"] = win_raw
        lang_raw = ((qs.get("lang") or [""])[0] or "").strip().lower()
        if lang_raw in {"auto", "zh", "en", "ja", "ko"}:
            extra_opts["lang"] = lang_raw
        region_raw = ((qs.get("region") or [""])[0] or "").strip().lower()
        if region_raw:
            r_slug, _r_lbl = normalize_x_trend_region(region_raw)
            extra_opts["region"] = r_slug or "worldwide"

        # 1a. X Lists & direct numeric user IDs: https://x.com/i/lists/{list_id} or https://x.com/i/user/{uid}
        if len(parts) >= 3 and parts[0].lower() == "i" and parts[1].lower() == "user" and parts[2].isdigit():
            uid = parts[2]
            return SocialTarget(
                platform="x",
                target_type="profile",
                target_id=uid,
                url=f"https://x.com/i/user/{uid}",
                domain="x.com",
                extra={**extra_opts, "user_id": uid},
            )
        if len(parts) >= 3 and parts[0].lower() == "i" and parts[1].lower() == "lists" and parts[2].isdigit():
            lid = parts[2]
            return SocialTarget(
                platform="x",
                target_type="list",
                target_id=lid,
                url=f"https://x.com/i/lists/{lid}",
                domain="x.com",
                extra=extra_opts,
            )
        if len(parts) >= 3 and parts[1].lower() == "lists" and parts[2].isdigit():
            lid = parts[2]
            return SocialTarget(
                platform="x",
                target_type="list",
                target_id=lid,
                url=f"https://x.com/i/lists/{lid}",
                domain="x.com",
                extra=extra_opts,
            )

        # 1b. X Search, Hashtags, Trending Topics & Today's News
        if (
            (len(parts) >= 2 and parts[0].lower() == "i" and parts[1].lower() == "news")
            or (len(parts) >= 3 and parts[0].lower() == "explore" and parts[1].lower() == "tabs" and parts[2].lower() == "news")
        ):
            q_news = (qs.get("q") or [""])[0].strip()
            if q_news:
                extra_opts["q"] = q_news
            news_params: list[str] = []
            if q_news:
                news_params.append(f"q={quote(q_news)}")
            if extra_opts.get("window"):
                news_params.append(f"window={extra_opts['window']}")
            if extra_opts.get("lang") and extra_opts["lang"] != "auto":
                news_params.append(f"lang={extra_opts['lang']}")
            if extra_opts.get("no_cookie") == "1":
                news_params.append("no_cookie=1")
            clean_url = "https://x.com/i/news" + (f"?{'&'.join(news_params)}" if news_params else "")
            return SocialTarget(
                platform="x",
                target_type="news",
                target_id=q_news,
                url=clean_url,
                domain="x.com",
                extra=extra_opts,
            )
        if len(parts) >= 3 and parts[0].lower() == "i" and parts[1].lower() == "trending" and parts[2].isdigit():
            story_id = parts[2]
            extra_opts["story_id"] = story_id
            return SocialTarget(
                platform="x",
                target_type="news",
                target_id=story_id,
                url=f"https://x.com/i/trending/{story_id}",
                domain="x.com",
                extra=extra_opts,
            )
        if (
            (len(parts) >= 2 and parts[0].lower() == "i" and parts[1].lower() == "trends")
            or (parts and parts[0].lower() == "explore")
        ):
            r_slug, _r_lbl = normalize_x_trend_region(extra_opts.get("region") or "worldwide")
            region = r_slug or "worldwide"
            extra_opts["region"] = region
            clean_url = "https://x.com/i/trends" if region == "worldwide" else f"https://x.com/i/trends?region={region}"
            return SocialTarget(
                platform="x",
                target_type="trends",
                target_id=region,
                url=clean_url,
                domain="x.com",
                extra=extra_opts,
            )
        if parts and parts[0].lower() == "search":
            q_str = (qs.get("q") or [""])[0].strip()
            if q_str:
                return SocialTarget(
                    platform="x",
                    target_type="search",
                    target_id=q_str,
                    url=raw_url.strip(),
                    domain="x.com",
                    extra=extra_opts,
                )
        if len(parts) >= 2 and parts[0].lower() == "hashtag":
            tag = "#" + parts[1].lstrip("#")
            return SocialTarget(
                platform="x",
                target_type="search",
                target_id=tag,
                url=f"https://x.com/hashtag/{parts[1].lstrip('#')}",
                domain="x.com",
                extra=extra_opts,
            )

        # 1c. X User Profile / Replies / Media / Single Tweet Status
        reserved = {"home", "explore", "search", "i", "notifications", "messages", "settings", "compose", "login", "signup", "hashtag"}
        if parts and parts[0].lower() not in reserved:
            handle = parts[0].lstrip("@")
            # Single status / X Article: https://x.com/{handle}/status/{id}
            if len(parts) >= 3 and parts[1].lower() in {"status", "statuses"} and parts[2].isdigit():
                tid = parts[2]
                extra_opts["handle"] = handle
                return SocialTarget(
                    platform="x",
                    target_type="status",
                    target_id=tid,
                    url=f"https://x.com/{handle}/status/{tid}",
                    domain="x.com",
                    extra=extra_opts,
                )
            # Replies tab
            if len(parts) >= 2 and parts[1].lower() == "with_replies":
                extra_opts["include_replies"] = "1"
                return SocialTarget(
                    platform="x",
                    target_type="replies",
                    target_id=handle,
                    url=f"https://x.com/{handle}/with_replies",
                    domain="x.com",
                    extra=extra_opts,
                )
            # Media-only tab
            if len(parts) >= 2 and parts[1].lower() == "media":
                extra_opts["media_only"] = "1"
                return SocialTarget(
                    platform="x",
                    target_type="media",
                    target_id=handle,
                    url=f"https://x.com/{handle}/media",
                    domain="x.com",
                    extra=extra_opts,
                )
            # Standard profile (preserve filter query params if present)
            clean_url = f"https://x.com/{handle}"
            if extra_opts:
                q_parts = [f"{k}={v}" for k, v in sorted(extra_opts.items())]
                clean_url += "?" + "&".join(q_parts)
            return SocialTarget(
                platform="x",
                target_type="profile",
                target_id=handle,
                url=clean_url,
                domain="x.com",
                extra=extra_opts,
            )

    # 2. Xiaohongshu (小红书)
    if host.endswith("xiaohongshu.com"):
        if len(parts) >= 3 and parts[0] == "user" and parts[1] == "profile":
            return SocialTarget(
                platform="xiaohongshu",
                target_type="profile",
                target_id=parts[2],
                url=raw_url,
                domain="xiaohongshu.com",
            )
        if parts and parts[0] == "search_result":
            kw = (qs.get("keyword") or [""])[0]
            return SocialTarget(
                platform="xiaohongshu",
                target_type="search",
                target_id=kw,
                url=raw_url,
                domain="xiaohongshu.com",
            )

    # 3. Zhihu (知乎)
    if host == "zhuanlan.zhihu.com" and parts:
        return SocialTarget(
            platform="zhihu",
            target_type="column",
            target_id=parts[0],
            url=f"https://zhuanlan.zhihu.com/{parts[0]}",
            domain="zhihu.com",
        )
    if host in {"www.zhihu.com", "zhihu.com"}:
        if len(parts) >= 2 and parts[0] == "people":
            sub = parts[2] if len(parts) >= 3 else "answers"
            ttype = "articles" if sub == "posts" else "answers"
            return SocialTarget(
                platform="zhihu",
                target_type=ttype,
                target_id=parts[1],
                url=f"https://www.zhihu.com/people/{parts[1]}/{sub}",
                domain="zhihu.com",
            )
        if parts and parts[0] == "hot":
            return SocialTarget(
                platform="zhihu",
                target_type="hot",
                target_id="total",
                url="https://www.zhihu.com/hot",
                domain="zhihu.com",
            )
        if len(parts) >= 2 and parts[0] == "column":
            return SocialTarget(
                platform="zhihu",
                target_type="column",
                target_id=parts[1],
                url=f"https://zhuanlan.zhihu.com/{parts[1]}",
                domain="zhihu.com",
            )

    # 4. WeChat Official Accounts (微信公众号)
    if raw_url.startswith("wechat://"):
        fakeid = raw_url[len("wechat://") :].strip("/")
        return SocialTarget(
            platform="wechat_mp",
            target_type="account",
            target_id=fakeid,
            url=raw_url,
            domain="mp.weixin.qq.com",
        )
    if host == "mp.weixin.qq.com":
        if "fakeid" in qs and qs["fakeid"]:
            return SocialTarget(
                platform="wechat_mp",
                target_type="account",
                target_id=qs["fakeid"][0],
                url=raw_url,
                domain="mp.weixin.qq.com",
            )
        if parts and parts[0] == "s":
            return SocialTarget(
                platform="wechat_mp",
                target_type="article",
                target_id=raw_url,
                url=raw_url,
                domain="mp.weixin.qq.com",
            )

    # 5. Bluesky (AT Protocol — Open Zero-Login Social!)
    if host in {"bsky.app", "www.bsky.app"} and len(parts) >= 2 and parts[0] == "profile":
        return SocialTarget(
            platform="bluesky",
            target_type="profile",
            target_id=parts[1],
            url=f"https://bsky.app/profile/{parts[1]}",
            domain="bsky.app",
        )

    # 6. Telegram (public channels, channel search, single posts, and private-link diagnostics)
    raw_stripped = raw_url.strip()
    if raw_stripped.lower().startswith("telegram://") or raw_stripped.lower().startswith("tg://"):
        from urllib.parse import urlencode

        tg_u = urlparse(raw_stripped)
        tg_qs = parse_qs(tg_u.query)
        tg_opts: dict[str, str] = {}
        q_vals = tg_qs.get("q")
        if q_vals and q_vals[0].strip():
            tg_opts["q"] = q_vals[0].strip()
        for opt_key in ("media_only", "exclude_forwarded", "include_service"):
            vals = tg_qs.get(opt_key)
            if vals and vals[0].strip().lower() in {"1", "true", "yes", "on"}:
                tg_opts[opt_key] = "1"

        if raw_stripped.lower().startswith("telegram://"):
            tg_rest = f"{tg_u.netloc}{tg_u.path}".strip("/")
            tg_parts = [p for p in tg_rest.split("/") if p]
            if tg_parts:
                first_low = tg_parts[0].lower()
                if first_low in {"c", "joinchat"} or tg_parts[0].startswith("+"):
                    return SocialTarget(
                        platform="telegram",
                        target_type="private",
                        target_id=tg_parts[1] if len(tg_parts) >= 2 else tg_parts[0],
                        url=raw_stripped,
                        domain="t.me",
                        extra=tg_opts,
                    )
                ch = tg_parts[0].lstrip("@")
                if len(tg_parts) >= 2 and tg_parts[1].isdigit():
                    pid = tg_parts[1]
                    return SocialTarget(
                        platform="telegram",
                        target_type="post",
                        target_id=pid,
                        url=f"https://t.me/{ch}/{pid}",
                        domain="t.me",
                        extra={**tg_opts, "channel": ch},
                    )
                clean_url = f"https://t.me/s/{ch}"
                if tg_opts:
                    clean_url += "?" + urlencode(sorted(tg_opts.items()))
                return SocialTarget(
                    platform="telegram",
                    target_type="search" if tg_opts.get("q") else "channel",
                    target_id=ch,
                    url=clean_url,
                    domain="t.me",
                    extra=tg_opts,
                )
        else:
            dom_arg = (tg_qs.get("domain") or [""])[0].strip().lstrip("@")
            post_arg = (tg_qs.get("post") or [""])[0].strip()
            if (tg_qs.get("invite") or [""])[0].strip() or (tg_qs.get("channel") or [""])[0].strip():
                return SocialTarget(
                    platform="telegram",
                    target_type="private",
                    target_id=(tg_qs.get("invite") or tg_qs.get("channel") or [""])[0].strip(),
                    url=raw_stripped,
                    domain="t.me",
                    extra=tg_opts,
                )
            if dom_arg:
                if post_arg.isdigit():
                    return SocialTarget(
                        platform="telegram",
                        target_type="post",
                        target_id=post_arg,
                        url=f"https://t.me/{dom_arg}/{post_arg}",
                        domain="t.me",
                        extra={**tg_opts, "channel": dom_arg},
                    )
                clean_url = f"https://t.me/s/{dom_arg}"
                if tg_opts:
                    clean_url += "?" + urlencode(sorted(tg_opts.items()))
                return SocialTarget(
                    platform="telegram",
                    target_type="search" if tg_opts.get("q") else "channel",
                    target_id=dom_arg,
                    url=clean_url,
                    domain="t.me",
                    extra=tg_opts,
                )

    if host in {"t.me", "www.t.me", "telegram.me", "www.telegram.me", "telegram.dog", "www.telegram.dog"} and parts:
        tg_opts: dict[str, str] = {}
        q_vals = qs.get("q")
        if q_vals and q_vals[0].strip():
            tg_opts["q"] = q_vals[0].strip()
        for opt_key in ("media_only", "exclude_forwarded", "include_service"):
            vals = qs.get(opt_key)
            if vals and vals[0].strip().lower() in {"1", "true", "yes", "on"}:
                tg_opts[opt_key] = "1"

        first_low = parts[0].lower()
        # Private channels / invite links -> recognized cleanly so worker returns actionable Chinese hint
        if first_low == "c" or first_low == "joinchat" or parts[0].startswith("+"):
            return SocialTarget(
                platform="telegram",
                target_type="private",
                target_id=parts[1] if len(parts) >= 2 else parts[0],
                url=raw_stripped,
                domain="t.me",
                extra=tg_opts,
            )

        tg_reserved = {
            "s",
            "addstickers",
            "addemoji",
            "addtheme",
            "share",
            "proxy",
            "socks",
            "iv",
            "login",
            "boost",
            "confirmphone",
            "setlanguage",
            "bg",
            "nft",
            "giftcode",
            "invoice",
            "addlist",
        }
        tg_ch = ""
        tg_post = ""
        if first_low == "s" and len(parts) >= 2:
            tg_ch = parts[1].lstrip("@")
            if len(parts) >= 3 and parts[2].isdigit():
                tg_post = parts[2]
        elif first_low not in tg_reserved:
            tg_ch = parts[0].lstrip("@")
            if len(parts) >= 2 and parts[1].isdigit():
                tg_post = parts[1]

        if tg_ch:
            if tg_post:
                return SocialTarget(
                    platform="telegram",
                    target_type="post",
                    target_id=tg_post,
                    url=f"https://t.me/{tg_ch}/{tg_post}",
                    domain="t.me",
                    extra={**tg_opts, "channel": tg_ch},
                )
            from urllib.parse import urlencode

            clean_url = f"https://t.me/s/{tg_ch}"
            if tg_opts:
                clean_url += "?" + urlencode(sorted(tg_opts.items()))
            return SocialTarget(
                platform="telegram",
                target_type="search" if tg_opts.get("q") else "channel",
                target_id=tg_ch,
                url=clean_url,
                domain="t.me",
                extra=tg_opts,
            )

    return None
