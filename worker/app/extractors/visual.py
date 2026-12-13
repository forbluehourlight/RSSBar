from __future__ import annotations

import asyncio
import ipaddress
import logging
import os
import re
import socket
from typing import Any, Optional
from urllib.parse import urljoin, urlparse

import yaml
from bs4 import BeautifulSoup, Comment, Tag

from app.extractors.adaptive import (
    _LAZY_IMG_ATTRS,
    _is_placeholder_image,
    _pick_from_srcset,
    compute_recipe_fingerprints,
    execute_recipe,
)
from app.fetchers.http_tls import FetchedPage
from app.models.schemas import WorkerItem

logger = logging.getLogger("rssbar.extractor.visual")

_STRIP_TAGS = ("script", "iframe", "frame", "frameset", "object", "embed", "applet", "base", "portal")
_CSS_URL_RE = re.compile(r"""url\(\s*(['"]?)([^'")]+)\1\s*\)""", re.I)
_CSS_IMPORT_RE = re.compile(r"""@import\s+(?:url\(\s*)?['"]([^'"]+)['"]\s*\)?""", re.I)
_DANGEROUS_PROTO_RE = re.compile(r"^\s*(?:javascript|vbscript|data\s*:\s*text/html)\s*:", re.I)

VISUAL_OVERLAY_BASE_CSS = """
html, body {
  cursor: crosshair !important;
  -webkit-user-select: none !important;
  user-select: none !important;
}
a, button, input, select, textarea, summary, label {
  cursor: crosshair !important;
}
#rssbar-vs-overlay-root {
  position: absolute !important;
  top: 0 !important;
  left: 0 !important;
  width: 0 !important;
  height: 0 !important;
  overflow: visible !important;
  pointer-events: none !important;
  z-index: 2147483646 !important;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "PingFang SC", sans-serif !important;
}
.rssbar-ov-box {
  position: absolute !important;
  box-sizing: border-box !important;
  pointer-events: none !important;
  border-radius: 4px !important;
}
.rssbar-ov-item {
  border: 2px solid rgba(0, 111, 255, 0.88) !important;
  background: rgba(0, 111, 255, 0.055) !important;
  border-radius: 6px !important;
}
.rssbar-ov-item-badge {
  position: absolute !important;
  top: -1px !important;
  left: -1px !important;
  padding: 1px 6px !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  line-height: 15px !important;
  color: #ffffff !important;
  background: #006fff !important;
  border-radius: 4px 0 4px 0 !important;
  letter-spacing: 0.02em !important;
  white-space: nowrap !important;
}
.rssbar-ov-field {
  border-width: 2px !important;
  border-style: solid !important;
  border-radius: 4px !important;
}
.rssbar-ov-field-tag {
  position: absolute !important;
  top: -18px !important;
  right: 0 !important;
  padding: 1px 6px !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  line-height: 15px !important;
  color: #ffffff !important;
  border-radius: 4px !important;
  white-space: nowrap !important;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18) !important;
}
.rssbar-ov-hover {
  border-width: 2px !important;
  border-style: dashed !important;
  border-radius: 4px !important;
  z-index: 2147483647 !important;
}
.rssbar-ov-tooltip {
  position: absolute !important;
  max-width: 320px !important;
  padding: 4px 8px !important;
  font-size: 11px !important;
  font-weight: 600 !important;
  line-height: 1.35 !important;
  color: #f8fafc !important;
  background: rgba(17, 19, 23, 0.94) !important;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  border-radius: 6px !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28) !important;
  pointer-events: none !important;
  z-index: 2147483647 !important;
}
"""


_BLOCKED_V4_NETS = (
    ipaddress.IPv4Network("0.0.0.0/8"),
    ipaddress.IPv4Network("10.0.0.0/8"),
    ipaddress.IPv4Network("100.64.0.0/10"),
    ipaddress.IPv4Network("127.0.0.0/8"),
    ipaddress.IPv4Network("169.254.0.0/16"),
    ipaddress.IPv4Network("172.16.0.0/12"),
    ipaddress.IPv4Network("192.168.0.0/16"),
    ipaddress.IPv4Network("224.0.0.0/4"),
    ipaddress.IPv4Network("240.0.0.0/4"),
)
_BLOCKED_V6_NETS = (
    ipaddress.IPv6Network("::/128"),
    ipaddress.IPv6Network("::1/128"),
    ipaddress.IPv6Network("fc00::/7"),
    ipaddress.IPv6Network("fe80::/10"),
    ipaddress.IPv6Network("ff00::/8"),
)


