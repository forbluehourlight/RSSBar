from __future__ import annotations

import asyncio
from collections import OrderedDict
import inspect
import json
import logging
import re
from dataclasses import dataclass, field
from typing import Any, Optional

import httpx

logger = logging.getLogger("rssbar.fetcher.tls")

try:
    from curl_cffi.requests import AsyncSession as CurlAsyncSession

    HAS_CURL_CFFI = True
    _CURL_SUPPORTS_DISCARD_COOKIES = "discard_cookies" in inspect.signature(CurlAsyncSession.request).parameters
except Exception:
    CurlAsyncSession = None  # type: ignore
    HAS_CURL_CFFI = False
    _CURL_SUPPORTS_DISCARD_COOKIES = False


class _SessionPool:
    """
    Bounded LRU pool of persistent curl_cffi & httpx sessions keyed by (loop_id, profile, proxy).
    Enables HTTP/2 multiplexing, TCP keep-alive, and TLS 1.3 session resumption across fetches
    while staying tiny in RAM (max 8 pooled sessions) and isolating cookies via discard_cookies=True.
    """

    def __init__(self, max_sessions: int = 8):
        self._max = max_sessions
        self._curl: OrderedDict[tuple[int, str, str], tuple[asyncio.AbstractEventLoop, Any]] = OrderedDict()
        self._httpx: OrderedDict[tuple[int, str], tuple[asyncio.AbstractEventLoop, httpx.AsyncClient]] = OrderedDict()

    def _evict_dead_loops(self) -> None:
        for key in [k for k, (lp, _) in self._curl.items() if lp.is_closed()]:
            self._curl.pop(key, None)
        for key in [k for k, (lp, _) in self._httpx.items() if lp.is_closed()]:
            self._httpx.pop(key, None)

    async def get_curl(self, profile: str, proxy_url: str) -> Any:
        self._evict_dead_loops()
        loop = asyncio.get_running_loop()
        key = (id(loop), profile, proxy_url)
        hit = self._curl.get(key)
        if hit is not None:
            self._curl.move_to_end(key)
            return hit[1]
        while len(self._curl) >= self._max:
            _, (_, old_sess) = self._curl.popitem(last=False)
            try:
                await old_sess.close()
            except Exception:
                pass
        kwargs: dict[str, Any] = {"impersonate": profile, "max_clients": 32}
        if proxy_url:
            kwargs["proxies"] = {"http": proxy_url, "https": proxy_url}
        sess = CurlAsyncSession(**kwargs)
        self._curl[key] = (loop, sess)
        return sess

    async def get_httpx(self, proxy_url: str) -> httpx.AsyncClient:
        self._evict_dead_loops()
        loop = asyncio.get_running_loop()
        key = (id(loop), proxy_url)
        hit = self._httpx.get(key)
        if hit is not None:
            self._httpx.move_to_end(key)
            return hit[1]
        while len(self._httpx) >= self._max:
            _, (_, old_cli) = self._httpx.popitem(last=False)
            try:
                await old_cli.aclose()
            except Exception:
                pass
        kwargs: dict[str, Any] = {
            "follow_redirects": True,
            "limits": httpx.Limits(max_connections=64, max_keepalive_connections=32, keepalive_expiry=60.0),
        }
        if proxy_url:
            kwargs["proxy"] = proxy_url
        cli = httpx.AsyncClient(**kwargs)
        self._httpx[key] = (loop, cli)
        return cli

    async def close_all(self) -> None:
        for _, (lp, sess) in list(self._curl.items()):
            if not lp.is_closed():
                try:
                    await sess.close()
                except Exception:
                    pass
        self._curl.clear()
        for _, (lp, cli) in list(self._httpx.items()):
            if not lp.is_closed():
                try:
                    await cli.aclose()
                except Exception:
                    pass
        self._httpx.clear()


_HTTP_POOL = _SessionPool(max_sessions=8)


async def close_http_pools() -> None:
    """Gracefully closes all pooled HTTP/TLS connections (called on worker shutdown)."""
    await _HTTP_POOL.close_all()


def build_prefetched_page(
    *,
    req_url: str,
    final_url: str,
    content_type: str,
    html: str,
    level_used: str = "L1",
) -> FetchedPage:
    """Builds a FetchedPage from HTML already downloaded by Go L0 to eliminate double downloads."""
    return _build_page(
        req_url=req_url,
        final_url=final_url or req_url,
        status_code=200,
        resp_headers={"content-type": content_type or "text/html; charset=utf-8"},
        text=html,
        level_used=level_used,
    )

try:
    from charset_normalizer import from_bytes as detect_charset_from_bytes
except Exception:
    detect_charset_from_bytes = None  # type: ignore

DEFAULT_HEADERS = {
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7",
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cache-Control": "no-cache",
    "Upgrade-Insecure-Requests": "1",
}

