from __future__ import annotations

import asyncio
import hashlib
import html as html_lib
import logging
import os
import re
import time
from typing import Any, Optional
from urllib.parse import quote, urljoin, urlparse

from bs4 import BeautifulSoup, NavigableString, Tag

from app.config import Settings
from app.extractors.adaptive import _extract_native_feed_xml, _normalize_date
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.social.base import SocialFetchResult, SocialTarget

logger = logging.getLogger("rssbar.social.telegram")

_USERNAME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_]{3,31}$")
_CSS_BG_URL_RE = re.compile(r"background-image\s*:\s*url\(\s*['\"]?([^'\")]+)['\"]?\s*\)", re.I)
_BEFORE_CURSOR_RE = re.compile(r"[?&]before=(\d+)")

# Bounded per-egress circuit breaker with exponential backoff (tiny memory footprint for 1C1G VPS).
_TG_COOLDOWN: dict[str, float] = {}
_TG_STRIKES: dict[str, tuple[int, float]] = {}
_TG_MAX_COOLDOWN_KEYS = 128
_TG_STRIKE_WINDOW_SEC = 1800.0
_TG_MAX_COOLDOWN_SEC = 1800.0

# Allowed inline tags when sanitizing Telegram message body HTML.
_ALLOWED_INLINE_TAGS = {
    "b": "strong",
    "strong": "strong",
    "i": "em",
    "em": "em",
    "u": "u",
    "s": "s",
    "del": "s",
    "strike": "s",
    "code": "code",
    "pre": "pre",
    "blockquote": "blockquote",
    "br": "br",
    "a": "a",
    "tg-spoiler": "span",
}

_MAX_PAGINATION_PAGES = 3


def clear_telegram_caches() -> None:
    """Clears Telegram circuit breakers (useful for tests or manual resets)."""
    _TG_COOLDOWN.clear()
    _TG_STRIKES.clear()


def _fp(value: str) -> str:
    v = (value or "").strip()
    if not v:
        return ""
    return hashlib.sha256(v.encode("utf-8", "ignore")).hexdigest()[:10]


def _ck(channel: str, *, egress: str = "") -> str:
    if egress and egress.strip():
        return f"{channel}|e:{_fp(egress)}"
    return channel


def _is_in_cooldown(key: str) -> bool:
    until = _TG_COOLDOWN.get(key, 0.0)
    if until <= 0:
        return False
    if time.monotonic() >= until:
        _TG_COOLDOWN.pop(key, None)
        return False
    return True


def _trip_cooldown(key: str, base_seconds: float) -> float:
    now = time.monotonic()
    for k in [k2 for k2, exp in _TG_COOLDOWN.items() if exp <= now]:
        _TG_COOLDOWN.pop(k, None)
    for k in [k2 for k2, (_, ts) in _TG_STRIKES.items() if now - ts > _TG_STRIKE_WINDOW_SEC]:
        _TG_STRIKES.pop(k, None)
    while len(_TG_COOLDOWN) >= _TG_MAX_COOLDOWN_KEYS:
        oldest = min(_TG_COOLDOWN, key=_TG_COOLDOWN.get)  # type: ignore[arg-type]
        _TG_COOLDOWN.pop(oldest, None)
    while len(_TG_STRIKES) >= _TG_MAX_COOLDOWN_KEYS:
        _TG_STRIKES.pop(next(iter(_TG_STRIKES)), None)

    strikes = 1
    prev = _TG_STRIKES.get(key)
    if prev and now - prev[1] <= _TG_STRIKE_WINDOW_SEC:
        strikes = min(prev[0] + 1, 6)
    _TG_STRIKES[key] = (strikes, now)
    duration = min(_TG_MAX_COOLDOWN_SEC, max(10.0, base_seconds) * (2 ** (strikes - 1)))
    _TG_COOLDOWN[key] = now + duration
    return duration


def _note_success(key: str) -> None:
    _TG_STRIKES.pop(key, None)
    _TG_COOLDOWN.pop(key, None)


def _parse_bridge_urls(raw: str) -> list[str]:
    out: list[str] = []
    for part in re.split(r"[,;\s]+", raw or ""):
        p = part.strip().rstrip("/")
        if (p.startswith("http://") or p.startswith("https://")) and p not in out:
            out.append(p)
    return out


def get_telegram_channel_diagnostics(settings: Optional[Settings] = None) -> dict[str, Any]:
    """Returns safe non-secret Telegram readiness diagnostics for the Control Panel (redacting private bridge URLs)."""
    now = time.monotonic()
    active_cooldowns: dict[str, int] = {}
    bridge_idx = 0
    scope_idx: dict[str, int] = {}
    for k, v in sorted(_TG_COOLDOWN.items()):
        if v <= now:
            _TG_COOLDOWN.pop(k, None)
            continue
        base = k.split("|", 1)[0]
        if base.startswith("tg_bridge:"):
            bridge_idx += 1
            label = f"bridge#{bridge_idx}"
        elif "|" in k:
            scope_idx[base] = scope_idx.get(base, 0) + 1
            label = f"{base}@scope#{scope_idx[base]}"
        else:
            label = base
        active_cooldowns[label] = int(v - now)

    egress = (settings.default_proxy if settings else "") or ""
    web_ready = not _is_in_cooldown(_ck("tg_web", egress=egress))
    embed_ready = not _is_in_cooldown(_ck("tg_embed", egress=egress))
    bridges = _parse_bridge_urls(os.getenv("TELEGRAM_BRIDGE_URL", ""))
    return {
        "zero_login_ready": web_ready,
        "web_preview_ready": web_ready,
        "embed_ready": embed_ready,
        "bridge_count": len(bridges),
        "cooldowns": active_cooldowns,
    }


def _safe_http_url(raw: str, base: str = "https://t.me/") -> str:
    val = (raw or "").strip()
    if not val:
        return ""
    if val.startswith("//"):
        val = "https:" + val
    elif val.startswith("/"):
        val = urljoin(base, val)
    parsed = urlparse(val)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
        return ""
    return val


def _extract_bg_url(style: str) -> str:
    if not style:
        return ""
    m = _CSS_BG_URL_RE.search(style)
    if not m:
        return ""
    raw = html_lib.unescape(m.group(1).strip())
    return _safe_http_url(raw)


def _extract_post_id(data_post: str) -> int:
    if not data_post or "/" not in data_post:
        return 0
    tail = data_post.rsplit("/", 1)[-1].strip()
    return int(tail) if tail.isdigit() else 0