def _is_blocked_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    if isinstance(ip, ipaddress.IPv4Address):
        return any(ip in net for net in _BLOCKED_V4_NETS)
    return any(ip in net for net in _BLOCKED_V6_NETS)


async def validate_public_http_url(raw_url: str, *, allow_private: Optional[bool] = None) -> str:
    """
    Validates target URL scheme & blocks SSRF to loopback/RFC1918/link-local/metadata/CGNAT IPs.
    Set RSSBAR_ALLOW_PRIVATE_FETCH=true ONLY in local integration tests.
    """
    url = (raw_url or "").strip()
    if not url:
        raise ValueError("url is required")
    if "://" not in url:
        url = "https://" + url
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("only valid http:// or https:// URLs are supported")

    if allow_private is None:
        allow_private = os.getenv("RSSBAR_ALLOW_PRIVATE_FETCH", "").strip().lower() in ("1", "true", "yes")
    if allow_private:
        return url

    host = parsed.hostname.strip().lower()
    if host in ("localhost", "localhost.localdomain") or host.endswith(".local"):
        raise ValueError(f"blocked private/local host: {host}")

    # Direct IP literal check (ONLY when host is actually an IP address literal!)
    is_ip_literal = False
    try:
        ipaddress.ip_address(host)
        is_ip_literal = True
    except ValueError:
        is_ip_literal = False

    if is_ip_literal:
        if _is_blocked_ip(host):
            raise ValueError(f"blocked private/unsafe target IP: {host}")
        return url

    # DNS resolution check (offloaded off event loop)
    def _resolve() -> list[str]:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
        return list({str(info[4][0]) for info in infos if info and info[4]})

    try:
        ips = await asyncio.to_thread(_resolve)
    except Exception as exc:
        raise ValueError(f"failed to resolve host {host}: {exc}") from exc

    if not ips:
        raise ValueError(f"no IP address resolved for host: {host}")
    for ip_str in ips:
        if _is_blocked_ip(ip_str):
            raise ValueError(f"blocked private/internal IP {ip_str} for host {host}")
    return url


def _rewrite_css_urls(css_text: str, base_url: str) -> str:
    if not css_text:
        return ""
    # Strip legacy IE expression() just in case
    cleaned = re.sub(r"expression\s*\(", "blocked(", css_text, flags=re.I)

    def _repl_url(m: re.Match[str]) -> str:
        quote = m.group(1) or '"'
        raw = m.group(2).strip()
        if not raw or raw.startswith(("data:", "#")):
            return m.group(0)
        if _DANGEROUS_PROTO_RE.match(raw):
            return 'url("")'
        abs_u = urljoin(base_url, raw)
        return f"url({quote}{abs_u}{quote})"

    def _repl_import(m: re.Match[str]) -> str:
        raw = m.group(1).strip()
        if not raw or _DANGEROUS_PROTO_RE.match(raw):
            return ""
        return f'@import url("{urljoin(base_url, raw)}")'

    cleaned = _CSS_IMPORT_RE.sub(_repl_import, cleaned)
    cleaned = _CSS_URL_RE.sub(_repl_url, cleaned)
    return cleaned


def _rewrite_srcset(raw_srcset: str, base_url: str) -> str:
    out_parts: list[str] = []
    for part in (raw_srcset or "").split(","):
        toks = part.strip().split()
        if not toks:
            continue
        u = toks[0].strip()
        if _DANGEROUS_PROTO_RE.match(u):
            continue
        if not u.startswith(("data:", "http://", "https://")):
            u = urljoin(base_url, u)
        out_parts.append(" ".join([u, *toks[1:]]))
    return ", ".join(out_parts)


