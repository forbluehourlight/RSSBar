from __future__ import annotations

from typing import Optional

from app.config import Settings
from app.fetchers.browser import BrowserPool
from app.social.base import SocialFetchResult, SocialTarget, parse_social_url
from app.social.fediverse import fetch_bluesky
from app.social.telegram import clear_telegram_caches, fetch_telegram, get_telegram_channel_diagnostics
from app.social.wechat import fetch_wechat_mp, parse_wechat_article_html, search_wechat_accounts
from app.social.x_twitter import clear_x_caches, fetch_x, get_x_channel_diagnostics
from app.social.xiaohongshu import fetch_xiaohongshu
from app.social.zhihu import fetch_zhihu


async def dispatch_social_fetch(
    target: SocialTarget,
    settings: Settings,
    pool: BrowserPool,
    *,
    cookies: str = "",
    headers: Optional[dict[str, str]] = None,
    proxy_url: str = "",
    max_items: int = 25,
) -> SocialFetchResult:
    if target.platform == "x":
        return await fetch_x(target, settings, pool, cookies=cookies, headers=headers, proxy_url=proxy_url, max_items=max_items)
    if target.platform == "xiaohongshu":
        return await fetch_xiaohongshu(target, settings, pool, cookies=cookies, headers=headers, proxy_url=proxy_url, max_items=max_items)
    if target.platform == "zhihu":
        return await fetch_zhihu(target, settings, pool, cookies=cookies, headers=headers, proxy_url=proxy_url, max_items=max_items)
    if target.platform == "wechat_mp":
        return await fetch_wechat_mp(target, settings, cookies=cookies, headers=headers, proxy_url=proxy_url, max_items=max_items)
    if target.platform == "bluesky":
        return await fetch_bluesky(target, settings, proxy_url=proxy_url, max_items=max_items)
    if target.platform == "telegram":
        return await fetch_telegram(target, settings, cookies=cookies, headers=headers, proxy_url=proxy_url, max_items=max_items)
    return SocialFetchResult(platform=target.platform, error=f"unsupported social platform: {target.platform}")


__all__ = [
    "SocialFetchResult",
    "SocialTarget",
    "clear_telegram_caches",
    "clear_x_caches",
    "dispatch_social_fetch",
    "get_telegram_channel_diagnostics",
    "get_x_channel_diagnostics",
    "parse_social_url",
    "parse_wechat_article_html",
    "search_wechat_accounts",
]