def _clean_tg_text_nodes(node: Tag | NavigableString) -> tuple[str, str]:
    """
    Rebuilds sanitized HTML and readable plain text from a Telegram `.tgme_widget_message_text` element.
    Preserves formatting, links, hashtags, spoilers, blockquotes, code blocks and custom emoji fallbacks
    while stripping scripts, event handlers, CSS sprites and unsafe URL schemes.
    """
    if isinstance(node, NavigableString):
        txt = str(node)
        return html_lib.escape(txt), txt

    if not isinstance(node, Tag):
        return "", ""

    tag = (node.name or "").lower()
    if tag in {"script", "style", "iframe", "object", "embed", "svg"}:
        return "", ""

    # Telegram renders standard emoji as <i class="emoji" style="background-image:..."><b>😀</b></i>.
    classes = set(node.get("class") or [])
    if tag == "tg-emoji":
        inner_html, inner_txt = _clean_children(node)
        return inner_html, inner_txt
    if tag == "i" and "emoji" in classes:
        inner_txt = node.get_text("", strip=False)
        return html_lib.escape(inner_txt), inner_txt

    if tag == "br":
        return "<br/>", "\n"

    inner_html, inner_txt = _clean_children(node)
    mapped = _ALLOWED_INLINE_TAGS.get(tag)
    if mapped == "a":
        href = _safe_http_url(str(node.get("href") or ""))
        if not href:
            return inner_html, inner_txt
        # Convert /s/channel/123 internal links to canonical t.me/channel/123 URLs.
        parsed = urlparse(href)
        if parsed.hostname and parsed.hostname.lower() in {"t.me", "telegram.me", "telegram.dog"} and parsed.path.startswith("/s/"):
            href = f"https://t.me/{parsed.path[3:]}" + (f"?{parsed.query}" if parsed.query else "")
        return (
            f'<a href="{html_lib.escape(href, quote=True)}" target="_blank" rel="noopener noreferrer">{inner_html}</a>',
            inner_txt,
        )
    if mapped == "span" and tag == "tg-spoiler":
        return f'<span class="rssbar-spoiler" style="opacity:0.85;">{inner_html}</span>', inner_txt
    if mapped in {"strong", "em", "u", "s", "code", "pre", "blockquote"}:
        return f"<{mapped}>{inner_html}</{mapped}>", (f"\n{inner_txt}\n" if mapped in {"pre", "blockquote"} else inner_txt)
    if tag in {"p", "div"}:
        return (f"{inner_html}<br/>" if inner_html else ""), (f"{inner_txt}\n" if inner_txt else "")
    return inner_html, inner_txt


def _clean_children(parent: Tag) -> tuple[str, str]:
    html_parts: list[str] = []
    txt_parts: list[str] = []
    for child in parent.children:
        ch_html, ch_txt = _clean_tg_text_nodes(child)
        html_parts.append(ch_html)
        txt_parts.append(ch_txt)
    return "".join(html_parts), "".join(txt_parts)


def _extract_channel_meta(soup: BeautifulSoup, username: str) -> dict[str, str]:
    title = ""
    description = ""
    avatar_url = ""
    subscribers = ""

    t_el = soup.select_one(".tgme_channel_info_header_title span") or soup.select_one(".tgme_channel_info_header_title")
    if t_el:
        title = t_el.get_text(" ", strip=True)
    if not title:
        og_title = soup.select_one('meta[property="og:title"]')
        if og_title and og_title.get("content"):
            title = str(og_title["content"]).strip()
            # Strip trailing "– Telegram" suffix added by t.me pages.
            title = re.sub(r"\s*[–—-]\s*Telegram\s*$", "", title).strip()

    d_el = soup.select_one(".tgme_channel_info_description")
    if d_el:
        description = d_el.get_text(" ", strip=True)
    if not description:
        og_desc = soup.select_one('meta[property="og:description"]')
        if og_desc and og_desc.get("content"):
            description = str(og_desc["content"]).strip()

    av_el = soup.select_one(".tgme_page_photo_image img") or soup.select_one(".tgme_channel_info_header_labels img")
    if av_el and av_el.get("src"):
        avatar_url = _safe_http_url(str(av_el["src"]))

    for ctr in soup.select(".tgme_channel_info_counter"):
        val_el = ctr.select_one(".counter_value")
        lbl_el = ctr.select_one(".counter_type")
        lbl = (lbl_el.get_text(" ", strip=True).lower() if lbl_el else "")
        if "subscriber" in lbl or "member" in lbl:
            subscribers = val_el.get_text(" ", strip=True) if val_el else ctr.get_text(" ", strip=True)
            break

    return {
        "username": username,
        "title": title or f"@{username}",
        "description": description,
        "avatar_url": avatar_url,
        "subscribers": subscribers,
    }


def _extract_prev_cursor(soup: BeautifulSoup) -> Optional[int]:
    """Extracts the `before=<post_id>` pagination cursor for older messages."""
    more_el = soup.select_one(".tme_messages_more[data-before]")
    if more_el:
        raw = str(more_el.get("data-before") or "").strip()
        if raw.isdigit():
            return int(raw)
    prev_link = soup.select_one('link[rel="prev"]')
    if prev_link and prev_link.get("href"):
        m = _BEFORE_CURSOR_RE.search(str(prev_link["href"]))
        if m:
            return int(m.group(1))
    return None


def _derive_post_title(
    plain_text: str,
    *,
    link_title: str = "",
    poll_question: str = "",
    doc_title: str = "",
    photo_count: int = 0,
    video_count: int = 0,
    has_voice: bool = False,
    has_sticker: bool = False,
) -> str:
    cleaned_lines = [re.sub(r"\s+", " ", line).strip() for line in (plain_text or "").splitlines()]
    first_line = next((line for line in cleaned_lines if line), "")
    if first_line:
        return first_line if len(first_line) <= 92 else first_line[:89] + "…"
    if poll_question:
        q = re.sub(r"\s+", " ", poll_question).strip()
        return f"[投票] {q[:82]}…" if len(q) > 82 else f"[投票] {q}"
    if doc_title:
        return f"[文件] {doc_title[:84]}"
    if link_title:
        lt = re.sub(r"\s+", " ", link_title).strip()
        return lt if len(lt) <= 92 else lt[:89] + "…"
    if video_count and photo_count:
        return f"[{photo_count} 图 {video_count} 视频]"
    if video_count:
        return f"[{video_count} 个视频]" if video_count > 1 else "[视频动态]"
    if photo_count:
        return f"[{photo_count} 张图片]" if photo_count > 1 else "[图片动态]"
    if has_voice:
        return "[语音消息]"
    if has_sticker:
        return "[贴纸]"
    return "Telegram 动态"


