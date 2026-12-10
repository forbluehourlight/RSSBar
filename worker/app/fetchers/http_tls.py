from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Optional

import httpx

logger = logging.getLogger("rssbar.fetcher.tls")

try:
    from curl_cffi.requests import AsyncSession as CurlAsyncSession

    HAS_CURL_CFFI = True
except Exception:
    CurlAsyncSession = None  # type: ignore
    HAS_CURL_CFFI = False

DEFAULT_HEADERS = {
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7",
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cache-Control": "no-cache",
    "Upgrade-Insecure-Requests": "1",
}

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

    # Detect bare client-side SPA shell (e.g. empty <div id="root"></div> with almost no text).
    if len(body) < 12000 and ('id="root"' in sample or 'id="app"' in sample or 'id="__next"' in sample):
        if "__next_data__" not in sample and "__nuxt__" not in sample and "application/ld+json" not in sample:
            # Strip tags roughly to check visible text volume.
            stripped = "".join(c for c in body if c not in "\r\n\t")
            if stripped.count("<a ") < 4 and stripped.count("<article") == 0:
                return "", True

    return "", False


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
    L1 Browser TLS/HTTP2 fingerprint impersonation fetcher.
    Uses curl_cffi when available (spoofing Chrome/Safari/Firefox JA3/JA4/H2 handshakes),
    falling back gracefully to httpx HTTP/2.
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

    if HAS_CURL_CFFI and CurlAsyncSession is not None:
        proxies = {"http": proxy_url, "https": proxy_url} if proxy_url else None
        try:
            async with CurlAsyncSession(impersonate=tls_profile or "chrome124") as session:
                resp = await session.get(
                    url,
                    headers=req_headers,
                    proxies=proxies,
                    timeout=timeout,
                    allow_redirects=True,
                )
                return _build_page(
                    req_url=url,
                    final_url=str(resp.url),
                    status_code=int(resp.status_code),
                    resp_headers=dict(resp.headers),
                    text=resp.text,
                    level_used="L1",
                )
        except Exception as exc:
            logger.warning("curl_cffi fetch failed for %s (%s); falling back to httpx", url, exc)

    # Fallback: httpx with HTTP/2 and optional SOCKS/HTTP proxy.
    client_kwargs: dict[str, Any] = {
        "follow_redirects": True,
        "timeout": timeout,
        "headers": {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            **req_headers,
        },
    }
    if proxy_url:
        client_kwargs["proxy"] = proxy_url

    async with httpx.AsyncClient(**client_kwargs) as client:
        resp = await client.get(url)
        return _build_page(
            req_url=url,
            final_url=str(resp.url),
            status_code=resp.status_code,
            resp_headers=dict(resp.headers),
            text=resp.text,
            level_used="L1",
        )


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
        import json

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
