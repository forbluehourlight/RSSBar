from __future__ import annotations

from html import escape
import asyncio
import json
import logging
import re
from typing import Any, Optional
from urllib.parse import quote

from bs4 import BeautifulSoup

from app.config import Settings
from app.extractors.adaptive import _CST_TZ, _normalize_date, _strip_text
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.netutil import sanitize_article_html
from app.social.base import SocialFetchResult, SocialTarget

logger = logging.getLogger("rssbar.social.wechat")

WECHAT_HEADERS = {
    "Referer": "https://mp.weixin.qq.com/",
    "Origin": "https://mp.weixin.qq.com",
    "Accept": "application/json, text/html, */*",
}


async def search_wechat_accounts(
    query: str,
    *,
    token: str,
    cookies: str,
    proxy_url: str = "",
) -> dict[str, Any]:
    """
    Searches WeChat Official Accounts via the user's own authenticated mp.weixin.qq.com session
    (`cgi-bin/searchbiz`) to obtain the official `fakeid` for subscription.
    """
    if not token or not cookies:
        return {
            "ok": False,
            "auth_expired": True,
            "error": "需要微信公众平台凭据：请先在浏览器登录 mp.weixin.qq.com 后用 Edge Companion 扩展一键同步 Cookie + Token。",
            "accounts": [],
        }
    url = (
        "https://mp.weixin.qq.com/cgi-bin/searchbiz"
        f"?action=search_biz&begin=0&count=10&query={quote(query.strip())}"
        f"&token={quote(token.strip())}&lang=zh_CN&f=json&ajax=1"
    )
    page = await fetch_l1_tls(url, cookies=cookies, headers=WECHAT_HEADERS, proxy_url=proxy_url)
    if page.status_code >= 400 or not isinstance(page.json_data, dict):
        return {"ok": False, "error": f"mp.weixin.qq.com HTTP {page.status_code}", "accounts": []}

    ret = int(((page.json_data.get("base_resp") or {}).get("ret")) or 0)
    if ret in (200003, 200040, 200004):
        return {
            "ok": False,
            "auth_expired": True,
            "error": f"SESSION_EXPIRED: 微信公众平台登录态已过期 (ret={ret})，请重新登录后使用浏览器扩展同步。",
            "accounts": [],
        }
    if ret != 0:
        err_msg = (page.json_data.get("base_resp") or {}).get("err_msg") or f"ret={ret}"
        return {"ok": False, "error": f"WeChat MP API error: {err_msg}", "accounts": []}

    accounts = []
    for acc in page.json_data.get("list") or []:
        accounts.append(
            {
                "fakeid": str(acc.get("fakeid") or ""),
                "nickname": str(acc.get("nickname") or ""),
                "alias": str(acc.get("alias") or ""),
                "round_head_img": str(acc.get("round_head_img") or ""),
                "signature": str(acc.get("signature") or ""),
            }
        )
    return {"ok": True, "accounts": accounts}