TRANSIENT_STATUSES = {429, 502, 503, 504}
CT_CHARSET_RE = re.compile(r"charset\s*=\s*['\"]?([A-Za-z0-9._-]+)", re.I)
META_CHARSET_RE = re.compile(rb"""<meta[^>]+charset\s*=\s*['"]?\s*([A-Za-z0-9._-]+)""", re.I)
XML_ENC_RE = re.compile(rb"""<\?xml[^>]+encoding\s*=\s*['"]([A-Za-z0-9._-]+)['"]""", re.I)

WAF_SIGNATURES = (
    "just a moment...",
    "checking your browser before accessing",
    "enable javascript and cookies to continue",
    "attention required! | cloudflare",
    "cf-browser-verification",
    "cf-turnstile",
    "/cdn-cgi/challenge-platform",
    "__waf_verification_challenge",
    "_waf_verification_proof",
    "acw_sc__v2",
    "__jsl_clearance",
    "ddos-guard",
    "datadome",
    "px-captcha",
)


@dataclass
class FetchedPage:
    url: str
    final_url: str
    status_code: int
    level_used: str = "L1"
    not_modified: bool = False
    content_type: str = ""
    etag: str = ""
    last_modified: str = ""
    html: str = ""
    json_data: Any = None
    xhr_payloads: list[dict[str, Any]] = field(default_factory=list)
    blocked_reason: str = ""
    needs_js: bool = False


def decode_response_bytes(raw: bytes, content_type: str = "") -> str:
    """
    Accurately decodes raw HTTP bytes into UTF-8 text without mojibake:
    1. Content-Type header charset (if valid)
    2. HTML <meta charset=...> / XML <?xml encoding=...>
    3. UTF-8 strict check (fastest path for 90%+ modern sites)
    4. charset_normalizer statistical detection (handles GBK/GB18030/Big5/Shift-JIS without headers)
    """
    if not raw:
        return ""
    # Strip UTF-8 BOM if present
    if raw.startswith(b"\xef\xbb\xbf"):
        return raw[3:].decode("utf-8", errors="replace")

    # 1. Explicit Content-Type charset
    m_ct = CT_CHARSET_RE.search(content_type or "")
    if m_ct:
        enc = _normalize_encoding_name(m_ct.group(1))
        try:
            return raw.decode(enc)
        except Exception:
            pass

    # 2. Embedded <meta charset=...> or <?xml encoding=...> in the first 4KB
    head = raw[:4096]
    for pat in (XML_ENC_RE, META_CHARSET_RE):
        m = pat.search(head)
        if m:
            enc = _normalize_encoding_name(m.group(1).decode("ascii", errors="ignore"))
            try:
                return raw.decode(enc)
            except Exception:
                pass

    # 3. Fast strict UTF-8 path
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        pass

    # 4. Statistical charset detection (GB18030 / GBK / Big5 / ISO-8859-1 / Windows-1252)
    if detect_charset_from_bytes is not None:
        try:
            best = detect_charset_from_bytes(raw[:65536]).best()
            if best and best.encoding:
                return raw.decode(_normalize_encoding_name(best.encoding), errors="replace")
        except Exception:
            pass

    return raw.decode("utf-8", errors="replace")


def _normalize_encoding_name(name: str) -> str:
    low = name.strip().lower()
    if low in {"gb2312", "gbk", "gb_2312-80", "x-gbk"}:
        return "gb18030"  # superset of GBK & GB2312, avoids missing newer CJK chars
    return low or "utf-8"


def detect_block_or_spa(status_code: int, headers: dict[str, str], body: str) -> tuple[str, bool]:
    """Classify whether an L1 response hit a WAF/bot wall or returned an empty CSR shell."""
    lower_headers = {k.lower(): v for k, v in headers.items()}
    if lower_headers.get("cf-mitigated") == "challenge":
        return "cloudflare_challenge", True
    if status_code in (403, 429, 503):
        sample = body[:6000].lower()
        for sig in WAF_SIGNATURES:
            if sig in sample:
                return f"waf_{status_code}:{sig}", True
        return f"http_{status_code}", False

    sample = body[:8000].lower()
    for sig in WAF_SIGNATURES:
        if sig in sample:
            return f"waf_interstitial:{sig}", True

    if len(body) < 12000 and ('id="root"' in sample or 'id="app"' in sample or 'id="__next"' in sample):
        if "__next_data__" not in sample and "__nuxt__" not in sample and "application/ld+json" not in sample:
            stripped = "".join(c for c in body if c not in "\r\n\t")
            if stripped.count("<a ") < 4 and stripped.count("<article") == 0:
                return "", True

    return "", False


def _retry_delay_from_headers(headers: dict[str, str], attempt: int) -> Optional[float]:
    lower = {k.lower(): v for k, v in headers.items()}
    ra = (lower.get("retry-after") or "").strip()
    if ra.isdigit():
        secs = int(ra)
        if secs > 4:
            return None  # don't stall worker; let Scheduler back off
        return float(max(1, secs))
    return 0.6 * attempt


