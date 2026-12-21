from __future__ import annotations

import asyncio
from collections import OrderedDict
import inspect
import json
import logging
import re
from dataclasses import dataclass, field
from typing import Any, Optional
from urllib.parse import urljoin

import httpx

from app.netutil import (
    redact_url_secrets,
    same_origin,
    strip_sensitive_headers,
    validate_public_http_url,
)

logger = logging.getLogger("rssbar.fetcher.tls")

MAX_RESPONSE_BYTES = 5 * 1024 * 1024  # 5MB hard streaming cap to prevent 1C1G VPS OOM
MAX_REDIRECT_HOPS = 5
_BLOCKED_BINARY_PREFIXES = ("video/", "audio/", "image/", "font/")
_BLOCKED_BINARY_TYPES = {"application/octet-stream", "application/pdf", "application/zip", "application/x-tar"}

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
    - Uses per-loop asyncio.Lock so concurrent requests never race or close active sessions.
    - Enforces follow_redirects=False so every redirect hop is SSRF-checked and cross-origin cookies stripped.
    - Clears httpx CookieJar after use and requires discard_cookies=True for pooled curl_cffi sessions.
    """

    def __init__(self, max_sessions: int = 8):
        self._max = max_sessions
        self._curl: OrderedDict[tuple[int, str, str], tuple[asyncio.AbstractEventLoop, Any]] = OrderedDict()
        self._httpx: OrderedDict[tuple[int, str], tuple[asyncio.AbstractEventLoop, httpx.AsyncClient]] = OrderedDict()
        self._locks: dict[int, asyncio.Lock] = {}

    def _get_lock(self, loop: asyncio.AbstractEventLoop) -> asyncio.Lock:
        lid = id(loop)
        lock = self._locks.get(lid)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[lid] = lock
        return lock

    def _evict_dead_loops(self) -> None:
        for key in [k for k, (lp, _) in self._curl.items() if lp.is_closed()]:
            self._curl.pop(key, None)
        for key in [k for k, (lp, _) in self._httpx.items() if lp.is_closed()]:
            self._httpx.pop(key, None)

    def _schedule_deferred_close(self, loop: asyncio.AbstractEventLoop, obj: Any, method_name: str) -> None:
        if loop.is_closed():
            return

        async def _close_later() -> None:
            await asyncio.sleep(30.0)
            try:
                await getattr(obj, method_name)()
            except Exception:
                pass

        try:
            loop.create_task(_close_later())
        except Exception:
            pass

    async def get_curl(self, profile: str, proxy_url: str) -> Any:
        loop = asyncio.get_running_loop()
        async with self._get_lock(loop):
            self._evict_dead_loops()
            key = (id(loop), profile, proxy_url)
            hit = self._curl.get(key)
            if hit is not None:
                self._curl.move_to_end(key)
                return hit[1]
            while len(self._curl) >= self._max:
                _, (old_lp, old_sess) = self._curl.popitem(last=False)
                self._schedule_deferred_close(old_lp, old_sess, "close")
            kwargs: dict[str, Any] = {"impersonate": profile, "max_clients": 32}
            if proxy_url:
                kwargs["proxies"] = {"http": proxy_url, "https": proxy_url}
            sess = CurlAsyncSession(**kwargs)
            self._curl[key] = (loop, sess)
            return sess

    async def get_httpx(self, proxy_url: str) -> httpx.AsyncClient:
        loop = asyncio.get_running_loop()
        async with self._get_lock(loop):
            self._evict_dead_loops()
            key = (id(loop), proxy_url)
            hit = self._httpx.get(key)
            if hit is not None:
                self._httpx.move_to_end(key)
                return hit[1]
            while len(self._httpx) >= self._max:
                _, (old_lp, old_cli) = self._httpx.popitem(last=False)
                self._schedule_deferred_close(old_lp, old_cli, "aclose")
            kwargs: dict[str, Any] = {
                "follow_redirects": False,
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


_LENIENT_SINGLE_BYTE = {"latin-1", "latin1", "iso-8859-1", "iso8859-1", "ascii", "us-ascii", "cp1252", "windows-1252"}


def _is_lenient_single_byte(enc: str) -> bool:
    return (enc or "").strip().lower().replace("_", "-") in _LENIENT_SINGLE_BYTE


def _is_valid_utf8_with_multibyte(raw: bytes) -> bool:
    """True when raw contains non-ASCII bytes that form valid UTF-8 (a strong signal of a mislabeled charset)."""
    if raw.isascii():
        return False
    try:
        raw.decode("utf-8")
        return True
    except UnicodeDecodeError:
        return False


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
        if _is_lenient_single_byte(enc) and _is_valid_utf8_with_multibyte(raw):
            # latin-1/ascii can decode ANY byte string, so a mislabeled UTF-8 page would silently become mojibake.
            return raw.decode("utf-8")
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
            if _is_lenient_single_byte(enc) and _is_valid_utf8_with_multibyte(raw):
                return raw.decode("utf-8")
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


def _check_response_headers_safe(resp_headers: dict[str, str], target_url: str) -> None:
    lower = {k.lower(): v for k, v in resp_headers.items()}
    cl_raw = (lower.get("content-length") or "").strip()
    if cl_raw.isdigit() and int(cl_raw) > MAX_RESPONSE_BYTES:
        raise ValueError(f"upstream response exceeds {MAX_RESPONSE_BYTES // (1024 * 1024)}MB limit")
    ct = (lower.get("content-type") or "").split(";", 1)[0].strip().lower()
    if ct:
        if any(ct.startswith(p) for p in _BLOCKED_BINARY_PREFIXES) or ct in _BLOCKED_BINARY_TYPES:
            if not target_url.lower().endswith(".xml.gz"):
                raise ValueError(f"unsupported binary content-type: {ct}")


async def _fetch_curl_with_safe_redirects(
    url: str,
    *,
    prof: str,
    req_headers: dict[str, str],
    proxy_url: str,
    timeout: float,
) -> tuple[str, int, dict[str, str], bytes]:
    cur_url = url
    cur_headers = dict(req_headers)
    for hop in range(MAX_REDIRECT_HOPS + 1):
        await validate_public_http_url(cur_url)
        if _CURL_SUPPORTS_DISCARD_COOKIES:
            session = await _HTTP_POOL.get_curl(prof, proxy_url)
            resp = await session.get(
                cur_url,
                headers=cur_headers,
                timeout=timeout,
                allow_redirects=False,
                discard_cookies=True,
                stream=True,
            )
            try:
                status = int(resp.status_code)
                resp_headers = dict(resp.headers)
                if status in (301, 302, 303, 307, 308):
                    loc = resp.headers.get("location") or resp.headers.get("Location") or ""
                    if loc and hop < MAX_REDIRECT_HOPS:
                        next_url = urljoin(cur_url, loc.strip())
                        if not same_origin(cur_url, next_url):
                            cur_headers = strip_sensitive_headers(cur_headers)
                        cur_url = next_url
                        continue
                _check_response_headers_safe(resp_headers, cur_url)
                chunks: list[bytes] = []
                total = 0
                async for chunk in resp.aiter_content():
                    if not chunk:
                        continue
                    total += len(chunk)
                    if total > MAX_RESPONSE_BYTES:
                        raise ValueError(f"upstream response exceeds {MAX_RESPONSE_BYTES // (1024 * 1024)}MB limit")
                    chunks.append(chunk)
                return str(resp.url or cur_url), status, resp_headers, b"".join(chunks)
            finally:
                try:
                    await resp.aclose()
                except Exception:
                    pass
        else:
            proxies = {"http": proxy_url, "https": proxy_url} if proxy_url else None
            async with CurlAsyncSession(impersonate=prof) as session:
                resp = await session.get(
                    cur_url,
                    headers=cur_headers,
                    proxies=proxies,
                    timeout=timeout,
                    allow_redirects=False,
                    stream=True,
                )
                try:
                    status = int(resp.status_code)
                    resp_headers = dict(resp.headers)
                    if status in (301, 302, 303, 307, 308):
                        loc = resp.headers.get("location") or resp.headers.get("Location") or ""
                        if loc and hop < MAX_REDIRECT_HOPS:
                            next_url = urljoin(cur_url, loc.strip())
                            if not same_origin(cur_url, next_url):
                                cur_headers = strip_sensitive_headers(cur_headers)
                            cur_url = next_url
                            continue
                    _check_response_headers_safe(resp_headers, cur_url)
                    chunks = []
                    total = 0
                    async for chunk in resp.aiter_content():
                        if not chunk:
                            continue
                        total += len(chunk)
                        if total > MAX_RESPONSE_BYTES:
                            raise ValueError(f"upstream response exceeds {MAX_RESPONSE_BYTES // (1024 * 1024)}MB limit")
                        chunks.append(chunk)
                    return str(resp.url or cur_url), status, resp_headers, b"".join(chunks)
                finally:
                    try:
                        await resp.aclose()
                    except Exception:
                        pass
    raise ValueError(f"stopped after {MAX_REDIRECT_HOPS} redirects")


async def _fetch_httpx_with_safe_redirects(
    url: str,
    *,
    req_headers: dict[str, str],
    proxy_url: str,
    timeout: float,
) -> tuple[str, int, dict[str, str], bytes]:
    client = await _HTTP_POOL.get_httpx(proxy_url)
    cur_url = url
    cur_headers = dict(req_headers)
    for hop in range(MAX_REDIRECT_HOPS + 1):
        await validate_public_http_url(cur_url)
        async with client.stream("GET", cur_url, headers=cur_headers, timeout=timeout) as resp:
            status = int(resp.status_code)
            resp_headers = dict(resp.headers)
            if status in (301, 302, 303, 307, 308):
                loc = resp.headers.get("location") or ""
                if loc and hop < MAX_REDIRECT_HOPS:
                    next_url = urljoin(cur_url, loc.strip())
                    if not same_origin(cur_url, next_url):
                        cur_headers = strip_sensitive_headers(cur_headers)
                    cur_url = next_url
                    continue
            _check_response_headers_safe(resp_headers, cur_url)
            chunks: list[bytes] = []
            total = 0
            async for chunk in resp.aiter_bytes():
                if not chunk:
                    continue
                total += len(chunk)
                if total > MAX_RESPONSE_BYTES:
                    raise ValueError(f"upstream response exceeds {MAX_RESPONSE_BYTES // (1024 * 1024)}MB limit")
                chunks.append(chunk)
            final_u = str(resp.url or cur_url)
        # Ensure pooled httpx client NEVER retains cookies across unrelated requests.
        try:
            client.cookies.clear()
        except Exception:
            pass
        return final_u, status, resp_headers, b"".join(chunks)
    raise ValueError(f"stopped after {MAX_REDIRECT_HOPS} redirects")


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
    max_attempts: int = 3,
) -> FetchedPage:
    """
    L1 Browser TLS/HTTP2 fingerprint impersonation fetcher with:
    - SSRF validation on initial URL & every redirect hop + cross-origin Cookie/Auth stripping
    - Streaming 5MB hard response cap + binary MIME rejection (1C1G OOM safety)
    - Up to 2 automatic retries on transient network resets & 429/502/503/504 (zero 6x amplification)
    - Smart raw-bytes charset decoding offloaded off the event loop for large responses
    """
    await validate_public_http_url(url)

    req_headers = dict(DEFAULT_HEADERS)
    if headers:
        req_headers.update(headers)
    if cookies:
        req_headers["Cookie"] = cookies
    if etag:
        req_headers["If-None-Match"] = etag
    if last_modified:
        req_headers["If-Modified-Since"] = last_modified

    max_attempts = max(1, int(max_attempts or 1))
    curl_failed_hard = False
    # Hard wall-clock budget for the WHOLE call (all retries, redirect hops, and the httpx fallback) so a
    # black-holed upstream costs ~1.5x `timeout` instead of 3 full curl attempts + httpx (> 4x timeout).
    loop = asyncio.get_running_loop()
    hard_deadline = loop.time() + max(timeout * 1.5, timeout + 2.0)

    def _remaining() -> float:
        return hard_deadline - loop.time()

    if HAS_CURL_CFFI and CurlAsyncSession is not None:
        profiles = [tls_profile or "chrome124", "safari17_0", "chrome124"]
        last_page: Optional[FetchedPage] = None

        for attempt in range(1, max_attempts + 1):
            prof = profiles[min(attempt - 1, len(profiles) - 1)]
            rem = _remaining()
            if rem < 1.0:
                if last_page is not None:
                    return last_page
                curl_failed_hard = True
                break
            try:
                final_u, status_code, resp_headers, raw_bytes = await asyncio.wait_for(
                    _fetch_curl_with_safe_redirects(
                        url,
                        prof=prof,
                        req_headers=req_headers,
                        proxy_url=proxy_url,
                        timeout=min(timeout, rem),
                    ),
                    timeout=rem,
                )
                ct = {k.lower(): v for k, v in resp_headers.items()}.get("content-type", "")
                if len(raw_bytes) > 65536:
                    text = await asyncio.to_thread(decode_response_bytes, raw_bytes, ct)
                else:
                    text = decode_response_bytes(raw_bytes, ct)
                page = _build_page(
                    req_url=url,
                    final_url=final_u,
                    status_code=status_code,
                    resp_headers=resp_headers,
                    text=text,
                    level_used="L1",
                )
                last_page = page
                if page.status_code not in TRANSIENT_STATUSES:
                    return page
                if attempt < max_attempts:
                    delay = _retry_delay_from_headers(resp_headers, attempt)
                    if delay is None or delay > _remaining() - 1.0:
                        return page
                    await asyncio.sleep(delay)
            except ValueError:
                # SSRF block, size cap, or disallowed MIME: fail immediately without retrying!
                raise
            except Exception as exc:
                logger.warning(
                    "curl_cffi attempt %d/%d failed for %s (%s)",
                    attempt, max_attempts, redact_url_secrets(url), exc or type(exc).__name__,
                )
                if attempt < max_attempts and _remaining() > 1.6 + 0.6 * attempt:
                    await asyncio.sleep(0.6 * attempt)
                elif last_page is not None:
                    return last_page
                else:
                    curl_failed_hard = True

        if last_page is not None:
            return last_page

    # Fallback: pooled httpx AsyncClient (single attempt if curl_cffi already retried, else up to max_attempts).
    httpx_headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        **req_headers,
    }
    httpx_attempts = 1 if curl_failed_hard else max_attempts
    for attempt in range(1, httpx_attempts + 1):
        rem = _remaining()
        if rem < 1.0:
            raise TimeoutError(f"L1 fetch timeout: {timeout:.0f}s budget exhausted for {redact_url_secrets(url)}")
        try:
            final_u, status_code, resp_headers, raw_bytes = await asyncio.wait_for(
                _fetch_httpx_with_safe_redirects(
                    url,
                    req_headers=httpx_headers,
                    proxy_url=proxy_url,
                    timeout=min(timeout, rem),
                ),
                timeout=rem,
            )
            ct = {k.lower(): v for k, v in resp_headers.items()}.get("content-type", "")
            if len(raw_bytes) > 65536:
                text = await asyncio.to_thread(decode_response_bytes, raw_bytes, ct)
            else:
                text = decode_response_bytes(raw_bytes, ct)
            page = _build_page(
                req_url=url,
                final_url=final_u,
                status_code=status_code,
                resp_headers=resp_headers,
                text=text,
                level_used="L1",
            )
            if page.status_code not in TRANSIENT_STATUSES or attempt == httpx_attempts:
                return page
            delay = _retry_delay_from_headers(resp_headers, attempt)
            if delay is None or delay > _remaining() - 1.0:
                return page
            await asyncio.sleep(delay)
        except ValueError:
            raise
        except asyncio.TimeoutError as exc:
            if attempt == httpx_attempts or _remaining() < 1.0:
                raise TimeoutError(f"L1 fetch timeout after {timeout:.0f}s for {redact_url_secrets(url)}") from exc
        except Exception:
            if attempt == httpx_attempts or _remaining() < 1.6 + 0.6 * attempt:
                raise
            await asyncio.sleep(0.6 * attempt)

    raise RuntimeError(f"L1 fetch exhausted retries for {redact_url_secrets(url)}")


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
