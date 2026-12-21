from __future__ import annotations

import asyncio
from collections import Counter, OrderedDict
from datetime import datetime, timezone
import hashlib
import html as html_lib
import json
import logging
import os
import re
import tempfile
import time
from typing import Any, Callable, Optional
from urllib.parse import quote, urlparse
import xml.etree.ElementTree as ET

from bs4 import BeautifulSoup
import httpx

from app.extractors.adaptive import _normalize_date
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.social.base import SocialFetchResult, normalize_x_trend_region

logger = logging.getLogger("rssbar.social.x_search")

_GNEWS_BATCHEXECUTE_URL = "https://news.google.com/_/DotsSplashUi/data/batchexecute"
_GNEWS_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
_STATUS_URL_RE = re.compile(r"https?://(?:www\.|mobile\.)?(?:x|twitter)\.com/([A-Za-z0-9_]+)/status/(\d+)")
_CJK_RE = re.compile(r"[\u4e00-\u9fff]")
_JA_KANA_RE = re.compile(r"[\u3040-\u30ff]")
_KO_HANGUL_RE = re.compile(r"[\uac00-\ud7af]")
_OR_OP_RE = re.compile(r"\s+OR\s+")
_GNEWS_ART_ID_RE = re.compile(r"/(?:rss/)?articles/([^?/#]+)")
_DATA_ID_RE = re.compile(r'data-n-a-id="([^"]+)"')
_DATA_TS_RE = re.compile(r'data-n-a-ts="(\d+)"')
_DATA_SG_RE = re.compile(r'data-n-a-sg="([^"]+)"')
_STATUS_ID_RE = re.compile(r"/status/(\d+)")
_TWITTER_EPOCH_MS = 1288834974657

# Bounded 7-day incremental decode cache: gnews_article_id -> (wall_ts, decoded_url)
# (also stores non-status URLs so profile links are never re-downloaded!).
_DECODE_CACHE: OrderedDict[str, tuple[float, str]] = OrderedDict()
_DECODE_CACHE_MAX = 2048
_DECODE_CACHE_TTL_SEC = 7 * 24 * 3600
_DECODE_CACHE_LOADED_PATH: str = ""
_DECODE_CACHE_DIRTY: bool = False

# Bounded age-adaptive hydrated item+metrics cache: tweet_id -> (mono_ts, ttl_sec, WorkerItem, metrics_dict)
_METRICS_CACHE: OrderedDict[str, tuple[float, float, WorkerItem, dict[str, int]]] = OrderedDict()
_METRICS_CACHE_MAX = 512
_METRICS_CACHE_TTL_FRESH_SEC = 600.0   # < 2h old: refresh quickly so viral tweets climb Top ranking
_METRICS_CACHE_TTL_MID_SEC = 1800.0    # 2h-24h old
_METRICS_CACHE_TTL_OLD_SEC = 6 * 3600  # > 24h old: settled engagement counts

normalize_trend_region = normalize_x_trend_region


def clear_x_search_caches() -> None:
    global _DECODE_CACHE_LOADED_PATH, _DECODE_CACHE_DIRTY
    _DECODE_CACHE.clear()
    _METRICS_CACHE.clear()
    _DECODE_CACHE_LOADED_PATH = ""
    _DECODE_CACHE_DIRTY = False


def get_decode_cache_size() -> int:
    _load_decode_cache_if_needed()
    return len(_DECODE_CACHE)


def _decode_cache_path() -> str:
    return os.getenv("X_GNEWS_CACHE_PATH", "").strip()


def _load_decode_cache_if_needed() -> None:
    global _DECODE_CACHE_LOADED_PATH
    path = _decode_cache_path()
    if not path or path == _DECODE_CACHE_LOADED_PATH:
        return
    _DECODE_CACHE_LOADED_PATH = path
    if not os.path.exists(path):
        return
    try:
        with open(path, "r", encoding="utf-8") as fh:
            raw = json.load(fh)
        if not isinstance(raw, dict):
            return
        now = time.time()
        valid: list[tuple[float, str, str]] = []
        for k, v in raw.items():
            if isinstance(k, str) and isinstance(v, list) and len(v) == 2:
                try:
                    ts, url = float(v[0]), str(v[1])
                except (TypeError, ValueError):
                    continue
                if now - ts <= _DECODE_CACHE_TTL_SEC:
                    valid.append((ts, k, url))
        # Sort oldest->newest so LRU eviction always drops truly oldest entries first.
        valid.sort(key=lambda row: row[0])
        for ts, k, url in valid[-_DECODE_CACHE_MAX:]:
            _DECODE_CACHE[k] = (ts, url)
    except Exception as exc:
        logger.debug("Skipping unreadable X GNews decode cache %s: %s", path, exc)


def _save_decode_cache_if_configured(*, force: bool = False) -> None:
    global _DECODE_CACHE_DIRTY
    path = _decode_cache_path()
    if not path or (not _DECODE_CACHE_DIRTY and not force):
        return
    try:
        parent = os.path.dirname(path) or "."
        os.makedirs(parent, exist_ok=True)
        now = time.time()
        payload = {k: [ts, u] for k, (ts, u) in _DECODE_CACHE.items() if now - ts <= _DECODE_CACHE_TTL_SEC}
        fd, tmp = tempfile.mkstemp(prefix=".gnews-cache-", dir=parent)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump(payload, fh, separators=(",", ":"))
            os.replace(tmp, path)
            _DECODE_CACHE_DIRTY = False
        except Exception:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise
    except Exception as exc:
        logger.debug("Could not persist X GNews decode cache %s: %s", path, exc)


def _get_decoded_cached(article_id: str) -> Optional[str]:
    _load_decode_cache_if_needed()
    hit = _DECODE_CACHE.get(article_id)
    if not hit:
        return None
    ts, url = hit
    if time.time() - ts > _DECODE_CACHE_TTL_SEC:
        _DECODE_CACHE.pop(article_id, None)
        return None
    _DECODE_CACHE.move_to_end(article_id)
    return url