def sanitize_visual_snapshot(html: str, final_url: str) -> str:
    """
    Converts raw upstream HTML into a 100% script-free, XSS-safe visual snapshot:
    - Strips <script>, <iframe>, <object>, <embed>, <base>, refresh/CSP metas, inline on* handlers, javascript: URLs
    - Unwraps <noscript> media fallbacks so lazy images become visible without JS
    - Resolves all relative URLs (href, src, srcset, CSS url(), @import, lazy data-src) to absolute URLs
    - Promotes lazy-loaded image URLs to <img src> so thumbnails render crisply in the visual canvas
    - Injects <meta name="referrer" content="no-referrer"> and lightweight overlay CSS
    """
    if not html or not html.strip():
        return (
            '<!doctype html><html><head><meta charset="utf-8">'
            f'<style id="rssbar-visual-css">{VISUAL_OVERLAY_BASE_CSS}</style></head>'
            "<body><p>Empty page</p></body></html>"
        )

    soup = BeautifulSoup(html, "lxml")

    # Strip HTML comments to shrink snapshot & avoid conditional comment quirks
    for cmt in soup.find_all(string=lambda t: isinstance(t, Comment)):
        cmt.extract()

    # Unwrap <noscript> containing images/links (many lazy-loaded news sites put real <img> in <noscript>)
    for ns in soup.find_all("noscript"):
        inner_txt = ns.decode_contents()
        if "<img" in inner_txt.lower() or "<picture" in inner_txt.lower():
            frag = BeautifulSoup(inner_txt, "lxml")
            body_nodes = list(frag.body.children) if frag.body else list(frag.children)
            for node in body_nodes:
                ns.insert_before(node)
        ns.decompose()

    # Remove active / embeddable / base tags
    for tag in soup.find_all(list(_STRIP_TAGS)):
        tag.decompose()

    # Remove meta refresh / CSP / X-Frame-Options
    for meta in soup.find_all("meta"):
        http_eq = str(meta.get("http-equiv") or "").strip().lower()
        if http_eq in ("refresh", "content-security-policy", "x-frame-options"):
            meta.decompose()

    # Rewrite <style> blocks
    for st in soup.find_all("style"):
        raw_css = st.string or st.get_text() or ""
        if raw_css:
            st.string = _rewrite_css_urls(raw_css, final_url)

    # Walk all tags to strip event handlers & absolutize URLs
    for el in soup.find_all(True):
        if not isinstance(el, Tag):
            continue

        # Strip inline event handlers and dangerous attributes
        for attr_name in list(el.attrs.keys()):
            low = attr_name.lower()
            if low.startswith("on") or low in ("srcdoc", "formaction", "ping", "integrity", "nonce"):
                del el.attrs[attr_name]
                continue
            val = el.attrs.get(attr_name)
            if isinstance(val, str) and _DANGEROUS_PROTO_RE.match(val):
                del el.attrs[attr_name]

        # Resolve inline style url(...)
        if el.get("style"):
            el["style"] = _rewrite_css_urls(str(el["style"]), final_url)

        # Resolve standard URL attributes
        for uattr in ("href", "src", "poster", "action"):
            val = el.get(uattr)
            if isinstance(val, str) and val.strip():
                s = val.strip()
                if not s.startswith(("#", "mailto:", "tel:", "data:", "http://", "https://")):
                    el[uattr] = urljoin(final_url, s)

        # Resolve srcset / data-srcset
        for ss_attr in ("srcset", "data-srcset"):
            val = el.get(ss_attr)
            if isinstance(val, str) and val.strip():
                el[ss_attr] = _rewrite_srcset(val, final_url)

        # Resolve lazy-load image attributes & promote to src on <img> so visual canvas shows real pictures!
        if el.name == "img":
            best_lazy = ""
            for la in _LAZY_IMG_ATTRS:
                val = el.get(la)
                if isinstance(val, str) and val.strip():
                    s = val.strip()
                    if not _DANGEROUS_PROTO_RE.match(s) and not s.startswith(("data:", "http://", "https://")):
                        s = urljoin(final_url, s)
                        el[la] = s
                    if not best_lazy and not _is_placeholder_image(s):
                        best_lazy = s
            cur_src = str(el.get("src") or "").strip()
            if _is_placeholder_image(cur_src):
                if best_lazy:
                    el["src"] = best_lazy
                elif el.get("data-srcset"):
                    picked = _pick_from_srcset(str(el["data-srcset"]))
                    if picked:
                        el["src"] = urljoin(final_url, picked)
                elif el.get("srcset"):
                    picked = _pick_from_srcset(str(el["srcset"]))
                    if picked:
                        el["src"] = urljoin(final_url, picked)
            el["referrerpolicy"] = "no-referrer"
            if el.get("loading") == "lazy":
                el["loading"] = "eager"

        # Prevent cross-origin link preload/script hints from throwing noise
        if el.name == "link":
            rel = [r.lower() for r in (el.get("rel") or [])]
            if any(r in ("modulepreload", "preload", "prefetch", "manifest") for r in rel):
                if str(el.get("as") or "").lower() in ("script", "fetch", "worker") or "manifest" in rel:
                    el.decompose()
                    continue

    # Ensure <head> exists and inject charset + no-referrer + visual overlay CSS
    head = soup.head
    if head is None:
        head = soup.new_tag("head")
        if soup.html:
            soup.html.insert(0, head)
        else:
            soup.insert(0, head)

    if not head.find("meta", attrs={"charset": True}):
        m_cs = soup.new_tag("meta")
        m_cs["charset"] = "utf-8"
        head.insert(0, m_cs)

    m_ref = soup.new_tag("meta")
    m_ref["name"] = "referrer"
    m_ref["content"] = "no-referrer"
    head.insert(0, m_ref)

    ov_style = soup.new_tag("style")
    ov_style["id"] = "rssbar-visual-css"
    ov_style.string = VISUAL_OVERLAY_BASE_CSS
    head.append(ov_style)

    return str(soup)