async def fetch_wechat_mp(
    target: SocialTarget,
    settings: Settings,
    *,
    cookies: str = "",
    headers: Optional[dict[str, str]] = None,
    proxy_url: str = "",
    max_items: int = 15,
) -> SocialFetchResult:
    """
    WeChat Official Accounts (微信公众号) Adapter:
    - `target_type == "account"`: Queries user's authenticated `mp.weixin.qq.com/cgi-bin/appmsgpublish`
      (with automatic fallback to `cgi-bin/appmsg`) using `fakeid` + BYOC `X-WeChat-Token` & `Cookie`.
    - `target_type == "article"`: Extracts full clean HTML + rewrites lazy `data-src` images for any `mp.weixin.qq.com/s/...` URL.
    """
    eff_proxy = proxy_url or settings.default_proxy

    if target.target_type == "article":
        page = await fetch_l1_tls(target.url, cookies=cookies, headers=WECHAT_HEADERS, proxy_url=eff_proxy)
        if page.status_code >= 400 or not page.html:
            return SocialFetchResult(platform="wechat_mp", error=f"HTTP {page.status_code}")
        item = await asyncio.to_thread(parse_wechat_article_html, page.html, target.url)
        return SocialFetchResult(
            platform="wechat_mp",
            level_used="L1",
            title=item.author or item.title,
            site_url=target.url,
            items=[item] if item.title else [],
            notes=["Extracted WeChat article HTML with lazy data-src image rewrite"],
        )

    fakeid = target.target_id.strip()
    token = (headers or {}).get("X-WeChat-Token") or (headers or {}).get("x-wechat-token") or ""
    if not token or not cookies:
        return SocialFetchResult(
            platform="wechat_mp",
            level_used="L1",
            auth_expired=True,
            error="SESSION_EXPIRED: 缺少微信公众平台 Cookie 或 Token（X-WeChat-Token）。请登录 mp.weixin.qq.com 后用 Edge Companion 扩展一键同步，或外挂 WeWe-RSS/we-mp-rss 源。",
        )

    # Try modern `cgi-bin/appmsgpublish` first, then fallback to classic `cgi-bin/appmsg`.
    pub_url = (
        "https://mp.weixin.qq.com/cgi-bin/appmsgpublish"
        f"?sub=list&begin=0&count={min(max_items, 10)}&fakeid={quote(fakeid)}"
        f"&type=101_1&free_publish_type=1&sub_action=list_ex&token={quote(token)}&lang=zh_CN&f=json&ajax=1"
    )
    page = await fetch_l1_tls(pub_url, cookies=cookies, headers=WECHAT_HEADERS, proxy_url=eff_proxy)
    if page.status_code < 400 and isinstance(page.json_data, dict):
        ret = int(((page.json_data.get("base_resp") or {}).get("ret")) or 0)
        if ret in (200003, 200040, 200004):
            return SocialFetchResult(
                platform="wechat_mp",
                level_used="L1",
                auth_expired=True,
                error=f"SESSION_EXPIRED: 微信公众平台登录态失效 (ret={ret})，请重新登录 mp.weixin.qq.com 并用浏览器扩展同步。",
            )
        if ret == 200013:
            # Stop immediately on rate-limit instead of sending a second request that worsens throttling!
            return SocialFetchResult(
                platform="wechat_mp",
                level_used="L1",
                error="HTTP 429: 微信公众平台触发频率限制 (ret=200013)，请拉长该公众号刷新周期（建议 ≥ 60 分钟）。",
            )
        if ret == 0:
            items = parse_wechat_appmsgpublish(page.json_data, max_items)
            if items:
                return SocialFetchResult(
                    platform="wechat_mp",
                    level_used="L1",
                    title=items[0].author or f"微信公众号 ({fakeid[:10]})",
                    site_url="https://mp.weixin.qq.com",
                    items=items,
                    notes=[f"Fetched {len(items)} articles via mp.weixin.qq.com appmsgpublish"],
                )

    # Fallback: classic `cgi-bin/appmsg`
    legacy_url = (
        "https://mp.weixin.qq.com/cgi-bin/appmsg"
        f"?action=list_ex&begin=0&count={min(max_items, 10)}&fakeid={quote(fakeid)}"
        f"&type=9&token={quote(token)}&lang=zh_CN&f=json&ajax=1"
    )
    page2 = await fetch_l1_tls(legacy_url, cookies=cookies, headers=WECHAT_HEADERS, proxy_url=eff_proxy)
    if page2.status_code < 400 and isinstance(page2.json_data, dict):
        ret = int(((page2.json_data.get("base_resp") or {}).get("ret")) or 0)
        if ret in (200003, 200040, 200004):
            return SocialFetchResult(
                platform="wechat_mp",
                level_used="L1",
                auth_expired=True,
                error=f"SESSION_EXPIRED: 微信公众平台登录态失效 (ret={ret})",
            )
        if ret == 200013:
            return SocialFetchResult(
                platform="wechat_mp",
                level_used="L1",
                error="HTTP 429: 微信公众平台触发频率限制 (ret=200013)，请稍后重试。",
            )
        items = parse_wechat_appmsg_list(page2.json_data.get("app_msg_list") or [], max_items)
        if items:
            return SocialFetchResult(
                platform="wechat_mp",
                level_used="L1",
                title=f"微信公众号 ({fakeid[:10]})",
                site_url="https://mp.weixin.qq.com",
                items=items,
                notes=[f"Fetched {len(items)} articles via mp.weixin.qq.com appmsg"],
            )

    return SocialFetchResult(
        platform="wechat_mp",
        level_used="L1",
        error="微信公众号接口未返回文章列表（可能触发频率限制 200013 或 fakeid 无效）",
    )