def _set_decoded_cached(article_id: str, url: str) -> None:
    global _DECODE_CACHE_DIRTY
    if not article_id:
        return
    prev = _DECODE_CACHE.get(article_id)
    _DECODE_CACHE[article_id] = (time.time(), url)
    _DECODE_CACHE.move_to_end(article_id)
    if prev is None or prev[1] != url:
        _DECODE_CACHE_DIRTY = True
    while len(_DECODE_CACHE) > _DECODE_CACHE_MAX:
        _DECODE_CACHE.popitem(last=False)


def _is_x_url(raw_url: str) -> bool:
    host = (urlparse(raw_url or "").hostname or "").lower()
    return host in {"x.com", "www.x.com", "mobile.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"}


def _build_gnews_query(raw_query: str, window: str, lang: str) -> tuple[str, str, str, str]:
    q = (raw_query or "").strip()
    has_site = bool(re.search(r"(?:^|\s)site:", q, re.I))
    has_when = bool(re.search(r"(?:^|\s)when:", q, re.I))
    if not has_site:
        # Preserve operator precedence when user query contains standalone `OR`.
        body = f"({q})" if _OR_OP_RE.search(q) and not (q.startswith("(") and q.endswith(")")) else q
        q = f"site:x.com {body}"
    if window and not has_when:
        q = f"{q} when:{window}"
    eff_lang = (lang or "auto").strip().lower()
    if eff_lang == "ja" or (eff_lang == "auto" and bool(_JA_KANA_RE.search(q))):
        return q, "ja", "JP", "JP:ja"
    if eff_lang == "ko" or (eff_lang == "auto" and bool(_KO_HANGUL_RE.search(q))):
        return q, "ko", "KR", "KR:ko"
    if eff_lang == "zh" or (eff_lang == "auto" and bool(_CJK_RE.search(q))):
        return q, "zh-CN", "CN", "CN:zh-Hans"
    return q, "en-US", "US", "US:en"


def parse_gnews_x_rss(xml_text: str) -> list[dict[str, str]]:
    """Extracts candidate X items from Google News RSS XML (filtering strictly to x.com / twitter.com sources)."""
    if not xml_text or not xml_text.lstrip().startswith("<?xml"):
        return []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return []
    out: list[dict[str, str]] = []
    seen: set[str] = set()
    for it in root.findall(".//item"):
        src = it.find("source")
        src_url = (src.get("url") or "").strip() if src is not None else ""
        if not _is_x_url(src_url):
            continue
        link = (it.findtext("link") or "").strip()
        title = (it.findtext("title") or "").strip()
        pub_raw = (it.findtext("pubDate") or "").strip()
        if not link or not title:
            continue
        m_id = _GNEWS_ART_ID_RE.search(link)
        art_id = m_id.group(1) if m_id else hashlib.sha256(link.encode("utf-8", "ignore")).hexdigest()[:24]
        if art_id in seen:
            continue
        seen.add(art_id)
        # Strip trailing ` - X` suffix added by Google News.
        clean_title = re.sub(r"\s+-\s+X\s*$", "", title).strip()
        out.append(
            {
                "article_id": art_id,
                "link": link,
                "title": clean_title or title,
                "published_at": _normalize_date(pub_raw),
            }
        )
    return out


def _extract_gnews_token(html_text: str) -> Optional[tuple[str, int, str]]:
    """Order-independent lightweight extraction of Google News `data-n-a-*` RPC params (avoids heavy BS4 on 594 KB pages)."""
    if not html_text:
        return None
    mid = _DATA_ID_RE.search(html_text)
    mts = _DATA_TS_RE.search(html_text)
    msg = _DATA_SG_RE.search(html_text)
    if mid and mts and msg:
        try:
            return mid.group(1), int(mts.group(1)), msg.group(1)
        except ValueError:
            return None
    # Fallback DOM lookup only if markup changed unexpectedly.
    soup = BeautifulSoup(html_text, "lxml")
    el = soup.select_one("[data-n-a-sg][data-n-a-ts][data-n-a-id]")
    if not el:
        return None
    try:
        return str(el["data-n-a-id"]), int(str(el["data-n-a-ts"])), str(el["data-n-a-sg"])
    except (KeyError, ValueError):
        return None


def _build_fbv4je_req(aid: str, ts: int, sg: str, tag: str = "generic") -> list[Any]:
    return [
        "Fbv4je",
        json.dumps(
            [
                "garturlreq",
                [
                    ["X", "X", ["X", "X"], None, None, 1, 1, "US:en", None, 1, None, None, None, None, None, 0, 1],
                    "X",
                    "X",
                    1,
                    [1, 1, 1],
                    1,
                    1,
                    None,
                    0,
                    0,
                    None,
                    0,
                ],
                aid,
                int(ts),
                sg,
            ]
        ),
        None,
        tag,
    ]


def _parse_batchexecute_urls(body: str) -> dict[str, str]:
    """Defensively parses `garturlres` URLs keyed by RPC tag (`row[6]`)."""
    out: dict[str, str] = {}
    if not body or "garturlres" not in body:
        return out
    for line in body.splitlines():
        if "garturlres" not in line:
            continue
        try:
            outer = json.loads(line)
        except Exception:
            continue
        if not isinstance(outer, list):
            continue
        for row in outer:
            if not (isinstance(row, list) and len(row) >= 3 and row[0] == "wrb.fr" and isinstance(row[2], str)):
                continue
            try:
                inner = json.loads(row[2])
            except Exception:
                continue
            if isinstance(inner, list) and len(inner) >= 2 and isinstance(inner[1], str):
                tag = str(row[6]) if len(row) > 6 and row[6] is not None else "generic"
                out[tag] = inner[1].strip()
    return out