def _parse_single_message_node(
    msg_el: Tag,
    *,
    channel_username: str,
    channel_title: str,
    exclude_forwarded: bool = False,
    include_service: bool = False,
    media_only: bool = False,
) -> Optional[tuple[int, WorkerItem]]:
    classes = set(msg_el.get("class") or [])
    is_service = "service_message" in classes
    if is_service and not include_service:
        return None

    data_post = str(msg_el.get("data-post") or "").strip()
    post_id = _extract_post_id(data_post)
    raw_ch = data_post.split("/", 1)[0].strip() if "/" in data_post else channel_username
    post_channel = re.sub(r"[^A-Za-z0-9_]", "", raw_ch) or channel_username
    canonical_url = f"https://t.me/{post_channel}/{post_id}" if post_id else f"https://t.me/{post_channel}"

    # Skip empty/unsupported placeholders without post ID.
    if not data_post and not msg_el.select_one(".tgme_widget_message_text"):
        return None

    # Forwarded banner
    fwd_el = msg_el.select_one(".tgme_widget_message_forwarded_from")
    is_forwarded = fwd_el is not None
    if exclude_forwarded and is_forwarded:
        return None

    fwd_name = ""
    fwd_href = ""
    if fwd_el:
        fwd_name_el = fwd_el.select_one(".tgme_widget_message_forwarded_from_name") or fwd_el
        fwd_name = fwd_name_el.get_text(" ", strip=True)
        # Strip leading "Forwarded from" if fallback matched wrapper
        fwd_name = re.sub(r"^Forwarded\s+from\s+", "", fwd_name, flags=re.I).strip()
        if fwd_name_el.name == "a" and fwd_name_el.get("href"):
            fwd_href = _safe_http_url(str(fwd_name_el["href"]))
        elif fwd_el.select_one("a[href]"):
            fwd_href = _safe_http_url(str(fwd_el.select_one("a[href]")["href"]))  # type: ignore[index]

    # Signed author inside channel (falls back to channel title)
    from_author_el = msg_el.select_one(".tgme_widget_message_from_author")
    signed_author = from_author_el.get_text(" ", strip=True) if from_author_el else ""
    author_label = f"{signed_author} · {channel_title}" if signed_author and signed_author != channel_title else channel_title

    # Reply-to quote
    reply_html = ""
    reply_text = ""
    reply_el = msg_el.select_one(".tgme_widget_message_reply")
    if reply_el:
        r_author_el = reply_el.select_one(".tgme_widget_message_author_name")
        r_author = r_author_el.get_text(" ", strip=True) if r_author_el else ""
        r_body_el = reply_el.select_one(".tgme_widget_message_text") or reply_el.select_one(".tgme_widget_message_metatext")
        r_body = r_body_el.get_text(" ", strip=True) if r_body_el else ""
        r_href = _safe_http_url(str(reply_el.get("href") or ""))
        if r_author or r_body:
            head = html_lib.escape(r_author or "回复消息")
            if r_href:
                head = f'<a href="{html_lib.escape(r_href, quote=True)}" target="_blank" rel="noopener noreferrer">{head}</a>'
            body_esc = html_lib.escape(r_body[:220] + ("…" if len(r_body) > 220 else ""))
            reply_html = (
                f'<blockquote style="border-left:3px solid #229ED9;padding-left:10px;margin:8px 0;opacity:0.88;">'
                f"<strong>↩ {head}</strong>"
                + (f"<br/>{body_esc}" if body_esc else "")
                + "</blockquote>"
            )
            reply_text = f"[回复 {r_author}]: {r_body[:160]}"

    # Message body text (exclude nested reply/link-preview text nodes!)
    body_html = ""
    body_plain = ""
    for txt_el in msg_el.select(".tgme_widget_message_text"):
        # Skip text nested inside reply box or link preview
        if txt_el.find_parent(class_="tgme_widget_message_reply") is not None:
            continue
        if txt_el.find_parent(class_="tgme_widget_message_link_preview") is not None:
            continue
        part_html, part_plain = _clean_children(txt_el)
        if part_plain.strip():
            body_html = (body_html + "<br/><br/>" + part_html) if body_html else part_html
            body_plain = (body_plain + "\n\n" + part_plain.strip()) if body_plain else part_plain.strip()

    # Photos (supports single images and grouped multi-photo albums)
    photos: list[str] = []
    for ph_el in msg_el.select(".tgme_widget_message_photo_wrap"):
        if ph_el.find_parent(class_="tgme_widget_message_reply") is not None:
            continue
        img_u = _extract_bg_url(str(ph_el.get("style") or ""))
        if img_u and img_u not in photos:
            photos.append(img_u)

    # Videos & round videos
    videos: list[dict[str, str]] = []
    for v_wrap in msg_el.select(".tgme_widget_message_video_player, .tgme_widget_message_roundvideo_player"):
        if v_wrap.find_parent(class_="tgme_widget_message_reply") is not None:
            continue
        v_el = v_wrap.select_one("video[src]") or v_wrap.select_one("video source[src]")
        v_src = _safe_http_url(str(v_el["src"])) if v_el and v_el.get("src") else ""
        thumb_el = v_wrap.select_one(".tgme_widget_message_video_thumb") or v_wrap.select_one(".tgme_widget_message_roundvideo_thumb")
        thumb_u = _extract_bg_url(str(thumb_el.get("style") or "")) if thumb_el else ""
        dur_el = v_wrap.select_one(".message_video_duration") or v_wrap.select_one(".tgme_widget_message_roundvideo_duration")
        dur = dur_el.get_text(" ", strip=True) if dur_el else ""
        unsupported = v_wrap.select_one(".message_media_not_supported") is not None
        videos.append({"url": v_src, "thumb": thumb_u, "duration": dur, "unsupported": "1" if unsupported else ""})

    # Voice / audio messages
    voices: list[dict[str, str]] = []
    for vc in msg_el.select(".tgme_widget_message_voice_player, .tgme_widget_message_audio_player"):
        if vc.find_parent(class_="tgme_widget_message_reply") is not None:
            continue
        a_el = vc.select_one("audio[src]")
        a_src = _safe_http_url(str(a_el["src"])) if a_el and a_el.get("src") else ""
        dur_el = vc.select_one(".tgme_widget_message_voice_duration") or vc.select_one(".tgme_widget_message_audio_duration")
        dur = dur_el.get_text(" ", strip=True) if dur_el else ""
        title_el = vc.select_one(".tgme_widget_message_audio_title")
        atitle = title_el.get_text(" ", strip=True) if title_el else ""
        voices.append({"url": a_src, "duration": dur, "title": atitle})

    # Documents
    docs: list[dict[str, str]] = []
    for doc_el in msg_el.select(".tgme_widget_message_document_wrap"):
        if doc_el.find_parent(class_="tgme_widget_message_reply") is not None:
            continue
        d_title_el = doc_el.select_one(".tgme_widget_message_document_title")
        d_extra_el = doc_el.select_one(".tgme_widget_message_document_extra")
        d_title = d_title_el.get_text(" ", strip=True) if d_title_el else ""
        d_extra = d_extra_el.get_text(" ", strip=True) if d_extra_el else ""
        d_href = _safe_http_url(str(doc_el.get("href") or "")) if doc_el.name == "a" else ""
        if d_title:
            docs.append({"title": d_title, "extra": d_extra, "href": d_href})

    # Stickers (only include image if not already carrying rich photo/video media)
    sticker_url = ""
    st_el = msg_el.select_one(".tgme_widget_message_sticker")
    if st_el and st_el.find_parent(class_="tgme_widget_message_reply") is None:
        sticker_url = _extract_bg_url(str(st_el.get("style") or "")) or _safe_http_url(str(st_el.get("data-webp") or ""))

    # Polls
    poll_question = ""
    poll_options: list[str] = []
    poll_voters = ""
    poll_el = msg_el.select_one(".tgme_widget_message_poll")
    if poll_el and poll_el.find_parent(class_="tgme_widget_message_reply") is None:
        q_el = poll_el.select_one(".tgme_widget_message_poll_question")
        poll_question = q_el.get_text(" ", strip=True) if q_el else ""
        for opt in poll_el.select(".tgme_widget_message_poll_option"):
            opt_lbl_el = opt.select_one(".tgme_widget_message_poll_option_text")
            opt_pct_el = opt.select_one(".tgme_widget_message_poll_option_percent")
            lbl = opt_lbl_el.get_text(" ", strip=True) if opt_lbl_el else ""
            pct = opt_pct_el.get_text(" ", strip=True) if opt_pct_el else ""
            if lbl:
                poll_options.append(f"{lbl} ({pct})" if pct else lbl)
        voters_el = poll_el.select_one(".tgme_widget_message_poll_votes") or poll_el.select_one(".tgme_widget_message_voters")
        poll_voters = voters_el.get_text(" ", strip=True) if voters_el else ""

    # Link preview card
    link_card: Optional[dict[str, str]] = None
    lp_el = msg_el.select_one(".tgme_widget_message_link_preview")
    if lp_el and lp_el.find_parent(class_="tgme_widget_message_reply") is None:
        lp_href = _safe_http_url(str(lp_el.get("href") or ""))
        lp_site = (lp_el.select_one(".link_preview_site_name").get_text(" ", strip=True) if lp_el.select_one(".link_preview_site_name") else "")
        lp_title = (lp_el.select_one(".link_preview_title").get_text(" ", strip=True) if lp_el.select_one(".link_preview_title") else "")
        lp_desc = (lp_el.select_one(".link_preview_description").get_text(" ", strip=True) if lp_el.select_one(".link_preview_description") else "")
        lp_img_el = lp_el.select_one(".link_preview_image, .link_preview_right_image")
        lp_img = _extract_bg_url(str(lp_img_el.get("style") or "")) if lp_img_el else ""
        if lp_href and (lp_title or lp_desc or lp_img):
            link_card = {"url": lp_href, "site": lp_site, "title": lp_title, "desc": lp_desc, "image": lp_img}

    has_real_media = bool(photos or videos or voices or docs or sticker_url)
    if media_only and not has_real_media:
        return None

    # Skip completely empty messages
    if not (body_plain or has_real_media or poll_question or link_card):
        return None

    # Timestamp & views
    time_el = msg_el.select_one(".tgme_widget_message_date time[datetime]") or msg_el.select_one("time[datetime]")
    published_at = _normalize_date(str(time_el["datetime"])) if time_el and time_el.get("datetime") else ""
    views_el = msg_el.select_one(".tgme_widget_message_views")
    views_txt = views_el.get_text(" ", strip=True) if views_el else ""

    # Assemble clean HTML body
    html_parts: list[str] = []
    if is_forwarded and fwd_name:
        fwd_label = html_lib.escape(fwd_name)
        if fwd_href:
            fwd_label = f'<a href="{html_lib.escape(fwd_href, quote=True)}" target="_blank" rel="noopener noreferrer">{fwd_label}</a>'
        html_parts.append(f"<p><em>↪ 转发自 {fwd_label}</em></p>")

    if reply_html:
        html_parts.append(reply_html)

    if body_html:
        html_parts.append(f"<p>{body_html}</p>")

    for img_u in photos:
        html_parts.append(f'<p><img src="{html_lib.escape(img_u, quote=True)}" alt="telegram photo" /></p>')

    enc_url = ""
    enc_type = ""
    for vd in videos:
        v_src = vd["url"]
        v_thumb = vd["thumb"]
        dur_badge = f" ({html_lib.escape(vd['duration'])})" if vd["duration"] else ""
        if v_src:
            if not enc_url:
                enc_url = v_src
                enc_type = "video/mp4"
            poster_attr = f' poster="{html_lib.escape(v_thumb, quote=True)}"' if v_thumb else ""
            safe_v = html_lib.escape(v_src, quote=True)
            html_parts.append(
                f'<p><video controls preload="none" referrerpolicy="no-referrer"{poster_attr} src="{safe_v}" '
                f'style="max-width:100%;border-radius:10px;"></video>'
                f'<br/><a href="{safe_v}" target="_blank" rel="noopener noreferrer">▶ 播放视频{dur_badge}</a></p>'
            )
        else:
            if v_thumb:
                html_parts.append(f'<p><img src="{html_lib.escape(v_thumb, quote=True)}" alt="video preview" /></p>')
            html_parts.append(
                f'<p><em><a href="{html_lib.escape(canonical_url, quote=True)}" target="_blank" rel="noopener noreferrer">'
                f"▶ 视频需在 Telegram 查看完整版{dur_badge}</a></em></p>"
            )

    for vc in voices:
        dur_badge = f" ({html_lib.escape(vc['duration'])})" if vc["duration"] else ""
        label = html_lib.escape(vc["title"] or "语音消息")
        if vc["url"]:
            if not enc_url:
                enc_url = vc["url"]
                enc_type = "audio/ogg"
            safe_a = html_lib.escape(vc["url"], quote=True)
            html_parts.append(
                f'<p><audio controls preload="none" src="{safe_a}"></audio><br/>'
                f'<a href="{safe_a}" target="_blank" rel="noopener noreferrer">🎧 {label}{dur_badge}</a></p>'
            )
        else:
            html_parts.append(f"<p><em>🎧 {label}{dur_badge}</em></p>")

    for dc in docs:
        d_lbl = html_lib.escape(dc["title"])
        d_extra = f" · {html_lib.escape(dc['extra'])}" if dc["extra"] else ""
        d_link = dc["href"] or canonical_url
        html_parts.append(
            f'<p>📎 <a href="{html_lib.escape(d_link, quote=True)}" target="_blank" rel="noopener noreferrer">{d_lbl}</a>{d_extra}</p>'
        )

    if sticker_url and not photos and not videos:
        html_parts.append(f'<p><img src="{html_lib.escape(sticker_url, quote=True)}" alt="sticker" style="max-width:192px;" /></p>')

    if poll_question or poll_options:
        poll_items = "".join(f"<li>{html_lib.escape(opt)}</li>" for opt in poll_options)
        voters_note = f"<br/><small>{html_lib.escape(poll_voters)}</small>" if poll_voters else ""
        html_parts.append(
            f'<blockquote style="border-left:3px solid #229ED9;padding-left:10px;margin:8px 0;">'
            f"<p><strong>📊 {html_lib.escape(poll_question or '投票')}</strong></p>"
            + (f"<ul>{poll_items}</ul>" if poll_items else "")
            + f"{voters_note}</blockquote>"
        )

    if link_card:
        lp_title_html = html_lib.escape(link_card["title"] or link_card["site"] or link_card["url"])
        lp_site_html = f'<small style="opacity:0.7;">{html_lib.escape(link_card["site"])}</small><br/>' if link_card["site"] else ""
        lp_desc_html = f"<br/><span>{html_lib.escape(link_card['desc'][:240])}</span>" if link_card["desc"] else ""
        lp_img_html = (
            f'<br/><img src="{html_lib.escape(link_card["image"], quote=True)}" alt="link preview" />'
            if link_card["image"] and not photos and not videos
            else ""
        )
        html_parts.append(
            f'<blockquote style="border-left:3px solid #94a3b8;padding-left:10px;margin:8px 0;">'
            f'{lp_site_html}<a href="{html_lib.escape(link_card["url"], quote=True)}" target="_blank" rel="noopener noreferrer">'
            f"<strong>{lp_title_html}</strong></a>{lp_desc_html}{lp_img_html}</blockquote>"
        )

    # First good preview image (never tiny emoji sprite)
    image_url = ""
    if photos:
        image_url = photos[0]
    elif videos and videos[0]["thumb"]:
        image_url = videos[0]["thumb"]
    elif link_card and link_card["image"]:
        image_url = link_card["image"]
    elif sticker_url:
        image_url = sticker_url

    summary_parts: list[str] = []
    if is_forwarded and fwd_name:
        summary_parts.append(f"[转发自 {fwd_name}]")
    if reply_text:
        summary_parts.append(reply_text)
    if body_plain:
        summary_parts.append(body_plain)
    if poll_question:
        summary_parts.append(f"[投票] {poll_question}")
    if docs:
        summary_parts.append(" / ".join(f"📎 {d['title']}" for d in docs))
    if link_card and link_card["title"] and link_card["title"] not in body_plain:
        summary_parts.append(f"{link_card['title']} — {link_card['url']}")
    summary_text = "\n".join(summary_parts).strip()

    title = _derive_post_title(
        body_plain,
        link_title=(link_card["title"] if link_card else ""),
        poll_question=poll_question,
        doc_title=(docs[0]["title"] if docs else ""),
        photo_count=len(photos),
        video_count=len(videos),
        has_voice=bool(voices),
        has_sticker=bool(sticker_url),
    )
    if is_forwarded and fwd_name and not title.startswith("↪"):
        title = f"↪ {title}"

    # Extract hashtags from message text as categories (deduplicated, max 8)
    categories: list[str] = []
    for m in re.findall(r"#([\w\u4e00-\u9fff]+)", body_plain):
        if m not in categories:
            categories.append(m)
            if len(categories) >= 8:
                break

    if views_txt:
        html_parts.append(f'<p style="opacity:0.55;font-size:12px;">👁 {html_lib.escape(views_txt)}</p>')

    item = WorkerItem(
        guid=canonical_url,
        canonical_url=canonical_url,
        title=title,
        author=author_label,
        summary=summary_text,
        content_html="\n".join(html_parts),
        content_text=summary_text,
        image_url=image_url,
        enclosure_url=enc_url,
        enclosure_type=enc_type,
        categories=categories,
        published_at=published_at,
    )
    return post_id, item


