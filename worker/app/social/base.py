from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any, Optional
from urllib.parse import parse_qs, urlparse

from app.models.schemas import WorkerItem


class SessionExpiredError(RuntimeError):
    """Raised when a walled-garden platform rejects or expires BYOC cookies/tokens (triggers HITL alert)."""

    def __init__(self, platform: str, domain: str, message: str):
        super().__init__(message)
        self.platform = platform
        self.domain = domain


@dataclass
class SocialTarget:
    platform: str  # x | xiaohongshu | zhihu | wechat_mp | bluesky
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

    # 1. X / Twitter
    if host in {"x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"}:
        if parts and parts[0].lower() not in {"home", "explore", "search", "i", "notifications", "messages"}:
            handle = parts[0].lstrip("@")
            return SocialTarget(
                platform="x",
                target_type="profile",
                target_id=handle,
                url=f"https://x.com/{handle}",
                domain="x.com",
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

    return None