def build_visual_recipe_and_extract(
    *,
    url: str,
    final_url: str,
    raw_html: str,
    item_selector: str,
    fields: dict[str, dict[str, str]],
    name: str = "",
    description: str = "",
    level_used: str = "L1",
    full_text: bool = False,
    proxy_media: bool = True,
    max_items: int = 30,
) -> tuple[list[WorkerItem], str, list[str]]:
    """
    Compiles user-picked visual selectors into a canonical RSSBar adaptive_dom Recipe
    with Scrapling-style multi-dimensional structural fingerprints, and executes it
    against the real raw HTML so preview & production RSS output match 100%.
    """
    warnings: list[str] = []
    item_sel = (item_selector or "").strip()
    if not item_sel:
        return [], "", ["item_selector is empty"]

    clean_fields: dict[str, dict[str, str]] = {}
    for fname, rule in (fields or {}).items():
        if not isinstance(rule, dict):
            continue
        cleaned = {str(k): str(v).strip() for k, v in rule.items() if v is not None and str(v).strip() != ""}
        if cleaned:
            clean_fields[str(fname)] = cleaned

    if "title" not in clean_fields:
        clean_fields["title"] = {"path": "."}
    if "link" not in clean_fields:
        clean_fields["link"] = {"path": clean_fields["title"].get("path", "."), "attr": "href"}

    host = urlparse(final_url or url).hostname or "custom"
    rec_id = re.sub(r"[^a-z0-9]+", "-", host.lower()).strip("-") or "custom-feed"

    recipe_dict: dict[str, Any] = {
        "id": rec_id,
        "name": (name or host).strip(),
        "description": (description or "").strip(),
        "version": 1,
        "match": {"url": url},
        "fetch": {
            "min_level": level_used or "L1",
            "max_level": "L3a",
            "tls_profile": "chrome124",
            "egress": "direct",
            "poll_interval": "adaptive",
        },
        "extract": {
            "strategy": "adaptive_dom",
            "item_selector": item_sel,
            "fields": clean_fields,
        },
        "enrich": {
            "full_text": bool(full_text),
            "extractor": "trafilatura",
            "proxy_media": bool(proxy_media),
            "max_items": max(1, min(int(max_items or 30), 50)),
        },
        "health": {
            "min_items": 1,
            "auto_heal": True,
            "fail_threshold_to_heal": 2,
        },
    }

    recipe_dict = compute_recipe_fingerprints(raw_html, recipe_dict)
    page = FetchedPage(
        url=url,
        final_url=final_url or url,
        status_code=200,
        level_used=level_used or "L1",
        content_type="text/html; charset=utf-8",
        html=raw_html,
    )
    items, _, updated_rec = execute_recipe(page, recipe_dict)
    if not items:
        warnings.append("当前选择器在服务端原始 HTML 中未匹配到条目，请尝试调整容器范围或检查是否依赖前端 JS 动态加载。")
    elif all(not it.canonical_url for it in items):
        warnings.append("已提取到标题，但未检测到条目链接（可点击「链接」字段手动点选文章链接）。")

    recipe_yaml = yaml.safe_dump(updated_rec, sort_keys=False, allow_unicode=True)
    return items, recipe_yaml, warnings