def _parse_channel_page(
    html: str,
    username: str,
    *,
    max_items: int = 25,
    exclude_forwarded: bool = False,
    include_service: bool = False,
    media_only: bool = False,
) -> tuple[dict[str, str], list[WorkerItem], Optional[int], int]:
    """Internal helper returning `(meta, filtered_items, prev_cursor, raw_message_count)`."""
    if not html:
        return {"username": username, "title": f"@{username}", "description": "", "avatar_url": "", "subscribers": ""}, [], None, 0

    soup = BeautifulSoup(html, "lxml")
    meta = _extract_channel_meta(soup, username)
    prev_cursor = _extract_prev_cursor(soup)
    wraps = soup.select(".tgme_widget_message_wrap")
    raw_count = 0
    pairs: list[tuple[int, WorkerItem]] = []
    seen: set[str] = set()

    for wrap in wraps:
        msg_el = wrap.select_one(".tgme_widget_message")
        if not isinstance(msg_el, Tag):
            continue
        raw_count += 1
        parsed = _parse_single_message_node(
            msg_el,
            channel_username=username,
            channel_title=meta["title"],
            exclude_forwarded=exclude_forwarded,
            include_service=include_service,
            media_only=media_only,
        )
        if not parsed:
            continue
        pid, item = parsed
        if item.guid in seen:
            continue
        seen.add(item.guid)
        pairs.append((pid, item))

    pairs.sort(key=lambda pair: pair[0], reverse=True)
    return meta, [it for _, it in pairs[:max_items]], prev_cursor, raw_count


