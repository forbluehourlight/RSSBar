from __future__ import annotations

import logging
from html import escape
from typing import Any, Optional
from urllib.parse import quote

from app.config import Settings
from app.extractors.adaptive import _normalize_date
from app.fetchers.browser import BrowserPool
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.social.base import SocialFetchResult, SocialTarget, extract_initial_state_from_html, parse_cookie_header

logger = logging.getLogger("rssbar.social.xiaohongshu")


async def fetch_xiaohongshu(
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
    Hybrid Xiaohongshu (小红书) Adapter:
    1. L1 curl_cffi + BYOC cookies (`web_session`, `a1`) parsing SSR `window.__INITIAL_STATE__`
       (sanitizing JS `undefined` -> `null` and preserving mandatory `xsec_token` share links!)
    2. L3 Stealth Browser XHR Interception (`/api/sns/web/v1/user_posted` or `/search/notes`)
       so Xiaohongshu's native frontend computes dynamic `x-s`/`x-t` signatures cleanly without reverse engineering!
    3. Clean SESSION_EXPIRED detection triggering HITL Edge Companion refresh alert.
    """
    eff_proxy = proxy_url or settings.default_proxy
    cookie_map = parse_cookie_header(cookies)
    has_byoc = bool(cookie_map.get("web_session") or cookie_map.get("a1"))
    req_headers = {
        "Referer": "https://www.xiaohongshu.com/",
        "Origin": "https://www.xiaohongshu.com",
        **(headers or {}),
    }

    if target.target_type == "search":
        page_url = f"https://www.xiaohongshu.com/search_result?keyword={quote(target.target_id)}&source=web_search_result_notes"
        xhr_pat = r"/api/sns/web/v1/search/notes"
    else:
        page_url = f"https://www.xiaohongshu.com/user/profile/{target.target_id}"
        xhr_pat = r"/api/sns/web/v1/user_posted"

    # Layer 1: Fast L1 TLS SSR `window.__INITIAL_STATE__` (works cleanly on 1C1G lite VPS!)
    if target.target_type != "search":
        page = await fetch_l1_tls(page_url, cookies=cookies, headers=req_headers, proxy_url=eff_proxy)
        if page.status_code < 400 and page.html:
            if _looks_like_xhs_login_wall(page.html, page.final_url):
                if has_byoc or not settings.browser_enabled:
                    return SocialFetchResult(
                        platform="xiaohongshu",
                        level_used="L1",
                        site_url=page_url,
                        auth_expired=has_byoc,
                        error="SESSION_EXPIRED: 小红书要求登录态或触发安全校验，请通过浏览器伴侣扩展同步 web_session/a1 Cookie 或使用模式 B 边缘采集。",
                    )
            else:
                state = extract_initial_state_from_html(page.html)
                if isinstance(state, dict):
                    nick, items = parse_xhs_initial_state(state, target.target_id, max_items)
                    if items:
                        return SocialFetchResult(
                            platform="xiaohongshu",
                            level_used="L1",
                            title=f"{nick} - 小红书" if nick else f"小红书用户 {target.target_id}",
                            site_url=page_url,
                            items=items,
                            notes=[f"Extracted {len(items)} Xiaohongshu notes from SSR __INITIAL_STATE__ (with xsec_token)"],
                        )

    # Layer 2: L3 Stealth Browser XHR Interception (standard/stealth profile)
    if settings.browser_enabled:
        try:
            bpage = await pool.fetch_l3_stealth(
                page_url,
                cookies=cookies,
                headers=req_headers,
                proxy_url=eff_proxy,
                xhr_pattern=xhr_pat,
                wait_selector="section.note-item",
            )
            for xhr in bpage.xhr_payloads:
                data = xhr.get("data")
                if isinstance(data, dict):
                    if data.get("code") in (-100, -101, 300011):
                        return SocialFetchResult(
                            platform="xiaohongshu",
                            level_used=bpage.level_used,
                            site_url=page_url,
                            auth_expired=True,
                            error=f"SESSION_EXPIRED: Xiaohongshu API returned code={data.get('code')}",
                        )
                    items = parse_xhs_api_notes(data, max_items)
                    if items:
                        return SocialFetchResult(
                            platform="xiaohongshu",
                            level_used=bpage.level_used,
                            title=f"小红书 · {target.target_id}",
                            site_url=page_url,
                            items=items,
                            notes=[f"Intercepted {len(items)} notes via L3 XHR ({xhr.get('url', '')})"],
                        )
            # Also try __INITIAL_STATE__ from rendered DOM
            state = extract_initial_state_from_html(bpage.html)
            if isinstance(state, dict):
                nick, items = parse_xhs_initial_state(state, target.target_id, max_items)
                if items:
                    return SocialFetchResult(
                        platform="xiaohongshu",
                        level_used=bpage.level_used,
                        title=f"{nick} - 小红书" if nick else f"小红书 · {target.target_id}",
                        site_url=page_url,
                        items=items,
                        notes=[f"Extracted {len(items)} notes via L3 SSR state"],
                    )
        except Exception as exc:
            logger.warning("Xiaohongshu L3 fetch failed: %s", exc)

    return SocialFetchResult(
        platform="xiaohongshu",
        level_used="L1",
        site_url=page_url,
        auth_expired=has_byoc,
        error=(
            "SESSION_EXPIRED: 小红书已配置凭据但未能提取笔记（可能登录态失效或机房 IP 受限），建议同步最新 Cookie 并搭配 Tailscale 住宅出口或 L5 边缘扩展。"
            if has_byoc
            else "小红书需登录态：请在浏览器登录 xiaohongshu.com 后用 Edge Companion 扩展一键同步 Cookie，或直接使用扩展模式 B 边缘采集推送。"
        ),
    )


def _looks_like_xhs_login_wall(html: str, final_url: str) -> bool:
    low_u = (final_url or "").lower()
    if "/login" in low_u or "website-login/captcha" in low_u or "300031" in low_u:
        return True
    head = html[:4000].lower()
    return "website-login/captcha" in head or "red-captcha" in head


def parse_xhs_initial_state(state: dict[str, Any], user_id: str = "", max_items: int = 25) -> tuple[str, list[WorkerItem]]:
    """Parses Xiaohongshu SSR `window.__INITIAL_STATE__` user profile notes, preserving xsec_token."""
    user_block = state.get("user") or {}
    basic_info = (user_block.get("userPageData") or {}).get("basicInfo") or {}
    nickname = str(basic_info.get("nickname") or "").strip()

    raw_notes = user_block.get("notes") or []
    flat_notes: list[dict[str, Any]] = []
    if isinstance(raw_notes, list):
        for elem in raw_notes:
            if isinstance(elem, list):
                flat_notes.extend([x for x in elem if isinstance(x, dict)])
            elif isinstance(elem, dict):
                flat_notes.append(elem)

    return nickname, _convert_xhs_note_list(flat_notes, fallback_author=nickname, max_items=max_items)


def parse_xhs_api_notes(payload: dict[str, Any], max_items: int = 25) -> list[WorkerItem]:
    data = payload.get("data") or {}
    notes = data.get("notes") or data.get("items") or []
    if not isinstance(notes, list):
        return []
    return _convert_xhs_note_list([x for x in notes if isinstance(x, dict)], max_items=max_items)


def _convert_xhs_note_list(
    raw_notes: list[dict[str, Any]], fallback_author: str = "", max_items: int = 25
) -> list[WorkerItem]:
    items: list[WorkerItem] = []
    for entry in raw_notes:
        card = entry.get("noteCard") if isinstance(entry.get("noteCard"), dict) else entry
        note_id = str(entry.get("id") or card.get("noteId") or card.get("note_id") or "").strip()
        if not note_id:
            continue
        xsec_token = str(entry.get("xsecToken") or entry.get("xsec_token") or card.get("xsecToken") or card.get("xsec_token") or "").strip()
        title = str(card.get("displayTitle") or card.get("display_title") or card.get("title") or "").strip()
        if not title:
            title = f"小红书笔记 {note_id[:8]}"

        user = card.get("user") or {}
        author = str(user.get("nickname") or user.get("nickName") or fallback_author or "").strip()
        cover = card.get("cover") or {}
        img_url = str(cover.get("urlDefault") or cover.get("url_default") or cover.get("url") or "").strip()
        if img_url.startswith("http://"):
            img_url = "https://" + img_url[len("http://") :]

        interact = card.get("interactInfo") or card.get("interact_info") or {}
        liked = str(interact.get("likedCount") or interact.get("liked_count") or "").strip()
        note_type = str(card.get("type") or "normal")

        link = f"https://www.xiaohongshu.com/explore/{note_id}"
        if xsec_token:
            link += f"?xsec_token={quote(xsec_token)}&xsec_source=pc_user"

        meta_line = f"作者：{author}" if author else ""
        if liked:
            meta_line += f" · 点赞：{liked}"
        if note_type == "video":
            meta_line += " · [视频笔记]"

        html_parts = [f"<p>{escape(title)}</p>"]
        if meta_line:
            html_parts.append(f"<p>{escape(meta_line)}</p>")
        if img_url:
            html_parts.append(f'<p><img src="{escape(img_url)}" /></p>')

        pub_raw = str(
            card.get("time")
            or card.get("lastUpdateTime")
            or card.get("last_update_time")
            or card.get("createTime")
            or entry.get("time")
            or ""
        )

        items.append(
            WorkerItem(
                guid=f"xhs:{note_id}",
                canonical_url=link,
                title=title,
                author=author,
                summary=meta_line or title,
                content_html="\n".join(html_parts),
                content_text=f"{title} {meta_line}".strip(),
                image_url=img_url,
                published_at=_normalize_date(pub_raw),
            )
        )
        if len(items) >= max_items:
            break
    return items