async def _decode_gnews_article_url(client: httpx.AsyncClient, article_id: str, article_url: str) -> str:
    """Decodes a single `news.google.com/rss/articles/...` link using the public Fbv4je RPC."""
    cached = _get_decoded_cached(article_id)
    if cached is not None:
        return cached
    parsed = urlparse(article_url)
    if parsed.scheme.lower() != "https" or (parsed.hostname or "").lower() != "news.google.com":
        return ""
    try:
        ap = await client.get(article_url, timeout=8.0, follow_redirects=True)
        if _is_x_url(str(ap.url)):
            real = str(ap.url)
            _set_decoded_cached(article_id, real)
            return real
        if ap.status_code >= 400 or not ap.text:
            return ""
        tok = _extract_gnews_token(ap.text)
        if not tok:
            return ""
        aid, ts, sg = tok
        payload = [[_build_fbv4je_req(aid, ts, sg, tag="generic")]]
        r = await client.post(
            _GNEWS_BATCHEXECUTE_URL,
            data={"f.req": json.dumps(payload)},
            headers={"Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"},
            timeout=8.0,
        )
        if r.status_code != 200:
            return ""
        decoded_map = _parse_batchexecute_urls(r.text)
        candidate = decoded_map.get("generic") or (next(iter(decoded_map.values()), "") if decoded_map else "")
        if not candidate:
            return ""
        if _is_x_url(candidate):
            _set_decoded_cached(article_id, candidate)
            return candidate
        # Cache non-X result as empty so it isn't re-fetched on the next poll.
        _set_decoded_cached(article_id, "")
        return ""
    except Exception as exc:
        logger.debug("GNews decode failed for %s: %s", article_id[:20], exc)
    return ""


async def _batch_decode_gnews_urls(
    client: httpx.AsyncClient,
    selected: list[dict[str, str]],
    *,
    skip_network: bool = False,
) -> tuple[list[str], bool]:
    """
    Two-phase incremental decoder:
      1. Concurrent article HTML token extraction (2-way to stay gentle on Google rate limits, early abort on 429)
      2. Batched `Fbv4je` `batchexecute` POSTs (up to 12 tokens per HTTP POST, ~0.15s per batch!)
    Returns `(decoded_urls, hit_rate_limit)`.
    """
    decoded_urls: list[str] = [""] * len(selected)
    pending: list[tuple[int, dict[str, str]]] = []
    for i, cand in enumerate(selected):
        cached = _get_decoded_cached(cand["article_id"])
        if cached is not None:
            decoded_urls[i] = cached
        else:
            pending.append((i, cand))
    if not pending or skip_network:
        return decoded_urls, False

    sem = asyncio.Semaphore(2)
    abort_429 = asyncio.Event()
    tokens: list[tuple[str, int, str, str, int, str]] = []  # (tag, idx, article_id, aid, ts, sg)

    async def fetch_token(idx: int, cand: dict[str, str]) -> None:
        if abort_429.is_set():
            return
        article_url = cand["link"]
        parsed = urlparse(article_url)
        if parsed.scheme.lower() != "https" or (parsed.hostname or "").lower() != "news.google.com":
            return
        async with sem:
            if abort_429.is_set():
                return
            try:
                ap = await client.get(article_url, timeout=7.0, follow_redirects=True)
                if ap.status_code == 429:
                    abort_429.set()
                    return
                if _is_x_url(str(ap.url)):
                    real = str(ap.url)
                    decoded_urls[idx] = real
                    _set_decoded_cached(cand["article_id"], real)
                    return
                if ap.status_code >= 400 or not ap.text:
                    return
                tok = _extract_gnews_token(ap.text)
                if tok:
                    aid, ts, sg = tok
                    tokens.append((str(idx), idx, cand["article_id"], aid, ts, sg))
            except Exception as exc:
                logger.debug("GNews token fetch failed for %s: %s", cand["article_id"][:20], exc)

    try:
        await asyncio.wait_for(
            asyncio.gather(*(fetch_token(i, c) for i, c in pending), return_exceptions=True),
            timeout=10.0,
        )
    except asyncio.TimeoutError:
        logger.debug("GNews token fetch deadline reached with %d/%d tokens", len(tokens), len(pending))

    # Phase 2: Batch `Fbv4je` POSTs in chunks of 12.
    chunk_size = 12
    for start in range(0, len(tokens), chunk_size):
        if abort_429.is_set():
            break
        chunk = tokens[start : start + chunk_size]
        payload = [[_build_fbv4je_req(aid, ts, sg, tag=tag) for tag, _i, _art, aid, ts, sg in chunk]]
        try:
            r = await client.post(
                _GNEWS_BATCHEXECUTE_URL,
                data={"f.req": json.dumps(payload)},
                headers={"Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"},
                timeout=6.0,
            )
            if r.status_code == 429:
                abort_429.set()
                break
            if r.status_code != 200:
                continue
            url_map = _parse_batchexecute_urls(r.text)
            for tag, idx, art_id, _aid, _ts, _sg in chunk:
                candidate = url_map.get(tag) or (url_map.get("generic") if len(chunk) == 1 else None)
                if not candidate:
                    continue
                if _is_x_url(candidate):
                    decoded_urls[idx] = candidate
                    _set_decoded_cached(art_id, candidate)
                else:
                    _set_decoded_cached(art_id, "")
        except Exception as exc:
            logger.debug("GNews batch RPC decode failed (chunk=%d): %s", len(chunk), exc)

    return decoded_urls, abort_429.is_set()


def _safe_int(val: Any) -> int:
    try:
        return max(0, int(val or 0))
    except (TypeError, ValueError):
        return 0