def parse_telegram_channel_html(
    html: str,
    username: str,
    *,
    max_items: int = 25,
    exclude_forwarded: bool = False,
    include_service: bool = False,
    media_only: bool = False,
) -> tuple[dict[str, str], list[WorkerItem], Optional[int]]:
    """
    Parses Telegram public web preview HTML (`https://t.me/s/{username}`).
    Returns `(channel_meta, items_newest_first, prev_before_cursor)`.
    """
    meta, items, prev_cursor, _ = _parse_channel_page(
        html,
        username,
        max_items=max_items,
        exclude_forwarded=exclude_forwarded,
        include_service=include_service,
        media_only=media_only,
    )
    return meta, items, prev_cursor


def parse_telegram_embed_html(html: str, username: str, post_id: str) -> tuple[dict[str, str], Optional[WorkerItem]]:
    """Parses single-post embed HTML (`https://t.me/{username}/{post_id}?embed=1&mode=tme`)."""
    if not html:
        return {"username": username, "title": f"@{username}"}, None
    soup = BeautifulSoup(html, "lxml")
    msg_el = soup.select_one(".tgme_widget_message")
    if not isinstance(msg_el, Tag):
        return {"username": username, "title": f"@{username}"}, None
    owner_el = msg_el.select_one(".tgme_widget_message_owner_name")
    ch_title = owner_el.get_text(" ", strip=True) if owner_el else f"@{username}"
    parsed = _parse_single_message_node(
        msg_el,
        channel_username=username,
        channel_title=ch_title,
        include_service=True,
    )
    if not parsed:
        return {"username": username, "title": ch_title}, None
    return {"username": username, "title": ch_title}, parsed[1]