def parse_wechat_appmsgpublish(data: dict[str, Any], max_items: int = 15) -> list[WorkerItem]:
    """Parses nested JSON strings returned by `mp.weixin.qq.com/cgi-bin/appmsgpublish`."""
    raw_page = data.get("publish_page")
    if isinstance(raw_page, str):
        try:
            raw_page = json.loads(raw_page)
        except Exception:
            return []
    if not isinstance(raw_page, dict):
        return []

    collected: list[dict[str, Any]] = []
    for pub_item in raw_page.get("publish_list") or []:
        info = pub_item.get("publish_info")
        if isinstance(info, str):
            try:
                info = json.loads(info)
            except Exception:
                continue
        if isinstance(info, dict):
            for msg in info.get("appmsgex") or []:
                if isinstance(msg, dict):
                    collected.append(msg)
    return parse_wechat_appmsg_list(collected, max_items)


def parse_wechat_appmsg_list(rows: list[dict[str, Any]], max_items: int = 15) -> list[WorkerItem]:
    items: list[WorkerItem] = []
    for msg in rows:
        if not isinstance(msg, dict):
            continue
        title = str(msg.get("title") or "").strip()
        link = str(msg.get("link") or "").strip()
        if not title or not link:
            continue
        # appmsg historically returns plain-http links: upgrade so full-text fetches never travel in cleartext.
        if link.lower().startswith("http://"):
            link = "https://" + link[7:]
        digest = str(msg.get("digest") or "").strip()
        cover = str(msg.get("cover") or "").strip()
        author = str(msg.get("author_name") or "").strip()
        # create_time is the publication time; update_time moves on every edit.
        ts = str(msg.get("create_time") or msg.get("update_time") or "")
        body = f"<p>{escape(digest)}</p>" if digest else ""
        if cover:
            body = f'<p><img src="{escape(cover, quote=True)}" /></p>\n' + body
        items.append(
            WorkerItem(
                guid=str(msg.get("aid") or link),
                canonical_url=link,
                title=title,
                author=author,
                summary=digest,
                content_html=body,
                content_text=digest or title,
                image_url=cover,
                published_at=_normalize_date(ts, _CST_TZ),
            )
        )
        if len(items) >= max_items:
            break
    return items


def parse_wechat_article_html(html: str, url: str) -> WorkerItem:
    """
    Cleans a `mp.weixin.qq.com/s/...` full article page:
    - Extracts `#js_content` body
    - Rewrites WeChat lazy `<img data-src="...">` -> `<img src="...">` so our Media Proxy handles anti-hotlink!
    - Removes hidden `visibility: hidden` style that WeChat uses before JS reveal
    - Extracts `msg_title`, `nickname`, and `ct` Unix publish timestamp
    """
    soup = BeautifulSoup(html, "lxml")

    title = ""
    h1 = soup.find(id="activity-name")
    if h1:
        title = h1.get_text(" ", strip=True)
    if not title:
        m = re.search(r'var\s+msg_title\s*=\s*[\'"]([^\'"]+)[\'"]', html)
        if m:
            title = m.group(1).strip()

    author = ""
    nick = soup.find(id="js_name")
    if nick:
        author = nick.get_text(" ", strip=True)
    if not author:
        m = re.search(r'var\s+nickname\s*=\s*htmlDecode\([\'"]([^\'"]+)[\'"]\)', html)
        if m:
            author = m.group(1).strip()

    pub_iso = ""
    m_ct = re.search(r'var\s+ct\s*=\s*[\'"]?(\d{10})[\'"]?', html)
    if m_ct:
        pub_iso = _normalize_date(m_ct.group(1), _CST_TZ)

    cover = ""
    m_cdn = re.search(r'var\s+msg_cdn_url\s*=\s*[\'"]([^\'"]+)[\'"]', html)
    if m_cdn:
        cover = m_cdn.group(1).strip()

    content_el = soup.find(id="js_content")
    content_html = ""
    content_text = ""
    if content_el is not None:
        # Remove hidden style attribute WeChat attaches pre-hydration
        if "style" in content_el.attrs:
            del content_el.attrs["style"]
        for bad in content_el.find_all(["script", "style"]):
            bad.decompose()
        for img in content_el.find_all("img"):
            dsrc = img.get("data-src")
            if dsrc:
                img["src"] = dsrc
                del img["data-src"]
        # WeChat bodies carry heavy inline styles, iframes (video/mini-program cards) and tracking attributes.
        content_html = sanitize_article_html(str(content_el), url)
        content_text = _strip_text(content_html)

    return WorkerItem(
        guid=url,
        canonical_url=url,
        title=title or url,
        author=author,
        summary=content_text[:240],
        content_html=content_html,
        content_text=content_text,
        image_url=cover,
        published_at=pub_iso,
    )
