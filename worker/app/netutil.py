from __future__ import annotations

import asyncio
import ipaddress
import os
import re
import socket
import time
from typing import Any, Optional
from urllib.parse import parse_qsl, urlencode, urljoin, urlparse, urlunparse

from bs4 import BeautifulSoup, Comment, Tag
import yaml

try:
    _YAML_LOADER = yaml.CSafeLoader
except AttributeError:
    _YAML_LOADER = yaml.SafeLoader

_BLOCKED_V4_NETS = (
    ipaddress.IPv4Network("0.0.0.0/8"),
    ipaddress.IPv4Network("10.0.0.0/8"),
    ipaddress.IPv4Network("100.64.0.0/10"),
    ipaddress.IPv4Network("127.0.0.0/8"),
    ipaddress.IPv4Network("169.254.0.0/16"),
    ipaddress.IPv4Network("172.16.0.0/12"),
    ipaddress.IPv4Network("192.168.0.0/16"),
    ipaddress.IPv4Network("198.18.0.0/15"),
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

_SENSITIVE_HEADER_KEYS = {
    "cookie",
    "authorization",
    "proxy-authorization",
    "x-api-key",
    "x-wechat-token",
    "x-bearer-token",
    "x-csrf-token",
}
_SECRET_QUERY_KEYS = {"token", "key", "api_key", "apikey", "access_token", "secret", "password", "auth", "cookie"}
_CTRL_SPACE_RE = re.compile(r"[\x00-\x20]+")
_DANGEROUS_URL_RE = re.compile(r"^(?:javascript|vbscript|file|data\s*:\s*text/html|data\s*:\s*application/xhtml)", re.I)
_PLACEHOLDER_PATH_RE = re.compile(
    r"(?:^|[/._-])(?:"
    r"img[-_]?placeholder|image[-_]?placeholder|placeholder|"
    r"lazyload|lazy[-_]?load|lazy[-_]?img|"
    r"no[-_]?(?:image|img|photo|pic)|noimage|nophoto|nopic|"
    r"default[-_]?(?:cover|img|image|thumb|thumbnail|banner|pic|avatar|photo)"
    r")(?:[/._-]|$)",
    re.I,
)
_PLACEHOLDER_BASENAME_RE = re.compile(
    r"(?:^|/)(?:blank|spacer|transparent|pixel|1x1|grey|gray|loading|loader|spinner|skeleton|dummy|fallback|empty|missing|broken|nopic|noimg)"
    r"(?:[-_]?(?:img|image|icon|pic|bg|cover|thumb|1x1|placeholder))?"
    r"\.(?:gif|png|jpe?g|webp|svg|bmp|ico)$",
    re.I,
)
_LAZY_FALLBACK_ATTRS = (
    "data-src",
    "data-original",
    "data-lazy-src",
    "data-actualsrc",
    "data-echo",
    "data-url",
    "data-img",
    "data-image",
    "data-hi-res-src",
)

_ALLOWED_ARTICLE_TAGS = {
    "p", "br", "hr", "div", "section", "article", "header", "footer", "main",
    "h1", "h2", "h3", "h4", "h5", "h6",
    "ul", "ol", "li", "dl", "dt", "dd",
    "blockquote", "pre", "code", "kbd", "samp",
    "strong", "b", "em", "i", "u", "s", "del", "ins", "mark", "small", "sub", "sup", "span", "abbr", "time",
    "a", "img", "figure", "figcaption", "picture", "source", "video", "audio",
    "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
}
_DROP_SUBTREE_TAGS = {
    "script", "style", "iframe", "frame", "frameset", "object", "embed", "applet",
    "svg", "math", "form", "input", "button", "select", "textarea", "base", "meta",
    "link", "template", "noscript", "portal",
}
_ALLOWED_TAG_ATTRS: dict[str, set[str]] = {
    "a": {"href", "title", "rel", "target"},
    "img": {"src", "alt", "title", "width", "height", "referrerpolicy", "loading"},
    "video": {"src", "poster", "controls", "preload", "width", "height", "referrerpolicy"},
    "audio": {"src", "controls", "preload"},
    "source": {"src", "type"},
    "time": {"datetime"},
    "td": {"colspan", "rowspan"},
    "th": {"colspan", "rowspan"},
    "p": {"class"},
    "div": {"class"},
    "blockquote": {"class"},
}


def allow_private_network() -> bool:
    for env_key in ("RSSBAR_ALLOW_PRIVATE_NETWORK", "RSSBAR_ALLOW_PRIVATE_FETCH"):
        if os.getenv(env_key, "").strip().lower() in ("1", "true", "yes", "on"):
            return True
    return False


def is_blocked_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    if isinstance(ip, ipaddress.IPv4Address):
        return any(ip in net for net in _BLOCKED_V4_NETS)
    return any(ip in net for net in _BLOCKED_V6_NETS)


def is_blocked_host_fast(raw_url: str) -> bool:
    """Fast synchronous check for browser route interception without blocking DNS."""
    if allow_private_network():
        return False
    parsed = urlparse((raw_url or "").strip())
    if parsed.scheme not in ("http", "https"):
        return parsed.scheme not in ("data", "blob", "about")
    host = (parsed.hostname or "").strip().lower().rstrip(".")
    if not host or host in ("localhost", "localhost.localdomain", "metadata", "metadata.google.internal") or host.endswith((".local", ".localhost", ".internal")):
        return True
    try:
        ipaddress.ip_address(host)
        return is_blocked_ip(host)
    except ValueError:
        return False


async def validate_public_http_url(raw_url: str, *, allow_private: Optional[bool] = None) -> str:
    """
    Validates target URL scheme & blocks SSRF to loopback/RFC1918/link-local/metadata/CGNAT IPs.
    Set RSSBAR_ALLOW_PRIVATE_NETWORK=true (or RSSBAR_ALLOW_PRIVATE_FETCH=true) ONLY in local tests/LAN.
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
        allow_private = allow_private_network()
    if allow_private:
        return url

    host = parsed.hostname.strip().lower().rstrip(".")
    if host in ("localhost", "localhost.localdomain", "metadata", "metadata.google.internal") or host.endswith((".local", ".localhost", ".internal")):
        raise ValueError(f"blocked private/local host: {host}")

    is_ip_literal = False
    try:
        ipaddress.ip_address(host)
        is_ip_literal = True
    except ValueError:
        is_ip_literal = False

    if is_ip_literal:
        if is_blocked_ip(host):
            raise ValueError(f"blocked private/unsafe target IP: {host}")
        return url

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
        if is_blocked_ip(ip_str):
            raise ValueError(f"blocked private/internal IP {ip_str} for host {host}")
    return url


_PUBLIC_HOST_CACHE: dict[str, tuple[float, bool]] = {}
_PUBLIC_HOST_TTL_SEC = 300.0
_PUBLIC_HOST_CACHE_MAX = 4096


async def is_public_url_resolved(raw_url: str) -> bool:
    """
    DNS-resolving SSRF check for browser request interception (L2/L3), cached per host:port for 5 minutes.
    Unlike is_blocked_host_fast it also catches public-looking hostnames that resolve to private/metadata IPs.
    Non-http(s) schemes defer to is_blocked_host_fast (data:/blob:/about: allowed, everything else blocked).
    """
    if is_blocked_host_fast(raw_url):
        return False
    parsed = urlparse((raw_url or "").strip())
    if parsed.scheme not in ("http", "https") or allow_private_network():
        return True
    host = (parsed.hostname or "").strip().lower().rstrip(".")
    try:
        ipaddress.ip_address(host)
        return True  # IP literals were fully vetted by is_blocked_host_fast
    except ValueError:
        pass
    try:
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
    except ValueError:
        return False
    key = f"{host}:{port}"
    now = time.monotonic()
    hit = _PUBLIC_HOST_CACHE.get(key)
    if hit is not None and now - hit[0] < _PUBLIC_HOST_TTL_SEC:
        return hit[1]
    try:
        await validate_public_http_url(raw_url, allow_private=False)
        ok = True
    except ValueError as exc:
        if "failed to resolve" in str(exc) or "no IP address" in str(exc):
            # Transient DNS failure: the browser cannot connect either, so block now but do not cache the verdict.
            return False
        ok = False
    if len(_PUBLIC_HOST_CACHE) >= _PUBLIC_HOST_CACHE_MAX:
        _PUBLIC_HOST_CACHE.clear()
    _PUBLIC_HOST_CACHE[key] = (now, ok)
    return ok


def same_origin(url_a: str, url_b: str) -> bool:
    pa = urlparse(url_a or "")
    pb = urlparse(url_b or "")
    if pa.scheme.lower() != pb.scheme.lower():
        return False
    ha = (pa.hostname or "").lower()
    hb = (pb.hostname or "").lower()
    port_a = pa.port or (443 if pa.scheme.lower() == "https" else 80)
    port_b = pb.port or (443 if pb.scheme.lower() == "https" else 80)
    return ha == hb and port_a == port_b


# Common multi-label public suffixes (and shared-hosting suffixes) where the last two labels are NOT one site.
_MULTI_LABEL_SUFFIXES = {
    "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk",
    "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn",
    "com.hk", "com.tw", "org.tw", "idv.tw", "com.sg", "com.my",
    "co.jp", "ne.jp", "or.jp", "co.kr", "or.kr",
    "com.au", "net.au", "org.au", "co.nz", "co.in", "co.id", "co.th",
    "com.br", "com.mx", "com.ar", "com.tr", "co.za",
    "github.io", "gitlab.io", "pages.dev", "netlify.app", "vercel.app",
    "herokuapp.com", "blogspot.com", "wordpress.com", "substack.com", "medium.com",
    "appspot.com", "web.app", "firebaseapp.com", "cloudfront.net", "azurewebsites.net",
}


def _registrable_domain(host: str) -> str:
    labels = host.split(".")
    if len(labels) >= 3 and ".".join(labels[-2:]) in _MULTI_LABEL_SUFFIXES:
        return ".".join(labels[-3:])
    return ".".join(labels[-2:])


def same_site_domain(url_a: str, url_b: str) -> bool:
    ha = (urlparse(url_a or "").hostname or "").lower().rstrip(".")
    hb = (urlparse(url_b or "").hostname or "").lower().rstrip(".")
    if not ha or not hb:
        return False
    if ha == hb:
        return True
    if len(ha.split(".")) < 2 or len(hb.split(".")) < 2:
        return False
    return _registrable_domain(ha) == _registrable_domain(hb)


def strip_sensitive_headers(headers: Optional[dict[str, str]]) -> dict[str, str]:
    if not headers:
        return {}
    return {k: v for k, v in headers.items() if k.lower() not in _SENSITIVE_HEADER_KEYS}


def redact_url_secrets(raw_url: str) -> str:
    """Masks sensitive query params (e.g. WeChat token=, api_key=) before logging."""
    try:
        parsed = urlparse(raw_url)
        if not parsed.query:
            return raw_url
        pairs = parse_qsl(parsed.query, keep_blank_values=True)
        redacted = [
            (k, "***" if k.lower() in _SECRET_QUERY_KEYS else v)
            for k, v in pairs
        ]
        return urlunparse(parsed._replace(query=urlencode(redacted)))
    except Exception:
        return raw_url


def safe_yaml_load(raw_yaml: str, *, max_bytes: int = 262_144) -> Any:
    """Loads YAML using fast CSafeLoader with byte-size and alias-bomb protection."""
    if not raw_yaml or not raw_yaml.strip():
        return {}
    if len(raw_yaml.encode("utf-8", errors="ignore")) > max_bytes:
        raise ValueError("recipe YAML exceeds maximum allowed size (256KB)")
    # Reject YAML alias bombs (excessive anchors/aliases)
    if raw_yaml.count("&") > 20 and raw_yaml.count("*") > 40:
        raise ValueError("recipe YAML contains suspicious alias expansion density")
    return yaml.load(raw_yaml, Loader=_YAML_LOADER)


def is_safe_http_url(val: str) -> bool:
    cleaned = _CTRL_SPACE_RE.sub("", val or "")
    if not cleaned:
        return False
    if _DANGEROUS_URL_RE.match(cleaned):
        return False
    low = cleaned.lower()
    return low.startswith(("http://", "https://", "mailto:", "#", "/"))


def is_placeholder_image_url(val: str) -> bool:
    """Returns True for data:/blob: URIs, empty/invalid URLs, and lazy-load placeholder/skeleton image URLs."""
    raw = _CTRL_SPACE_RE.sub("", val or "").strip()
    if not raw or raw == "#":
        return True
    low = raw.lower()
    if low.startswith(("javascript:", "vbscript:", "data:", "blob:", "about:", "mailto:", "tel:")):
        return True
    try:
        parsed = urlparse(low)
        path = parsed.path or low
    except Exception:
        path = low
    if _PLACEHOLDER_PATH_RE.search(path):
        return True
    if _PLACEHOLDER_BASENAME_RE.search(path):
        return True
    return False


def _prune_empty_media_parents(parent: Optional[Tag]) -> None:
    cur = parent
    for _ in range(3):
        if not isinstance(cur, Tag) or cur.parent is None:
            break
        tname = (cur.name or "").lower()
        if tname not in ("picture", "figure", "a", "p", "span"):
            break
        if cur.find(["img", "video", "audio", "iframe", "table", "pre", "code", "hr"]):
            break
        if cur.get_text(" ", strip=True):
            break
        nxt = cur.parent
        cur.decompose()
        cur = nxt


def strip_bad_images_from_html(raw_html: str, bad_urls: Optional[set[str]] = None) -> str:
    """Removes broken/placeholder <img> tags and collapses now-empty <figure>/<picture>/<p> wrappers."""
    if not raw_html or "<img" not in raw_html.lower():
        return raw_html
    norm_bad = {(u or "").strip().rstrip("/") for u in (bad_urls or set()) if u}
    soup = BeautifulSoup(raw_html, "lxml")
    changed = False
    for img in list(soup.find_all("img")):
        if not isinstance(img, Tag) or img.parent is None:
            continue
        src = str(img.get("src") or "").strip()
        if not src or is_placeholder_image_url(src) or src.rstrip("/") in norm_bad:
            parent = img.parent
            img.decompose()
            _prune_empty_media_parents(parent)
            changed = True
    if not changed:
        return raw_html
    body = soup.body
    if body is not None:
        return body.decode_contents().strip()
    return str(soup).strip()


def sanitize_article_html(raw_html: str, base_url: str = "") -> str:
    """Strict allowlist HTML sanitizer for full-text & social article bodies."""
    if not raw_html or not raw_html.strip():
        return ""
    soup = BeautifulSoup(raw_html, "lxml")
    for cmt in soup.find_all(string=lambda t: isinstance(t, Comment)):
        cmt.extract()

    for tag in list(soup.find_all(True)):
        if not isinstance(tag, Tag) or tag.parent is None or tag.attrs is None:
            continue
        tname = (tag.name or "").lower()
        if tname in ("html", "body", "head"):
            continue
        if tname in _DROP_SUBTREE_TAGS:
            tag.decompose()
            continue
        if tname not in _ALLOWED_ARTICLE_TAGS:
            tag.unwrap()
            continue
        # Promote real lazy-load image URL before stripping non-allowlisted data-* attrs
        if tname == "img":
            cur_src = str(tag.get("src") or "").strip()
            if not cur_src or is_placeholder_image_url(cur_src):
                for la in _LAZY_FALLBACK_ATTRS:
                    lv = str(tag.get(la) or "").strip()
                    if lv and not is_placeholder_image_url(lv):
                        tag["src"] = lv
                        break
        allowed_attrs = _ALLOWED_TAG_ATTRS.get(tname, set())
        for attr in list(tag.attrs.keys()):
            low_a = attr.lower()
            if low_a.startswith("on") or low_a not in allowed_attrs:
                del tag.attrs[attr]
                continue
            val = tag.attrs.get(attr)
            if low_a == "class":
                # Keep only our own bilingual translation marker class
                cls_list = val if isinstance(val, list) else str(val).split()
                kept_cls = [c for c in cls_list if c == "rssbar-tr-bi"]
                if kept_cls:
                    tag["class"] = kept_cls
                else:
                    del tag.attrs[attr]
                continue
            if low_a in ("href", "src", "poster") and isinstance(val, str):
                s = val.strip()
                norm = _CTRL_SPACE_RE.sub("", s)
                if not norm or _DANGEROUS_URL_RE.match(norm):
                    del tag.attrs[attr]
                    continue
                if base_url and not norm.lower().startswith(("http://", "https://", "mailto:", "#")):
                    s = urljoin(base_url, s)
                if not is_safe_http_url(s):
                    del tag.attrs[attr]
                else:
                    tag[attr] = s
        if tname == "a" and tag.get("href"):
            tag["rel"] = "noopener noreferrer"
            tag["target"] = "_blank"
        elif tname == "img":
            final_src = str(tag.get("src") or "").strip()
            if not final_src or is_placeholder_image_url(final_src):
                parent = tag.parent
                tag.decompose()
                _prune_empty_media_parents(parent)
                continue
            tag["referrerpolicy"] = "no-referrer"

    body = soup.body
    if body is not None:
        return body.decode_contents().strip()
    return str(soup).strip()