def _diagnose_non_preview_html(html: str, final_url: str, username: str) -> str:
    """Produces a clear Chinese explanation when `t.me/s/{username}` redirects without public channel preview."""
    final_host = (urlparse(final_url or "").hostname or "").lower()
    if final_host in {"telegram.org", "www.telegram.org"}:
        return f"未找到 Telegram 公开频道 @{username}，请检查用户名是否正确。"
    soup = BeautifulSoup(html or "", "lxml")
    btn_txt = " ".join(el.get_text(" ", strip=True) for el in soup.select(".tgme_action_button_new")).lower()
    extra_txt = " ".join(el.get_text(" ", strip=True) for el in soup.select(".tgme_page_extra")).lower()
    has_subs = bool(re.search(r"\bsubscribers?\b", extra_txt))
    has_members = bool(re.search(r"\bmembers?\b", extra_txt))
    if "not found" in btn_txt or (soup.select_one(".tgme_page_icon .tgme_icon_user") and not soup.select_one(".tgme_page_title")):
        return f"未找到 Telegram 公开频道 @{username}，请检查用户名是否正确。"
    if re.search(r"\b(?:start\s+bot|open\s+bot|launch\s+bot)\b", btn_txt) or (re.search(r"\bmonthly\s+users?\b", extra_txt) and not has_subs):
        return f"@{username} 是 Telegram 机器人（Bot），不支持频道订阅预览。"
    if re.search(r"\bsend\s+message\b", btn_txt) and not has_subs and not has_members:
        return f"@{username} 是个人账号，不是公开频道；请输入公开频道的 @用户名 或链接。"
    if has_members and not has_subs:
        return f"@{username} 是群组（非公开广播频道），Telegram 不为其开放 t.me/s/ 网页预览。"
    if has_subs or "view in telegram" in btn_txt or final_url.rstrip("/").lower().endswith(f"/{username.lower()}"):
        return f"频道 @{username} 已关闭 Telegram 网页预览（t.me/s/ 被禁用）。可在「凭据 → Telegram」配置自建镜像地址作为替代。"
    return f"Telegram 频道 @{username} 暂未返回公开消息预览。"


async def _try_telegram_bridge(
    target: SocialTarget,
    bridge_base: str,
    proxy_url: str,
    max_items: int,
    *,
    query: str = "",
    exclude_forwarded: bool = False,
    include_service: bool = False,
    media_only: bool = False,
) -> tuple[SocialFetchResult, bool]:
    """Supports self-hosted Telegram HTML mirror (`{bridge}/s/{user}`) or RSS/Atom feed bridge.

    Returns (result, infra_failed): infra_failed is True only when the bridge itself looked unhealthy
    (network errors / 429 / 5xx on every candidate), so a missing channel (404) or an empty channel never
    opens the bridge breaker for every other subscription sharing it.
    """
    reachable = False
    ch_user = ((target.extra or {}).get("channel") if target.target_type == "post" else target.target_id) or target.target_id
    ch_user = ch_user.lstrip("@")
    username = ch_user
    candidates: list[str] = []
    qs = f"?q={quote(query)}" if query else ""
    if target.target_type == "post":
        candidates.append(f"{bridge_base}/{quote(ch_user)}/{quote(target.target_id)}?embed=1&mode=tme")
    else:
        candidates.append(f"{bridge_base}/s/{quote(username)}{qs}")
        if not query:
            candidates.append(f"{bridge_base}/{quote(username)}/rss")
            candidates.append(f"{bridge_base}/telegram/channel/{quote(username)}")

    last_err = ""
    for url in candidates:
        try:
            page = await fetch_l1_tls(url, proxy_url=proxy_url, timeout=12.0, max_attempts=2)
        except Exception as exc:
            last_err = str(exc)[:140]
            continue
        if page.status_code != 429 and page.status_code < 500:
            reachable = True
        if page.status_code >= 400 or not page.html:
            last_err = f"HTTP {page.status_code}"
            continue
        ct = (page.content_type or "").lower()
        if "xml" in ct or page.html.lstrip()[:200].startswith(("<?xml", "<rss", "<feed")):
            items = _extract_native_feed_xml(page, url, max_items)
            if media_only:
                items = [it for it in items if it.image_url or it.enclosure_url]
            if items:
                return SocialFetchResult(
                    platform="telegram",
                    level_used="L1",
                    title=f"@{ch_user} / Telegram",
                    site_url=f"https://t.me/{ch_user}",
                    items=items,
                    notes=[f"通过自建 Telegram 镜像获取 {len(items)} 条动态"],
                ), False
        elif target.target_type == "post":
            meta, item = await asyncio.to_thread(parse_telegram_embed_html, page.html, ch_user, target.target_id)
            if item:
                return SocialFetchResult(
                    platform="telegram",
                    level_used="L1",
                    title=f"{meta.get('title') or f'@{ch_user}'} / Telegram",
                    site_url=item.canonical_url,
                    items=[item],
                    notes=["通过自建 Telegram 镜像获取单条动态"],
                ), False
        else:
            meta, items, _ = await asyncio.to_thread(
                parse_telegram_channel_html,
                page.html,
                username,
                max_items=max_items,
                exclude_forwarded=exclude_forwarded,
                include_service=include_service,
                media_only=media_only,
            )
            if items:
                t_label = meta.get("title") or f"@{username}"
                return SocialFetchResult(
                    platform="telegram",
                    level_used="L1",
                    title=f"{t_label} (@{username}) / Telegram" if t_label != f"@{username}" else f"@{username} / Telegram",
                    description=meta.get("description") or "",
                    site_url=f"https://t.me/{username}",
                    items=items,
                    notes=[f"通过自建 Telegram 镜像获取 {len(items)} 条动态"],
                ), False
        last_err = "bridge returned 0 items"
    return SocialFetchResult(platform="telegram", error=last_err or "bridge failed"), not reachable