def _extract_metrics_fx(tw: dict[str, Any]) -> dict[str, int]:
    return {
        "likes": _safe_int(tw.get("likes")),
        "retweets": _safe_int(tw.get("reposts") or tw.get("retweets")),
        "replies": _safe_int(tw.get("replies")),
        "bookmarks": _safe_int(tw.get("bookmarks")),
        "views": _safe_int(tw.get("views")),
    }


def _extract_metrics_vx(data: dict[str, Any]) -> dict[str, int]:
    return {
        "likes": _safe_int(data.get("likes")),
        "retweets": _safe_int(data.get("retweets")),
        "replies": _safe_int(data.get("replies")),
        "bookmarks": 0,
        "views": 0,
    }


def _fmt_count(n: int) -> str:
    if n >= 1_000_000:
        return f"{n / 1_000_000:.1f}M"
    if n >= 1_000:
        return f"{n / 1_000:.1f}K"
    return str(n)


def compute_engagement_score(metrics: dict[str, int], published_iso: str, *, apply_decay: bool = False) -> float:
    base = (
        float(metrics.get("likes", 0))
        + 2.0 * float(metrics.get("retweets", 0))
        + 1.5 * float(metrics.get("bookmarks", 0))
        + 0.5 * float(metrics.get("replies", 0))
    )
    if not apply_decay or not published_iso:
        return base
    try:
        dt = datetime.fromisoformat(published_iso.replace("Z", "+00:00"))
        if not dt.tzinfo:
            dt = dt.replace(tzinfo=timezone.utc)
        hours = max(0.0, (datetime.now(timezone.utc) - dt).total_seconds() / 3600.0)
        return base / (((hours + 6.0) / 6.0) ** 0.35)
    except Exception:
        return base


def _snowflake_int(url: str) -> int:
    m = _STATUS_ID_RE.search(url or "")
    return int(m.group(1)) if m else 0


def _metrics_ttl_for_published(published_iso: str) -> float:
    if not published_iso:
        return _METRICS_CACHE_TTL_MID_SEC
    try:
        dt = datetime.fromisoformat(published_iso.replace("Z", "+00:00"))
        if not dt.tzinfo:
            dt = dt.replace(tzinfo=timezone.utc)
        age_hours = max(0.0, (datetime.now(timezone.utc) - dt).total_seconds() / 3600.0)
        if age_hours < 2.0:
            return _METRICS_CACHE_TTL_FRESH_SEC
        if age_hours < 24.0:
            return _METRICS_CACHE_TTL_MID_SEC
        return _METRICS_CACHE_TTL_OLD_SEC
    except Exception:
        return _METRICS_CACHE_TTL_MID_SEC


