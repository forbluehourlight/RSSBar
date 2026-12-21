from __future__ import annotations

from html import escape
import asyncio
import json
import logging
import re
from typing import Any, Optional

from bs4 import BeautifulSoup

from app.config import Settings
from app.extractors.adaptive import _CST_TZ, _normalize_date, _strip_text
from app.fetchers.browser import BrowserPool
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.netutil import sanitize_article_html
from app.social.base import SocialFetchResult, SocialTarget, parse_cookie_header

logger = logging.getLogger("rssbar.social.zhihu")


async def fetch_zhihu(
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
    Zhihu (知乎) Multi-Mode Adapter:
    - Column (`zhuanlan.zhihu.com/{slug}`): API v4 `/api/v4/columns/{slug}/items`
    - User Answers / Articles (`zhihu.com/people/{token}`): API v4 `/members/{token}/answers|articles` + SSR `#js-initialData`
    - Zhihu Hot List (`zhihu.com/hot`): API v3 `/api/v3/feed/topstory/hot-lists/total` + SSR `#js-initialData`
    """
    eff_proxy = proxy_url or settings.default_proxy
    cookie_map = parse_cookie_header(cookies)
    has_byoc = bool(cookie_map.get("z_c0"))
    req_headers = {
        "Referer": "https://www.zhihu.com/",
        "Accept": "application/json, text/plain, */*",
        "x-requested-with": "fetch",
        **(headers or {}),
    }

    if target.target_type == "column":
        return await _fetch_zhihu_column(target.target_id, cookies, req_headers, eff_proxy, max_items, has_byoc)
    if target.target_type == "hot":
        return await _fetch_zhihu_hot(cookies, req_headers, eff_proxy, max_items, has_byoc)
    return await _fetch_zhihu_user(target.target_id, target.target_type, cookies, req_headers, eff_proxy, max_items, has_byoc)


async def _fetch_zhihu_column(
    slug: str, cookies: str, headers: dict[str, str], proxy_url: str, max_items: int, has_byoc: bool
) -> SocialFetchResult:
    api_url = f"https://www.zhihu.com/api/v4/columns/{slug}/items?limit={min(max_items, 20)}"
    page = await fetch_l1_tls(api_url, cookies=cookies, headers=headers, proxy_url=proxy_url)
    if _is_zhihu_auth_error(page.status_code, page.json_data):
        return _zhihu_auth_expired_result(f"https://zhuanlan.zhihu.com/{slug}", has_byoc)
    if page.status_code < 400 and isinstance(page.json_data, dict):
        items = await asyncio.to_thread(parse_zhihu_v4_items, page.json_data.get("data") or [], max_items)
        if items:
            return SocialFetchResult(
                platform="zhihu",
                level_used="L1",
                title=f"知乎专栏 · {slug}",
                site_url=f"https://zhuanlan.zhihu.com/{slug}",
                items=items,
                notes=[f"Fetched {len(items)} articles from Zhihu Column API v4"],
            )
    return SocialFetchResult(
        platform="zhihu",
        level_used="L1",
        site_url=f"https://zhuanlan.zhihu.com/{slug}",
        error=f"Zhihu column fetch returned HTTP {page.status_code} (0 items)",
    )


async def _fetch_zhihu_user(
    url_token: str, target_type: str, cookies: str, headers: dict[str, str], proxy_url: str, max_items: int, has_byoc: bool
) -> SocialFetchResult:
    kind = "articles" if target_type == "articles" else "answers"
    include = (
        "data[*].comment_count,excerpt,content,voteup_count,created,updated,image_url"
        if kind == "articles"
        else "data[*].excerpt,content,voteup_count,created_time,updated_time,question"
    )
    api_url = f"https://www.zhihu.com/api/v4/members/{url_token}/{kind}?include={include}&limit={min(max_items, 20)}&sort_by=created"
    page = await fetch_l1_tls(api_url, cookies=cookies, headers=headers, proxy_url=proxy_url)
    if _is_zhihu_auth_error(page.status_code, page.json_data):
        return _zhihu_auth_expired_result(f"https://www.zhihu.com/people/{url_token}", has_byoc)
    if page.status_code < 400 and isinstance(page.json_data, dict):
        items = await asyncio.to_thread(parse_zhihu_v4_items, page.json_data.get("data") or [], max_items)
        if items:
            author = items[0].author or url_token
            label = "文章" if kind == "articles" else "回答"
            return SocialFetchResult(
                platform="zhihu",
                level_used="L1",
                title=f"{author} 的知乎{label}",
                site_url=f"https://www.zhihu.com/people/{url_token}",
                items=items,
                notes=[f"Fetched {len(items)} items from Zhihu API v4 ({kind})"],
            )

    # SSR `#js-initialData` fallback
    ssr_url = f"https://www.zhihu.com/people/{url_token}/{'posts' if kind == 'articles' else 'answers'}"
    ssr_page = await fetch_l1_tls(ssr_url, cookies=cookies, headers={"Referer": "https://www.zhihu.com/"}, proxy_url=proxy_url)
    if ssr_page.status_code < 400 and ssr_page.html:
        items = await asyncio.to_thread(parse_zhihu_ssr_initial_data, ssr_page.html, max_items)
        if items:
            return SocialFetchResult(
                platform="zhihu",
                level_used="L1",
                title=f"知乎用户 · {url_token}",
                site_url=ssr_url,
                items=items,
                notes=[f"Extracted {len(items)} items from Zhihu SSR #js-initialData"],
            )

    return _zhihu_fetch_failed_result(
        f"https://www.zhihu.com/people/{url_token}",
        has_byoc,
        f"API HTTP {page.status_code}, SSR HTTP {ssr_page.status_code}",
    )


async def _fetch_zhihu_hot(
    cookies: str, headers: dict[str, str], proxy_url: str, max_items: int, has_byoc: bool
) -> SocialFetchResult:
    api_url = f"https://www.zhihu.com/api/v3/feed/topstory/hot-lists/total?limit={min(max_items, 30)}"
    page = await fetch_l1_tls(api_url, cookies=cookies, headers=headers, proxy_url=proxy_url)
    if page.status_code < 400 and isinstance(page.json_data, dict):
        items = parse_zhihu_hot_list(page.json_data.get("data") or [], max_items)
        if items:
            return SocialFetchResult(
                platform="zhihu",
                level_used="L1",
                title="知乎热榜",
                site_url="https://www.zhihu.com/hot",
                items=items,
                notes=[f"Fetched {len(items)} items from Zhihu Hot List API"],
            )
    # SSR `#js-initialData` fallback when API v3 returns 401/403
    ssr_page = await fetch_l1_tls("https://www.zhihu.com/hot", cookies=cookies, headers={"Referer": "https://www.zhihu.com/"}, proxy_url=proxy_url)
    if ssr_page.status_code < 400 and ssr_page.html:
        ssr_items = await asyncio.to_thread(parse_zhihu_ssr_hot_list, ssr_page.html, max_items)
        if ssr_items:
            return SocialFetchResult(
                platform="zhihu",
                level_used="L1",
                title="知乎热榜",
                site_url="https://www.zhihu.com/hot",
                items=ssr_items,
                notes=[f"Extracted {len(ssr_items)} items from Zhihu Hot SSR #js-initialData"],
            )
    return _zhihu_fetch_failed_result(
        "https://www.zhihu.com/hot",
        has_byoc,
        f"API HTTP {page.status_code}, SSR HTTP {ssr_page.status_code}",
    )


def _is_zhihu_auth_error(status_code: int, json_data: Any) -> bool:
    """Only unambiguous session rejections count: 40362/40352 and bare 403s are risk-control / captcha
    throttling, which must not pause the subscription as `auth_expired` (the control plane stops polling)."""
    if status_code == 401:
        return True
    if isinstance(json_data, dict) and isinstance(json_data.get("error"), dict):
        code = json_data["error"].get("code")
        if code in (10002, 401):
            return True
    return False


def _zhihu_fetch_failed_result(site_url: str, has_byoc: bool, detail: str) -> SocialFetchResult:
    """Zero items without an explicit auth rejection: report a normal, retryable error (never auth_expired)."""
    hint = (
        "可能触发了知乎风控/验证码、页面结构变化或目标不存在，稍后将自动重试"
        if has_byoc
        else "知乎部分接口受登录墙限制：可在浏览器登录 zhihu.com 后用 Edge Companion 扩展同步 z_c0 Cookie 到凭据保险箱"
    )
    return SocialFetchResult(
        platform="zhihu",
        level_used="L1",
        site_url=site_url,
        error=f"知乎未获取到内容（{detail}）：{hint}。",
    )


def _zhihu_auth_expired_result(site_url: str, has_byoc: bool) -> SocialFetchResult:
    return SocialFetchResult(
        platform="zhihu",
        level_used="L1",
        site_url=site_url,
        auth_expired=has_byoc,
        error=(
            "SESSION_EXPIRED: 知乎接口返回登录校验（z_c0 Cookie 可能已过期），请通过浏览器伴侣扩展一键重新同步 Cookie。"
            if has_byoc
            else "知乎个人主页/接口受登录墙限制：请在浏览器登录 zhihu.com 后点击 Edge Companion 扩展一键同步 z_c0 Cookie 到凭据保险箱。"
        ),
    )


def _rewrite_zhihu_lazy_images(html_str: str) -> str:
    if not html_str or ("data-actualsrc" not in html_str and "data-original" not in html_str):
        return html_str
    soup = BeautifulSoup(html_str, "lxml")
    for img in soup.find_all("img"):
        real_src = str(img.get("data-original") or img.get("data-actualsrc") or "").strip()
        if real_src.startswith(("http://", "https://")):
            img["src"] = real_src
        for attr in ("data-actualsrc", "data-original"):
            if attr in img.attrs:
                del img.attrs[attr]
    return soup.body.decode_contents() if soup.body else str(soup)


def parse_zhihu_v4_items(rows: list[Any], max_items: int = 25) -> list[WorkerItem]:
    items: list[WorkerItem] = []
    for raw in rows:
        if not isinstance(raw, dict):
            continue
        item_type = str(raw.get("type") or "")
        item_id = str(raw.get("id") or "")
        author = str((raw.get("author") or {}).get("name") or "").strip()
        excerpt = str(raw.get("excerpt") or "").strip()
        # Upstream answer/article HTML is untrusted: strip handlers, scripts, iframes and inline styles before storing.
        content_html = sanitize_article_html(
            _rewrite_zhihu_lazy_images(str(raw.get("content") or f"<p>{escape(excerpt)}</p>")), "https://www.zhihu.com/"
        )
        image_url = str(raw.get("image_url") or raw.get("thumbnail") or "").strip()

        if item_type == "answer" or "question" in raw:
            q = raw.get("question") or {}
            qid = str(q.get("id") or "")
            title = str(q.get("title") or raw.get("title") or "").strip()
            link = f"https://www.zhihu.com/question/{qid}/answer/{item_id}" if qid and item_id else str(raw.get("url") or "")
            ts = str(raw.get("created_time") or raw.get("updated_time") or "")
        else:
            title = str(raw.get("title") or "").strip()
            link = str(raw.get("url") or "")
            if link.startswith("https://api.zhihu.com/articles/"):
                link = f"https://zhuanlan.zhihu.com/p/{item_id}"
            elif not link and item_id:
                link = f"https://zhuanlan.zhihu.com/p/{item_id}"
            ts = str(raw.get("created") or raw.get("updated") or "")

        if not title:
            continue
        items.append(
            WorkerItem(
                guid=f"zhihu:{item_type}:{item_id}" if item_id else link,
                canonical_url=link,
                title=title,
                author=author,
                summary=excerpt,
                content_html=content_html,
                content_text=_strip_text(content_html),
                image_url=image_url,
                published_at=_normalize_date(ts, _CST_TZ),
            )
        )
        if len(items) >= max_items:
            break
    return items


def parse_zhihu_hot_list(rows: list[Any], max_items: int = 30) -> list[WorkerItem]:
    items: list[WorkerItem] = []
    for raw in rows:
        if not isinstance(raw, dict):
            continue
        tgt = raw.get("target") or {}
        qid = str(tgt.get("id") or "")
        title = str(tgt.get("title") or "").strip()
        if not title:
            continue
        excerpt = str(tgt.get("excerpt") or "").strip()
        heat = str(raw.get("detail_text") or "").strip()
        link = f"https://www.zhihu.com/question/{qid}" if qid else ""
        img = ""
        children = raw.get("children") or []
        if children and isinstance(children[0], dict):
            img = str(children[0].get("thumbnail") or "")
        summary = f"[{heat}] {excerpt}".strip() if heat else excerpt
        items.append(
            WorkerItem(
                guid=f"zhihu:hot:{qid}" if qid else title,
                canonical_url=link,
                title=title,
                summary=summary,
                content_html=f"<p>{escape(summary)}</p>" + (f'<p><img src="{escape(img, quote=True)}" /></p>' if img else ""),
                content_text=summary,
                image_url=img,
                published_at=_normalize_date(str(tgt.get("created") or ""), _CST_TZ),
            )
        )
        if len(items) >= max_items:
            break
    return items


def parse_zhihu_ssr_initial_data(html: str, max_items: int = 25) -> list[WorkerItem]:
    soup = BeautifulSoup(html, "lxml")
    script = soup.find("script", attrs={"id": "js-initialData"})
    if not script or not script.string:
        return []
    try:
        data = json.loads(script.string)
    except Exception:
        return []
    entities = ((data.get("initialState") or {}).get("entities")) or {}
    rows: list[Any] = []
    for bucket in ("articles", "answers"):
        b = entities.get(bucket) or {}
        if isinstance(b, dict):
            rows.extend(b.values())
    return parse_zhihu_v4_items(rows, max_items)


def parse_zhihu_ssr_hot_list(html: str, max_items: int = 30) -> list[WorkerItem]:
    soup = BeautifulSoup(html, "lxml")
    script = soup.find("script", attrs={"id": "js-initialData"})
    if not script or not script.string:
        return []
    try:
        data = json.loads(script.string)
    except Exception:
        return []
    hot_list = ((data.get("initialState") or {}).get("topstory") or {}).get("hotList") or []
    if not isinstance(hot_list, list):
        return []
    return parse_zhihu_hot_list(hot_list, max_items)