async def fetch_telegram(
    target: SocialTarget,
    settings: Settings,
    *,
    cookies: str = "",
    headers: Optional[dict[str, str]] = None,
    proxy_url: str = "",
    max_items: int = 25,
) -> SocialFetchResult:
    """
    Zero-Login Resilient Telegram Channel & Post Adapter (~10MB RAM on 1C1G lite VPS):
    1. Public channels & channel search: `https://t.me/s/{username}` (with automatic `before` pagination up to 3 pages)
    2. Single posts: `https://t.me/{channel}/{post_id}?embed=1&mode=tme` -> fallback `t.me/s/{channel}/{post_id}`
    3. Multi-instance self-hosted bridge pool (`X-Telegram-Bridge-URL` header or `TELEGRAM_BRIDGE_URL` env)
    4. Per-egress circuit breaker with exponential backoff & actionable Chinese error diagnostics
    """
    eff_proxy = proxy_url or settings.default_proxy
    custom_headers = dict(headers or {})
    opts = dict(target.extra or {})
    query = (opts.get("q") or "").strip()
    media_only = opts.get("media_only") == "1"
    exclude_forwarded = opts.get("exclude_forwarded") == "1"
    include_service = opts.get("include_service") == "1"

    bridge_raw = custom_headers.get("X-Telegram-Bridge-URL") or os.getenv("TELEGRAM_BRIDGE_URL", "").strip()
    bridges = _parse_bridge_urls(bridge_raw)
    notes: list[str] = []

    # Immediately provide clear feedback for private channels / invite links.
    if target.target_type == "private":
        return SocialFetchResult(
            platform="telegram",
            level_used="L1",
            title="Telegram 私有频道",
            site_url=target.url,
            error=(
                "这是 Telegram 私有频道或邀请链接，无法通过零登录网页预览（t.me/s/）访问。"
                "请订阅带公开 @用户名 的频道，或改用「自建 Bot / Webhook 推送通道」将频道消息推送至 RSSBar。"
            ),
        )

    # Validate channel username strictly (prevents path/query confusion).
    username = (opts.get("channel") if target.target_type == "post" else target.target_id) or ""
    username = username.lstrip("@").strip()
    if not _USERNAME_RE.fullmatch(username):
        return SocialFetchResult(
            platform="telegram",
            level_used="L1",
            site_url=target.url,
            error=f"无效的 Telegram 频道用户名「{username}」（公开频道需以字母开头，长度 4–32 位，仅含字母/数字/下划线）。",
        )

    # --- Path A: Single Post (`t.me/{channel}/{post_id}`) ---
    if target.target_type == "post":
        post_id = str(target.target_id).strip()
        if not post_id.isdigit():
            return SocialFetchResult(platform="telegram", error=f"无效的 Telegram 消息 ID：{post_id}")
        target_pid = int(post_id)
        not_found_explicit = False
        embed_ck = _ck("tg_embed", egress=eff_proxy)
        if not _is_in_cooldown(embed_ck):
            embed_url = f"https://t.me/{quote(username)}/{quote(post_id)}?embed=1&mode=tme"
            try:
                page = await fetch_l1_tls(
                    embed_url,
                    headers={"Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "Referer": "https://t.me/"},
                    proxy_url=eff_proxy,
                    timeout=12.0,
                )
                if page.status_code == 429:
                    _trip_cooldown(embed_ck, 120.0)
                    notes.append("t.me embed: HTTP 429")
                elif page.status_code >= 500:
                    _trip_cooldown(embed_ck, 60.0)
                    notes.append(f"t.me embed: HTTP {page.status_code}")
                elif page.status_code == 200 and page.html:
                    meta, item = await asyncio.to_thread(parse_telegram_embed_html, page.html, username, post_id)
                    if item:
                        _note_success(embed_ck)
                        ch_title = meta.get("title") or f"@{username}"
                        return SocialFetchResult(
                            platform="telegram",
                            level_used="L1",
                            title=f"{ch_title} / Telegram",
                            site_url=item.canonical_url,
                            items=[item],
                            notes=[f"通过 Telegram 零登录嵌入预览获取单条动态 ({username}/{post_id})"],
                        )
                    if "tgme_widget_message_error" in page.html and "not found" in page.html.lower():
                        not_found_explicit = True
                        notes.append(f"未找到消息 {username}/{post_id}（可能已删除或为私有消息）")
                    else:
                        notes.append("t.me embed: message not found or unavailable")
                else:
                    notes.append(f"t.me embed: HTTP {page.status_code}")
            except Exception as exc:
                _trip_cooldown(embed_ck, 60.0)
                notes.append(f"t.me embed: {str(exc)[:140]}")

        # Fallback A2: extract target post from `https://t.me/s/{channel}/{post_id}` when embed failed transiently.
        web_ck = _ck("tg_web", egress=eff_proxy)
        if not not_found_explicit and not _is_in_cooldown(web_ck):
            fallback_url = f"https://t.me/s/{quote(username)}/{quote(post_id)}"
            try:
                page = await fetch_l1_tls(
                    fallback_url,
                    cookies=cookies,
                    headers={"Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8"},
                    proxy_url=eff_proxy,
                    timeout=12.0,
                )
                if page.status_code == 429:
                    _trip_cooldown(web_ck, 120.0)
                    notes.append("t.me/s post fallback: HTTP 429")
                elif page.status_code >= 500:
                    _trip_cooldown(web_ck, 60.0)
                    notes.append(f"t.me/s post fallback: HTTP {page.status_code}")
                elif page.status_code == 200 and page.html:
                    meta, items, _ = await asyncio.to_thread(
                        parse_telegram_channel_html, page.html, username, max_items=50, include_service=True
                    )
                    matched = [it for it in items if _extract_post_id(it.canonical_url) == target_pid]
                    if matched:
                        _note_success(web_ck)
                        ch_title = meta.get("title") or f"@{username}"
                        return SocialFetchResult(
                            platform="telegram",
                            level_used="L1",
                            title=f"{ch_title} / Telegram",
                            site_url=matched[0].canonical_url,
                            items=matched[:1],
                            notes=[f"通过 Telegram 频道预览回退获取单条动态 ({username}/{post_id})"],
                        )
            except Exception as exc:
                notes.append(f"t.me/s post fallback: {str(exc)[:120]}")

        if not_found_explicit and not bridges:
            return SocialFetchResult(
                platform="telegram",
                level_used="L1",
                title=f"@{username} / Telegram",
                site_url=target.url,
                error=f"未找到 Telegram 消息 @{username}/{post_id}（可能已删除、不存在或属于私有频道）。",
                notes=notes,
            )

    # --- Path B: Public Channel / Channel Search (`t.me/s/{username}`) with smart pagination ---
    else:
        web_ck = _ck("tg_web", egress=eff_proxy)
        if _is_in_cooldown(web_ck):
            remaining = max(0, int(_TG_COOLDOWN.get(web_ck, 0.0) - time.monotonic()))
            notes.append(f"t.me/s: 出口近期遭遇限流/网络异常，熔断冷却中（约 {remaining}s 后自动重试）")
        else:
            base_url = f"https://t.me/s/{quote(username)}"
            if query:
                base_url += f"?q={quote(query)}"

            all_items: list[WorkerItem] = []
            seen_guids: set[str] = set()
            meta: dict[str, str] = {"username": username, "title": f"@{username}", "description": ""}
            before_cursor: Optional[int] = None
            seen_cursors: set[int] = set()
            pages_fetched = 0
            raw_messages_seen = 0
            fatal_reason = ""

            for page_idx in range(_MAX_PAGINATION_PAGES):
                if page_idx > 0:
                    if not before_cursor or len(all_items) >= max_items:
                        break
                    sep = "&" if "?" in base_url else "?"
                    page_url = f"{base_url}{sep}before={before_cursor}"
                else:
                    page_url = base_url

                try:
                    page = await fetch_l1_tls(
                        page_url,
                        cookies=cookies,
                        headers={"Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9,zh-CN;q=0.8"},
                        proxy_url=eff_proxy,
                        timeout=12.0,
                    )
                except ValueError as exc:
                    # Per-channel problem (oversized page, SSRF/MIME guard): never park t.me for every channel.
                    notes.append(f"t.me/s: {str(exc)[:140]}")
                    break
                except Exception as exc:
                    if page_idx == 0:
                        _trip_cooldown(web_ck, 60.0)
                        notes.append(f"t.me/s: {str(exc)[:140]}")
                    break

                if page.status_code == 429:
                    if page_idx == 0:
                        _trip_cooldown(web_ck, 120.0)
                        notes.append("t.me/s: HTTP 429 rate-limited")
                    break
                if page.status_code >= 500:
                    if page_idx == 0:
                        _trip_cooldown(web_ck, 60.0)
                        notes.append(f"t.me/s: HTTP {page.status_code}")
                    break
                if page.status_code >= 400 or not page.html:
                    notes.append(f"t.me/s: HTTP {page.status_code}")
                    break

                cur_meta, cur_items, next_cursor, raw_count = await asyncio.to_thread(
                    _parse_channel_page,
                    page.html,
                    username,
                    max_items=max_items,
                    exclude_forwarded=exclude_forwarded,
                    include_service=include_service,
                    media_only=media_only,
                )
                pages_fetched += 1
                raw_messages_seen += raw_count
                if page_idx == 0:
                    meta = cur_meta
                    if raw_count == 0 and next_cursor is None:
                        # Either preview disabled / bot / user / group / nonexistent, OR empty search result
                        if query and "tgme_channel_info" in page.html:
                            fatal_reason = f"频道 @{username} 中未搜到匹配「{query}」的公开消息。"
                        else:
                            fatal_reason = _diagnose_non_preview_html(page.html, page.final_url or page_url, username)
                        notes.append(fatal_reason)
                        break

                for it in cur_items:
                    if it.guid not in seen_guids:
                        seen_guids.add(it.guid)
                        all_items.append(it)
                if next_cursor is None or next_cursor == before_cursor or next_cursor in seen_cursors or raw_count == 0:
                    break
                seen_cursors.add(next_cursor)
                before_cursor = next_cursor
                if len(all_items) >= max_items:
                    break

            if not all_items and not fatal_reason and raw_messages_seen > 0:
                fatal_reason = f"频道 @{username} 最近 {pages_fetched} 页（共 {raw_messages_seen} 条消息）均被当前过滤条件排除，可尝试关闭「仅媒体」或「排除转发」。"
                notes.append(fatal_reason)

            if all_items:
                _note_success(web_ck)
                # Ensure strict newest-first order by Telegram numeric post ID.
                all_items.sort(key=lambda it: _extract_post_id(it.canonical_url), reverse=True)
                all_items = all_items[:max_items]
                display = meta.get("title") or f"@{username}"
                q_suffix = f" · 搜索「{query}」" if query else ""
                title = (
                    f"{display} (@{username}){q_suffix} / Telegram"
                    if display.lower() != f"@{username.lower()}"
                    else f"@{username}{q_suffix} / Telegram"
                )
                desc_parts = [meta.get("description") or ""]
                if meta.get("subscribers"):
                    desc_parts.append(f"{meta['subscribers']} subscribers")
                note = f"通过 Telegram 零登录网页预览获取 {len(all_items)} 条动态"
                if pages_fetched > 1:
                    note += f"（自动翻页 {pages_fetched} 页）"
                return SocialFetchResult(
                    platform="telegram",
                    level_used="L1",
                    title=title,
                    description=" · ".join(p for p in desc_parts if p),
                    site_url=f"https://t.me/{username}",
                    items=all_items,
                    notes=[note],
                )
            if fatal_reason and not bridges:
                return SocialFetchResult(
                    platform="telegram",
                    level_used="L1",
                    title=f"@{username} / Telegram",
                    site_url=f"https://t.me/{username}",
                    error=fatal_reason,
                    notes=notes,
                )

    # --- Path C: Self-Hosted Bridge Pool Failover (useful when VPS cannot reach t.me or preview is off) ---
    for idx, bridge_base in enumerate(bridges):
        bkey = _ck(f"tg_bridge:{bridge_base}", egress=eff_proxy)
        if _is_in_cooldown(bkey):
            continue
        bres, bridge_infra_failed = await _try_telegram_bridge(
            target,
            bridge_base,
            eff_proxy,
            max_items,
            query=query,
            exclude_forwarded=exclude_forwarded,
            include_service=include_service,
            media_only=media_only,
        )
        if bres.items:
            _note_success(bkey)
            bres.notes = notes + bres.notes
            return bres
        if bridge_infra_failed:
            _trip_cooldown(bkey, 120.0)
        notes.append(f"Bridge#{idx + 1}: {bres.error}")

    err_detail = "; ".join(notes) if notes else "未获取到公开消息"
    return SocialFetchResult(
        platform="telegram",
        level_used="L1",
        title=f"@{username} / Telegram",
        site_url=target.url,
        error=f"Telegram (@{username}) 暂未获取到动态：{err_detail}。如所在 VPS 无法直连 t.me，请在「凭据」中配置代理出口或自建镜像地址。",
        notes=notes,
    )