def _select_search_candidates(candidates: list[dict[str, str]], product: str, limit: int) -> list[dict[str, str]]:
    """
    Drops already-negative-cached non-X links before slicing so poll slots stay productive, then:
      - `latest`: sorts strictly by `published_at` DESC (GNews RSS defaults to relevance, which lags hours behind!)
      - `top`: mixes ~65% relevance order with ~35% newest items so viral fresh tweets aren't buried.
    """
    live: list[dict[str, str]] = []
    for c in candidates:
        cached = _get_decoded_cached(c["article_id"])
        if cached == "":
            continue
        if cached and not _STATUS_URL_RE.search(cached):
            continue
        live.append(c)
    if not live:
        return []
    if product == "latest":
        live.sort(key=lambda c: c.get("published_at") or "", reverse=True)
        return live[:limit]
    rel_quota = max(1, (limit * 2) // 3)
    picked: list[dict[str, str]] = []
    seen_ids: set[str] = set()
    for c in live[:rel_quota]:
        picked.append(c)
        seen_ids.add(c["article_id"])
    for c in sorted(live, key=lambda x: x.get("published_at") or "", reverse=True):
        if len(picked) >= limit:
            break
        if c["article_id"] in seen_ids:
            continue
        picked.append(c)
        seen_ids.add(c["article_id"])
    if len(picked) < limit:
        for c in live:
            if len(picked) >= limit:
                break
            if c["article_id"] not in seen_ids:
                picked.append(c)
                seen_ids.add(c["article_id"])
    return picked


async def _hydrate_one_with_metrics(
    handle: str,
    tweet_id: str,
    proxy_url: str,
    *,
    fetch_json_fn: Callable[..., Any],
    is_cooldown_fn: Callable[[str], bool],
    ck_fn: Callable[..., str],
    parse_fx_fn: Callable[[dict[str, Any]], Optional[WorkerItem]],
    parse_vx_fn: Callable[[dict[str, Any]], Optional[WorkerItem]],
) -> Optional[tuple[WorkerItem, dict[str, int]]]:
    now = time.monotonic()
    hit = _METRICS_CACHE.get(tweet_id)
    if hit and now - hit[0] <= hit[1]:
        _METRICS_CACHE.move_to_end(tweet_id)
        return hit[2], hit[3]

    # Prefer FxTwitter v1 (full X Articles + bookmarks + views) -> FxTwitter v2 -> vxTwitter
    attempts = [
        ("fx_status", f"https://api.fxtwitter.com/{quote(handle or 'i')}/status/{quote(tweet_id)}", "fx"),
        ("fx_status_v2", f"https://api.fxtwitter.com/2/status/{quote(tweet_id)}", "fx2"),
        ("vx_status", f"https://api.vxtwitter.com/{quote(handle or 'Twitter')}/status/{quote(tweet_id)}", "vx"),
    ]
    fx_rate_limited = False
    for breaker, url, kind in attempts:
        if fx_rate_limited and kind in ("fx", "fx2"):
            continue
        if is_cooldown_fn(ck_fn(breaker, egress=proxy_url)):
            continue
        st, data, err = await fetch_json_fn(url, proxy_url, breaker)
        if st == 429 and kind in ("fx", "fx2"):
            fx_rate_limited = True
            continue
        if err or not isinstance(data, dict):
            continue
        item: Optional[WorkerItem] = None
        metrics: dict[str, int] = {}
        if kind == "fx":
            tw = data.get("tweet")
            if isinstance(tw, dict):
                item = parse_fx_fn(tw)
                metrics = _extract_metrics_fx(tw)
        elif kind == "fx2":
            tw = data.get("status") or data.get("tweet")
            if isinstance(tw, dict):
                item = parse_fx_fn(tw)
                metrics = _extract_metrics_fx(tw)
        else:
            item = parse_vx_fn(data)
            metrics = _extract_metrics_vx(data)
        if item:
            ttl = _metrics_ttl_for_published(item.published_at)
            _METRICS_CACHE[tweet_id] = (now, ttl, item, metrics)
            _METRICS_CACHE.move_to_end(tweet_id)
            while len(_METRICS_CACHE) > _METRICS_CACHE_MAX:
                _METRICS_CACHE.popitem(last=False)
            return item, metrics
    return None


def _build_gnews_fallback_item(cand: dict[str, str], decoded_url: str, query: str) -> WorkerItem:
    handle = ""
    m = _STATUS_URL_RE.search(decoded_url or "")
    if m:
        # Canonicalize to the exact form hydrated items use (`https://x.com/{handle}/status/{id}`): Google indexes
        # twitter.com / mobile.twitter.com / ?s=20 / /photo/1 variants, and a different GUID on the next poll (when
        # hydration succeeds) would re-insert the same tweet as a new item.
        handle = m.group(1) if m.group(1).lower() not in ("i", "intent", "web") else ""
        link = f"https://x.com/{m.group(1)}/status/{m.group(2)}"
    elif decoded_url and _is_x_url(decoded_url):
        link = decoded_url
    else:
        link = cand["link"]
    title = cand["title"].strip()
    short_title = title if len(title) <= 96 else title[:93] + "…"
    author = f"@{handle}" if handle else "X (索引预览)"
    desc_html = f"<p>{html_lib.escape(title)}</p>"
    if decoded_url and _is_x_url(decoded_url):
        desc_html += f'<p><a href="{html_lib.escape(link, quote=True)}" target="_blank" rel="noopener noreferrer">在 X 查看原推</a></p>'
    return WorkerItem(
        guid=link,
        canonical_url=link,
        title=f"{author}: {short_title}" if handle else short_title,
        author=author,
        summary=title,
        content_html=desc_html,
        content_text=title,
        categories=[query.lstrip("#")[:32]] if query else [],
        published_at=cand.get("published_at") or "",
    )


async def fetch_x_gnews_search(
    query: str,
    *,
    proxy_url: str = "",
    max_items: int = 25,
    product: str = "latest",
    window: str = "",
    lang: str = "auto",
    exclude_retweets: bool = False,
    media_only: bool = False,
    fetch_json_fn: Callable[..., Any],
    is_cooldown_fn: Callable[[str], bool],
    trip_cooldown_fn: Callable[..., float],
    note_success_fn: Callable[[str], None],
    ck_fn: Callable[..., str],
    parse_fx_fn: Callable[[dict[str, Any]], Optional[WorkerItem]],
    parse_vx_fn: Callable[[dict[str, Any]], Optional[WorkerItem]],
) -> SocialFetchResult:
    """
    Zero-Cookie, Zero-X-API, Zero-Ban-Risk X Keyword & Hot Search Engine:
    1. Google News RSS index discovery (`site:x.com {query} when:{window}`)
    2. Incremental URL decode (`Fbv4je`) with 7-day bounded LRU cache (optional JSON persistence via X_GNEWS_CACHE_PATH)
    3. Dual-provider anonymous hydration (FxTwitter v1 -> v2 -> vxTwitter, 3-way concurrency, 15s deadline)
    4. Local `Latest` (Snowflake) or `Top` (real likes/retweets/bookmarks/replies engagement score) ranking
    """
    eff_product = "top" if (product or "").lower() == "top" else "latest"
    eff_window = window if window in {"1h", "1d", "3d", "7d", "30d"} else ("7d" if eff_product == "top" else "1d")
    eff_lang = lang if lang in {"auto", "zh", "en", "ja", "ko"} else "auto"

    ck = ck_fn("x_gnews_search", egress=proxy_url)
    if is_cooldown_fn(ck):
        return SocialFetchResult(platform="x", error="zero-login search index currently in cooldown")

    g_query, hl, gl, ceid = _build_gnews_query(query, eff_window, eff_lang)
    rss_url = f"https://news.google.com/rss/search?q={quote(g_query)}&hl={hl}&gl={gl}&ceid={ceid}"

    try:
        page = await fetch_l1_tls(
            rss_url,
            headers={"Accept": "application/rss+xml,application/xml;q=0.9,*/*;q=0.8"},
            proxy_url=proxy_url,
            timeout=10.0,
        )
    except Exception as exc:
        trip_cooldown_fn(ck, 60.0)
        return SocialFetchResult(platform="x", error=f"GNews RSS error: {str(exc)[:140]}")

    if page.status_code == 429:
        trip_cooldown_fn(ck, 180.0)
        return SocialFetchResult(platform="x", error="GNews RSS HTTP 429 rate-limited")
    if page.status_code >= 500:
        trip_cooldown_fn(ck, 90.0)
        return SocialFetchResult(platform="x", error=f"GNews RSS HTTP {page.status_code}")
    if page.status_code >= 400 or not page.html:
        return SocialFetchResult(platform="x", error=f"GNews RSS HTTP {page.status_code}")

    candidates = parse_gnews_x_rss(page.html)
    if not candidates:
        return SocialFetchResult(
            platform="x",
            error=f"未在搜索索引中找到与「{query}」相关的近期 X 推文（可尝试放宽时间范围至 7d 或调整关键词）",
        )

    note_success_fn(ck)

    decode_limit = min(max(max_items, 12), 20 if eff_product == "top" else 16)
    selected = _select_search_candidates(candidates, eff_product, decode_limit)
    if not selected:
        return SocialFetchResult(platform="x", error=f"未在搜索索引中筛出「{query}」的有效 X 推文链接")

    cache_hits = sum(1 for c in selected if _get_decoded_cached(c["article_id"]) is not None)

    # Stage 2: Two-phase batched incremental URL decode (separate breaker `x_gnews_decode` so RSS search stays alive!).
    decode_ck = ck_fn("x_gnews_decode", egress=proxy_url)
    decode_cooling = is_cooldown_fn(decode_ck)
    t_decode = time.monotonic()
    decoded_urls: list[str] = [""] * len(selected)
    decode_429 = False
    client_kwargs: dict[str, Any] = {
        "timeout": 8.0,
        "headers": {"User-Agent": _GNEWS_UA},
        "trust_env": False,
    }
    if proxy_url:
        client_kwargs["proxy"] = proxy_url
    try:
        async with httpx.AsyncClient(**client_kwargs) as client:
            decoded_urls, decode_429 = await asyncio.wait_for(
                _batch_decode_gnews_urls(client, selected, skip_network=decode_cooling),
                timeout=13.0,
            )
    except asyncio.TimeoutError:
        logger.debug("GNews batch decode deadline reached; proceeding with partial results")
    decode_ms = int((time.monotonic() - t_decode) * 1000)
    if decode_429:
        trip_cooldown_fn(decode_ck, 120.0, escalate=False)
    elif not decode_cooling and any(u for u in decoded_urls):
        note_success_fn(decode_ck)
    _save_decode_cache_if_configured()

    # Stage 3: Dual-provider anonymous hydration with engagement metrics (3-way concurrency, 15s deadline).
    hyd_sem = asyncio.Semaphore(3)
    hydrated_map: dict[int, tuple[WorkerItem, dict[str, int]]] = {}
    status_targets: list[tuple[int, str, str]] = []
    seen_tids: set[str] = set()
    for i, dec_u in enumerate(decoded_urls):
        m = _STATUS_URL_RE.search(dec_u or "")
        if not m:
            continue
        handle, tid = m.group(1), m.group(2)
        if tid in seen_tids:
            continue
        seen_tids.add(tid)
        status_targets.append((i, handle, tid))

    if status_targets:

        async def run_hydrate(i: int, handle: str, tid: str) -> None:
            async with hyd_sem:
                res = await _hydrate_one_with_metrics(
                    handle,
                    tid,
                    proxy_url,
                    fetch_json_fn=fetch_json_fn,
                    is_cooldown_fn=is_cooldown_fn,
                    ck_fn=ck_fn,
                    parse_fx_fn=parse_fx_fn,
                    parse_vx_fn=parse_vx_fn,
                )
                if res:
                    hydrated_map[i] = res

        try:
            await asyncio.wait_for(
                asyncio.gather(*(run_hydrate(i, h, tid) for i, h, tid in status_targets), return_exceptions=True),
                timeout=12.0,
            )
        except asyncio.TimeoutError:
            logger.debug("X anonymous search hydration deadline reached; falling back for pending items")

    # Assemble items (falling back gracefully to GNews RSS title/date if hydration was unavailable).
    scored_rows: list[tuple[float, int, WorkerItem]] = []
    seen_guids: set[str] = set()
    author_counts: Counter[str] = Counter()
    hydrated_ok = 0
    fallback_used = 0
    apply_decay = eff_window in {"3d", "7d", "30d"}

    for i, cand in enumerate(selected):
        dec_u = decoded_urls[i]
        m = _STATUS_URL_RE.search(dec_u or "")
        if i in hydrated_map:
            item, metrics = hydrated_map[i]
            if exclude_retweets and item.title.startswith("🔁"):
                continue
            has_media = bool(
                item.image_url
                or item.enclosure_url
                or "<img " in (item.content_html or "")
                or "<video " in (item.content_html or "")
            )
            if media_only and not has_media:
                continue
            if item.guid in seen_guids:
                continue
            seen_guids.add(item.guid)
            hydrated_ok += 1
            if m:
                author_counts[f"@{m.group(1)}"] += 1
            # Add subtle engagement badge for `top` ranking (or when non-zero engagement exists).
            likes = metrics.get("likes", 0)
            rts = metrics.get("retweets", 0)
            reps = metrics.get("replies", 0)
            views = metrics.get("views", 0)
            if eff_product == "top" and (likes or rts or reps or views):
                stat_bits = []
                if likes:
                    stat_bits.append(f"♥ {_fmt_count(likes)}")
                if rts:
                    stat_bits.append(f"↻ {_fmt_count(rts)}")
                if reps:
                    stat_bits.append(f"💬 {_fmt_count(reps)}")
                if views:
                    stat_bits.append(f"👁 {_fmt_count(views)}")
                badge = f'<p style="opacity:0.6;font-size:12px;">{" · ".join(stat_bits)}</p>'
                item = item.model_copy(update={"content_html": item.content_html + "\n" + badge})
            score = compute_engagement_score(metrics, item.published_at or cand.get("published_at", ""), apply_decay=apply_decay)
            scored_rows.append((score, _snowflake_int(item.canonical_url), item))
        elif m and not media_only:
            fb_item = _build_gnews_fallback_item(cand, dec_u, query)
            if fb_item.guid not in seen_guids:
                seen_guids.add(fb_item.guid)
                fallback_used += 1
                author_counts[f"@{m.group(1)}"] += 1
                scored_rows.append((-1.0, _snowflake_int(fb_item.canonical_url), fb_item))

    # If decode returned mostly non-status links or all hydrations failed, include top undecoded GNews previews.
    if not scored_rows and not media_only:
        for i, cand in enumerate(selected[: max(5, min(max_items, 10))]):
            dec_u = decoded_urls[i]
            if dec_u and not _STATUS_URL_RE.search(dec_u):
                continue
            fb_item = _build_gnews_fallback_item(cand, dec_u, query)
            if fb_item.guid not in seen_guids:
                seen_guids.add(fb_item.guid)
                fallback_used += 1
                scored_rows.append((-1.0, _snowflake_int(fb_item.canonical_url), fb_item))

    if not scored_rows:
        return SocialFetchResult(platform="x", error=f"未能解析出「{query}」的 X 推文详情（可稍后重试或放宽过滤条件）")

    if eff_product == "top":
        scored_rows.sort(key=lambda row: (row[0], row[1]), reverse=True)
    else:
        scored_rows.sort(key=lambda row: row[1], reverse=True)

    items = [row[2] for row in scored_rows[:max_items]]
    mode_lbl = "热门" if eff_product == "top" else "最新"
    top_authors = "、".join(a for a, _ in author_counts.most_common(4))
    notes = [
        f"通过免登录零封号搜索通道获取 {len(items)} 条（{mode_lbl} · 窗口 {eff_window} · 完整水合 {hydrated_ok} 条"
        + (f" · 降级摘要 {fallback_used} 条" if fallback_used else "")
        + (f" · 缓存命中 {cache_hits}/{len(selected)}" if cache_hits else "")
        + (f" · 解码 {decode_ms}ms" if decode_ms > 0 else "")
        + (" · 解码限流已降级" if (decode_429 or decode_cooling) else "")
        + "）"
    ]
    if top_authors:
        notes.append(f"活跃作者（可按主页/List 实时订阅）：{top_authors}")

    return SocialFetchResult(
        platform="x",
        level_used="L1",
        title=f"X 搜索「{query}」· {mode_lbl}",
        description=f"免 Cookie / 免 API 零封号关键词订阅（近 {eff_window}）",
        site_url=f"https://x.com/search?q={quote(query)}" + ("&f=live" if eff_product == "latest" else ""),
        items=items,
        notes=notes,
    )


# ==============================================================================
# Zero-Login X Trending Topics (`api.fxtwitter.com/2/trends` + trends24 + getdaytrends)
# ==============================================================================


def _build_trend_items(trends: list[dict[str, str]], region_slug: str, region_label: str) -> list[WorkerItem]:
    now = datetime.now(timezone.utc)
    hour_bucket = now.strftime("%Y%m%d%H")
    iso_now = now.isoformat()
    items: list[WorkerItem] = []
    seen: set[str] = set()
    for idx, tr in enumerate(trends, start=1):
        name = (tr.get("name") or "").strip()
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        ctx = (tr.get("context") or "").strip()
        vol = (tr.get("volume") or "").strip()
        search_url = f"https://x.com/search?q={quote(name)}"
        slug_hash = hashlib.sha256(name.encode("utf-8", "ignore")).hexdigest()[:10]
        guid = f"https://x.com/i/trends/{region_slug or 'worldwide'}/{hour_bucket}/{slug_hash}"
        meta_bits = [b for b in (ctx, vol) if b]
        summary = f"#{idx} {name}" + (f" · {' · '.join(meta_bits)}" if meta_bits else "")
        html_parts = [
            f"<p><strong>#{idx} {html_lib.escape(name)}</strong>"
            + (f"<br/><span style='opacity:0.75;'>{html_lib.escape(' · '.join(meta_bits))}</span>" if meta_bits else "")
            + "</p>",
            f'<p><a href="{html_lib.escape(search_url, quote=True)}" target="_blank" rel="noopener noreferrer">在 X 搜索「{html_lib.escape(name)}」</a></p>',
        ]
        items.append(
            WorkerItem(
                guid=guid,
                canonical_url=search_url,
                title=f"#{idx} {name}" + (f" ({vol})" if vol else ""),
                author=f"X 热搜榜 · {region_label}",
                summary=summary,
                content_html="\n".join(html_parts),
                content_text=summary,
                categories=["trends", region_slug or "worldwide"],
                published_at=iso_now,
            )
        )
    return items


def parse_trends24_html(html: str, max_items: int = 25) -> list[dict[str, str]]:
    if not html:
        return []
    soup = BeautifulSoup(html, "lxml")
    out: list[dict[str, str]] = []
    seen: set[str] = set()
    # First `.trend-card__list` holds the most recent hour snapshot.
    card = soup.select_one(".trend-card__list") or soup
    for li in card.select("li"):
        a = li.select_one("a")
        if not a:
            continue
        name = a.get_text(" ", strip=True)
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        vol_el = li.select_one(".tweet-count")
        vol = vol_el.get_text(" ", strip=True) if vol_el else ""
        out.append({"name": name, "volume": vol, "context": ""})
        if len(out) >= max_items:
            break
    return out


def parse_getdaytrends_html(html: str, max_items: int = 25) -> list[dict[str, str]]:
    if not html:
        return []
    soup = BeautifulSoup(html, "lxml")
    out: list[dict[str, str]] = []
    seen: set[str] = set()
    for tr in soup.select("table.trends tr"):
        a = tr.select_one("td.main a")
        if not a:
            continue
        name = a.get_text(" ", strip=True)
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        vol_el = tr.select_one("td.main span.small")
        vol = vol_el.get_text(" ", strip=True) if vol_el else ""
        out.append({"name": name, "volume": vol, "context": ""})
        if len(out) >= max_items:
            break
    return out


async def fetch_x_trends(
    region: str = "worldwide",
    *,
    proxy_url: str = "",
    max_items: int = 25,
    fetch_json_fn: Callable[..., Any],
    is_cooldown_fn: Callable[[str], bool],
    trip_cooldown_fn: Callable[..., float],
    note_success_fn: Callable[[str], None],
    ck_fn: Callable[..., str],
) -> SocialFetchResult:
    """Zero-login X Trending Topics via FxTwitter `/2/trends`, `trends24.in` (regional), and `getdaytrends.com`."""
    slug, label = normalize_trend_region(region)
    eff_max = max(1, min(int(max_items or 25), 50))
    notes: list[str] = []

    # 1. Global fast path: FxTwitter `/2/trends` JSON
    if not slug and not is_cooldown_fn(ck_fn("fx_trends", egress=proxy_url)):
        _st, data, err = await fetch_json_fn("https://api.fxtwitter.com/2/trends", proxy_url, "fx_trends")
        if not err and isinstance(data, dict):
            raw_list = data.get("trends") or []
            parsed = [
                {"name": str(t.get("name") or ""), "context": str(t.get("context") or ""), "volume": ""}
                for t in raw_list
                if isinstance(t, dict) and t.get("name")
            ][:eff_max]
            if parsed:
                items = _build_trend_items(parsed, slug, label)
                return SocialFetchResult(
                    platform="x",
                    level_used="L1",
                    title=f"X 实时热搜榜 · {label}",
                    description="免登录 X 实时趋势榜单",
                    site_url="https://x.com/explore/tabs/trending",
                    items=items,
                    notes=[f"通过 FxTwitter 零登录热搜接口获取 {len(items)} 条全球趋势"],
                )
            trip_cooldown_fn(ck_fn("fx_trends", egress=proxy_url), 180.0, escalate=False)
        else:
            notes.append(f"fx_trends: {err}")

    # 2. Regional/Fallback: trends24.in
    t24_ck = ck_fn("x_trends24", egress=proxy_url)
    if not is_cooldown_fn(t24_ck):
        url = f"https://trends24.in/{slug}/" if slug else "https://trends24.in/"
        try:
            page = await fetch_l1_tls(url, proxy_url=proxy_url, timeout=10.0)
            if page.status_code == 429:
                trip_cooldown_fn(t24_ck, 180.0)
                notes.append("trends24: HTTP 429")
            elif page.status_code == 200 and page.html:
                parsed = parse_trends24_html(page.html, max_items=eff_max)
                if parsed:
                    note_success_fn(t24_ck)
                    items = _build_trend_items(parsed, slug, label)
                    return SocialFetchResult(
                        platform="x",
                        level_used="L1",
                        title=f"X 实时热搜榜 · {label}",
                        description=f"免登录 X {label}实时热搜趋势",
                        site_url=url,
                        items=items,
                        notes=notes + [f"通过 trends24 获取 {len(items)} 条{label}实时热搜"],
                    )
                trip_cooldown_fn(t24_ck, 180.0, escalate=False)
                notes.append("trends24: 0 trends")
            else:
                notes.append(f"trends24: HTTP {page.status_code}")
        except Exception as exc:
            trip_cooldown_fn(t24_ck, 90.0)
            notes.append(f"trends24: {str(exc)[:120]}")

    # 3. Secondary fallback: getdaytrends.com
    gdt_ck = ck_fn("x_getdaytrends", egress=proxy_url)
    if not is_cooldown_fn(gdt_ck):
        url = f"https://getdaytrends.com/{slug}/" if slug else "https://getdaytrends.com/"
        try:
            page = await fetch_l1_tls(url, proxy_url=proxy_url, timeout=10.0)
            if page.status_code == 429:
                trip_cooldown_fn(gdt_ck, 180.0)
                notes.append("getdaytrends: HTTP 429")
            elif page.status_code == 200 and page.html:
                parsed = parse_getdaytrends_html(page.html, max_items=eff_max)
                if parsed:
                    note_success_fn(gdt_ck)
                    items = _build_trend_items(parsed, slug, label)
                    return SocialFetchResult(
                        platform="x",
                        level_used="L1",
                        title=f"X 实时热搜榜 · {label}",
                        description=f"免登录 X {label}实时热搜趋势",
                        site_url=url,
                        items=items,
                        notes=notes + [f"通过 getdaytrends 获取 {len(items)} 条{label}实时热搜"],
                    )
                trip_cooldown_fn(gdt_ck, 180.0, escalate=False)
                notes.append("getdaytrends: 0 trends")
            else:
                notes.append(f"getdaytrends: HTTP {page.status_code}")
        except Exception as exc:
            trip_cooldown_fn(gdt_ck, 90.0)
            notes.append(f"getdaytrends: {str(exc)[:120]}")

    # 4. Last fallback for regional requests: global FxTwitter trends
    if slug and not is_cooldown_fn(ck_fn("fx_trends", egress=proxy_url)):
        _st, data, err = await fetch_json_fn("https://api.fxtwitter.com/2/trends", proxy_url, "fx_trends")
        if not err and isinstance(data, dict):
            parsed = [
                {"name": str(t.get("name") or ""), "context": str(t.get("context") or ""), "volume": ""}
                for t in (data.get("trends") or [])
                if isinstance(t, dict) and t.get("name")
            ][:eff_max]
            if parsed:
                items = _build_trend_items(parsed, slug, f"{label}·全球回退")
                return SocialFetchResult(
                    platform="x",
                    level_used="L1",
                    title="X 实时热搜榜 · 全球",
                    description="地区榜单暂时不可用，已自动回退为全球热搜",
                    site_url="https://x.com/explore/tabs/trending",
                    items=items,
                    notes=notes + [f"地区榜单不可用，已回退获取 {len(items)} 条全球热搜"],
                )
            trip_cooldown_fn(ck_fn("fx_trends", egress=proxy_url), 180.0, escalate=False)

    return SocialFetchResult(
        platform="x",
        error=f"暂未获取到 X 热搜榜（{'; '.join(notes) or '上游无响应'}）",
        notes=notes,
    )