async def fetch_l1_tls(
    url: str,
    *,
    tls_profile: str = "chrome124",
    headers: Optional[dict[str, str]] = None,
    cookies: str = "",
    etag: str = "",
    last_modified: str = "",
    proxy_url: str = "",
    timeout: float = 20.0,
) -> FetchedPage:
    """
    L1 Browser TLS/HTTP2 fingerprint impersonation fetcher with:
    - Up to 2 automatic retries on transient network resets & 429/502/503/504
    - Retry-After respect
    - Smart raw-bytes charset decoding (UTF-8 / GB18030 / Big5 / ISO-8859-1)
    - Graceful fallback to httpx if curl_cffi fails
    """
    req_headers = dict(DEFAULT_HEADERS)
    if headers:
        req_headers.update(headers)
    if cookies:
        req_headers["Cookie"] = cookies
    if etag:
        req_headers["If-None-Match"] = etag
    if last_modified:
        req_headers["If-Modified-Since"] = last_modified

    max_attempts = 3

    if HAS_CURL_CFFI and CurlAsyncSession is not None:
        profiles = [tls_profile or "chrome124", "safari17_0", "chrome124"]
        last_page: Optional[FetchedPage] = None

        for attempt in range(1, max_attempts + 1):
            prof = profiles[min(attempt - 1, len(profiles) - 1)]
            try:
                use_pool = _CURL_SUPPORTS_DISCARD_COOKIES or not cookies
                if use_pool:
                    session = await _HTTP_POOL.get_curl(prof, proxy_url)
                    req_kw: dict[str, Any] = {
                        "headers": req_headers,
                        "timeout": timeout,
                        "allow_redirects": True,
                    }
                    if _CURL_SUPPORTS_DISCARD_COOKIES:
                        req_kw["discard_cookies"] = True
                    resp = await session.get(url, **req_kw)
                else:
                    proxies = {"http": proxy_url, "https": proxy_url} if proxy_url else None
                    async with CurlAsyncSession(impersonate=prof) as session:
                        resp = await session.get(
                            url,
                            headers=req_headers,
                            proxies=proxies,
                            timeout=timeout,
                            allow_redirects=True,
                        )
                resp_headers = dict(resp.headers)
                ct = {k.lower(): v for k, v in resp_headers.items()}.get("content-type", "")
                text = decode_response_bytes(resp.content, ct)
                page = _build_page(
                    req_url=url,
                    final_url=str(resp.url),
                    status_code=int(resp.status_code),
                    resp_headers=resp_headers,
                    text=text,
                    level_used="L1",
                )
                last_page = page
                if page.status_code not in TRANSIENT_STATUSES:
                    return page
                if attempt < max_attempts:
                    delay = _retry_delay_from_headers(resp_headers, attempt)
                    if delay is None:
                        return page
                    await asyncio.sleep(delay)
            except Exception as exc:
                logger.warning("curl_cffi attempt %d/%d failed for %s (%s)", attempt, max_attempts, url, exc)
                if attempt < max_attempts:
                    await asyncio.sleep(0.6 * attempt)
                elif last_page is not None:
                    return last_page

        if last_page is not None:
            return last_page

    # Fallback: pooled httpx AsyncClient with transient retry + smart bytes decoding.
    httpx_headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        **req_headers,
    }
    client = await _HTTP_POOL.get_httpx(proxy_url)
    for attempt in range(1, max_attempts + 1):
        try:
            resp = await client.get(url, headers=httpx_headers, timeout=timeout)
            resp_headers = dict(resp.headers)
            ct = resp.headers.get("content-type", "")
            text = decode_response_bytes(resp.content, ct)
            page = _build_page(
                req_url=url,
                final_url=str(resp.url),
                status_code=resp.status_code,
                resp_headers=resp_headers,
                text=text,
                level_used="L1",
            )
            if page.status_code not in TRANSIENT_STATUSES or attempt == max_attempts:
                return page
            delay = _retry_delay_from_headers(resp_headers, attempt)
            if delay is None:
                return page
            await asyncio.sleep(delay)
        except Exception:
            if attempt == max_attempts:
                raise
            await asyncio.sleep(0.6 * attempt)

    raise RuntimeError(f"L1 fetch exhausted retries for {url}")


def _build_page(
    *,
    req_url: str,
    final_url: str,
    status_code: int,
    resp_headers: dict[str, str],
    text: str,
    level_used: str,
) -> FetchedPage:
    lower_h = {k.lower(): v for k, v in resp_headers.items()}
    ct = lower_h.get("content-type", "")
    etag = lower_h.get("etag", "")
    last_mod = lower_h.get("last-modified", "")

    if status_code == 304:
        return FetchedPage(
            url=req_url,
            final_url=final_url,
            status_code=304,
            level_used=level_used,
            not_modified=True,
            etag=etag,
            last_modified=last_mod,
        )

    json_data = None
    if "application/json" in ct.lower() or text.lstrip().startswith(("{", "[")):
        try:
            json_data = json.loads(text)
        except Exception:
            json_data = None

    blocked, needs_js = detect_block_or_spa(status_code, resp_headers, text)
    return FetchedPage(
        url=req_url,
        final_url=final_url,
        status_code=status_code,
        level_used=level_used,
        content_type=ct,
        etag=etag,
        last_modified=last_mod,
        html=text,
        json_data=json_data,
        blocked_reason=blocked,
        needs_js=needs_js,
    )
