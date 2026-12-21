from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import hmac
import logging
import time
from typing import Any, Optional

import yaml
from fastapi import Depends, FastAPI, Header, HTTPException

from app.ai.pruner import _detect_dom_article_cluster, extract_page_metadata
from app.ai.synthesizer import RecipeSynthesizer
from app.config import Settings, load_settings
from app.extractors.adaptive import execute_recipe
from app.extractors.fulltext import extract_full_text
from app.extractors.visual import (
    build_visual_recipe_and_extract,
    sanitize_visual_snapshot,
    validate_public_http_url,
)
from app.fetchers.browser import BrowserPool, fetch_with_escalation
from app.fetchers.http_tls import HAS_CURL_CFFI, build_prefetched_page, close_http_pools, fetch_l1_tls
from app.netutil import safe_yaml_load, same_site_domain, strip_sensitive_headers, validate_public_http_url
from app.models.schemas import (
    BatchFullTextRequest,
    BatchFullTextResponse,
    DiscoverRequest,
    DiscoverResponse,
    FetchRequest,
    FetchResponse,
    FullTextRequest,
    FullTextResponse,
    HealRequest,
    HealResponse,
    HealthResponse,
    VisualExtractRequest,
    VisualExtractResponse,
    VisualSnapshotRequest,
    VisualSnapshotResponse,
    WeChatSearchRequest,
    WorkerItem,
)
from app.social import (
    SocialTarget,
    dispatch_social_fetch,
    get_telegram_channel_diagnostics,
    get_x_channel_diagnostics,
    parse_social_url,
    search_wechat_accounts,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("rssbar.worker")


def create_app(custom_settings: Optional[Settings] = None) -> FastAPI:
    settings = custom_settings or load_settings()
    pool = BrowserPool(settings)
    synthesizer = RecipeSynthesizer(settings)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        await close_http_pools()
        await pool.close()

    app = FastAPI(title="RSSBar Extraction & Adaptive Worker", version="1.1.0", lifespan=lifespan)

    def verify_token(authorization: Optional[str] = Header(default=None)) -> None:
        if not settings.worker_token:
            return
        if not authorization or not authorization.lower().startswith("bearer "):
            raise HTTPException(status_code=401, detail="missing worker bearer token")
        provided = authorization[7:].strip()
        if not hmac.compare_digest(provided, settings.worker_token):
            raise HTTPException(status_code=401, detail="invalid worker bearer token")

    @app.get("/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            profile=settings.profile,
            llm_configured=settings.llm_configured,
            llm_model=settings.llm_model if settings.llm_configured else "",
            available_levels=settings.available_levels,
            extra={
                "curl_cffi": HAS_CURL_CFFI,
                "browser_enabled": settings.browser_enabled,
                "x_channels": get_x_channel_diagnostics(settings),
                "telegram_channels": get_telegram_channel_diagnostics(settings),
            },
        )

    @app.post("/v1/fetch", response_model=FetchResponse, dependencies=[Depends(verify_token)])
    async def handle_fetch(
        req: FetchRequest,
        x_rssbar_budget_ms: Optional[str] = Header(default=None),
    ) -> FetchResponse:
        t0 = time.monotonic()
        budget = _request_budget_seconds(x_rssbar_budget_ms, default=40.0)
        try:
            async with asyncio.timeout(budget):
                return await _do_fetch(req, t0)
        except TimeoutError:
            # Finish (and cancel all in-flight upstream/browser work) before the control plane gives up on us.
            return FetchResponse(
                status="error",
                error=f"worker fetch timeout: exceeded {budget:.0f}s request budget",
                latency_ms=int((time.monotonic() - t0) * 1000),
            )

    async def _do_fetch(req: FetchRequest, t0: float) -> FetchResponse:
        rec_dict: dict[str, Any] = {}
        if req.recipe_yaml.strip():
            try:
                rec_dict = safe_yaml_load(req.recipe_yaml) or {}
            except Exception as exc:
                return FetchResponse(status="error", error=f"invalid recipe YAML: {exc}")
            if not isinstance(rec_dict, dict):
                return FetchResponse(status="error", error="invalid recipe YAML: top level must be a mapping")

        fetch_cfg = rec_dict.get("fetch") or {}
        extract_cfg = rec_dict.get("extract") or {}
        enrich_cfg = rec_dict.get("enrich") or {}

        headers = dict(fetch_cfg.get("headers") or {})
        cookies = ""
        proxy_url = req.proxy_url or ""
        if req.credentials:
            headers.update(req.credentials.headers or {})
            cookies = req.credentials.cookies or ""
            if req.credentials.proxy_url:
                proxy_url = req.credentials.proxy_url

        if not isinstance(fetch_cfg, dict) or not isinstance(extract_cfg, dict) or not isinstance(enrich_cfg, dict):
            return FetchResponse(status="error", error="invalid recipe YAML: fetch/extract/enrich must be mappings")
        max_items = _clamp_max_items(enrich_cfg.get("max_items"), default=25)

        # Route walled-garden & federated social adapters cleanly!
        if extract_cfg.get("strategy") == "social_adapter" or (not rec_dict and _safe_parse_social_url(req.url) is not None):
            social_target = _build_social_target(req.url, extract_cfg)
            if social_target is not None:
                try:
                    sres = await dispatch_social_fetch(
                        social_target,
                        settings,
                        pool,
                        cookies=cookies,
                        headers=headers,
                        proxy_url=proxy_url,
                        max_items=max_items,
                    )
                except Exception as exc:
                    logger.warning("social adapter %s failed: %s", social_target.platform, exc, exc_info=True)
                    return FetchResponse(
                        status="error",
                        error=f"social adapter error: {exc}",
                        latency_ms=int((time.monotonic() - t0) * 1000),
                    )
                lat = int((time.monotonic() - t0) * 1000)
                if sres.auth_expired:
                    return FetchResponse(
                        status="auth_expired",
                        level_used=sres.level_used,
                        auth_expired=True,
                        error=sres.error or "SESSION_EXPIRED",
                        latency_ms=lat,
                    )
                if sres.error and not sres.items:
                    return FetchResponse(
                        status="error",
                        level_used=sres.level_used,
                        error=sres.error,
                        latency_ms=lat,
                    )
                # Only honor the control plane's explicit flag: Go hydrates NEW items only, while the recipe's
                # enrich.full_text would re-download the same 5 article pages on every single poll.
                want_social_ft = req.full_text
                if want_social_ft and sres.items and social_target.platform in {"wechat_mp", "zhihu"}:
                    await _enrich_items_fulltext(
                        sres.items[:5],
                        source_url=sres.site_url or req.url,
                        headers=headers,
                        cookies=cookies,
                        proxy_url=proxy_url or settings.default_proxy,
                    )
                return FetchResponse(
                    status="ok",
                    level_used=sres.level_used,
                    items=sres.items,
                    latency_ms=int((time.monotonic() - t0) * 1000),
                )

        try:
            await validate_public_http_url(req.url)
            page = await fetch_with_escalation(
                req.url,
                settings,
                pool,
                min_level=str(fetch_cfg.get("min_level") or "L1"),
                max_level=str(fetch_cfg.get("max_level") or "L3a"),
                tls_profile=str(fetch_cfg.get("tls_profile") or "chrome124"),
                headers=headers,
                cookies=cookies,
                etag=req.etag,
                last_modified=req.last_modified,
                proxy_url=proxy_url,
                wait_selector=str(fetch_cfg.get("wait_selector") or ""),
                xhr_pattern=str(fetch_cfg.get("xhr_pattern") or ""),
            )
        except Exception as exc:
            return FetchResponse(
                status="error",
                error=str(exc),
                latency_ms=int((time.monotonic() - t0) * 1000),
            )

        if page.not_modified:
            return FetchResponse(
                status="not_modified",
                level_used=page.level_used,
                etag=page.etag,
                last_modified=page.last_modified,
                latency_ms=int((time.monotonic() - t0) * 1000),
            )

        if page.status_code >= 400 or page.blocked_reason:
            hint = ""
            if page.blocked_reason and settings.profile == "lite":
                hint = " — target uses JS WAF challenge; enable --profile standard or Edge Companion Relay"
            return FetchResponse(
                status="error",
                level_used=page.level_used,
                error=f"upstream blocked/error HTTP {page.status_code} ({page.blocked_reason or 'error'}){hint}",
                latency_ms=int((time.monotonic() - t0) * 1000),
            )

        items, relocated, updated_rec = await asyncio.to_thread(execute_recipe, page, rec_dict)

        want_fulltext = req.full_text
        if want_fulltext and items:
            await _enrich_items_fulltext(
                items[:5],
                source_url=page.final_url or req.url,
                headers=headers,
                cookies=cookies,
                proxy_url=proxy_url or settings.default_proxy,
            )

        updated_yaml = ""
        if relocated:
            updated_yaml = yaml.safe_dump(updated_rec, sort_keys=False, allow_unicode=True)

        return FetchResponse(
            status="ok",
            level_used=page.level_used,
            etag=page.etag,
            last_modified=page.last_modified,
            updated_recipe_yaml=updated_yaml,
            adaptive_relocated=relocated,
            items=items,
            latency_ms=int((time.monotonic() - t0) * 1000),
        )

    @app.post("/v1/discover", response_model=DiscoverResponse, dependencies=[Depends(verify_token)])
    async def handle_discover(
        req: DiscoverRequest,
        x_rssbar_budget_ms: Optional[str] = Header(default=None),
    ) -> DiscoverResponse:
        budget = _request_budget_seconds(x_rssbar_budget_ms, default=55.0)
        try:
            async with asyncio.timeout(budget):
                return await _do_discover(req)
        except TimeoutError:
            return DiscoverResponse(error=f"discover timeout: exceeded {budget:.0f}s request budget")

    async def _do_discover(req: DiscoverRequest) -> DiscoverResponse:
        min_level = req.min_level if req.min_level in {"L1", "L2", "L3a", "L3b"} else "L1"
        headers = req.credentials.headers if req.credentials else None
        cookies = req.credentials.cookies if req.credentials else ""
        proxy_url = (req.credentials.proxy_url if req.credentials and req.credentials.proxy_url else req.proxy_url) or ""

        # Recognize walled-garden & federated social URLs (X, Xiaohongshu, Zhihu, WeChat MP, Bluesky)
        social_target = _safe_parse_social_url(req.url)
        if social_target is not None:
            try:
                sres = await dispatch_social_fetch(
                    social_target,
                    settings,
                    pool,
                    cookies=cookies,
                    headers=headers,
                    proxy_url=proxy_url,
                )
            except Exception as exc:
                return DiscoverResponse(error=f"social adapter error: {exc}")
            social_recipe = _build_social_recipe_yaml(
                social_target,
                name=sres.title or f"{social_target.platform}:{social_target.target_id}",
                description=sres.description,
                level=sres.level_used,
                full_text=req.full_text,
                proxy_media=req.proxy_media,
            )
            return DiscoverResponse(
                name=sres.title or f"{social_target.platform} · {social_target.target_id}",
                description=sres.description or f"{social_target.platform} ({social_target.target_type})",
                site_url=sres.site_url or req.url,
                level_used=sres.level_used,
                strategy="social_adapter",
                used_ai=False,
                auth_expired=sres.auth_expired,
                recipe_yaml=social_recipe,
                preview_items=sres.items[:15],
                validation_notes=sres.notes,
                error=sres.error,
            )

        page = None
        # Zero-double-fetch fast path: reuse clean HTML already fetched by Go L0 if not WAF/SPA-blocked.
        if req.prefetched_html and min_level == "L1" and not cookies and not proxy_url:
            cand = build_prefetched_page(
                req_url=req.url,
                final_url=req.prefetched_final_url or req.url,
                content_type=req.prefetched_content_type,
                html=req.prefetched_html,
                level_used="L1",
            )
            if not cand.blocked_reason and not cand.needs_js:
                page = cand

        if page is None:
            try:
                await validate_public_http_url(req.url)
                page = await fetch_with_escalation(
                    req.url,
                    settings,
                    pool,
                    min_level=min_level,
                    max_level="L3b" if settings.browser_enabled else ("L2" if settings.lightpanda_cdp_url else "L1"),
                    headers=headers,
                    cookies=cookies,
                    proxy_url=proxy_url,
                )
            except Exception as exc:
                return DiscoverResponse(error=f"fetch failed: {exc}")

        if page.status_code >= 400 or page.blocked_reason:
            hint = ""
            if page.blocked_reason and settings.profile == "lite":
                hint = " (JS WAF detected in lite profile — switch to --profile standard or use Edge Companion Relay)"
            return DiscoverResponse(
                level_used=page.level_used,
                error=f"target returned HTTP {page.status_code} ({page.blocked_reason or 'blocked'}){hint}",
            )

        res = await synthesizer.discover_and_verify(
            page,
            hint=req.hint,
            full_text=req.full_text,
            proxy_media=req.proxy_media,
        )
        return DiscoverResponse(
            name=res.get("name", ""),
            description=res.get("description", ""),
            site_url=res.get("site_url", req.url),
            level_used=res.get("level_used", page.level_used),
            strategy=res.get("strategy", "adaptive_dom"),
            used_ai=bool(res.get("used_ai")),
            recipe_yaml=res.get("recipe_yaml", ""),
            preview_items=res.get("items", [])[:15],
            validation_notes=res.get("validation_notes", []),
            error=res.get("error", ""),
        )

    @app.post("/v1/heal", response_model=HealResponse, dependencies=[Depends(verify_token)])
    async def handle_heal(
        req: HealRequest,
        x_rssbar_budget_ms: Optional[str] = Header(default=None),
    ) -> HealResponse:
        budget = _request_budget_seconds(x_rssbar_budget_ms, default=55.0)
        try:
            async with asyncio.timeout(budget):
                return await _do_heal(req)
        except TimeoutError:
            return HealResponse(healed=False, error=f"heal timeout: exceeded {budget:.0f}s request budget")

    async def _do_heal(req: HealRequest) -> HealResponse:
        headers = req.credentials.headers if req.credentials else None
        cookies = req.credentials.cookies if req.credentials else ""
        proxy_url = (req.credentials.proxy_url if req.credentials and req.credentials.proxy_url else req.proxy_url) or ""

        old_rec: dict[str, Any] = {}
        try:
            old_rec = safe_yaml_load(req.old_recipe_yaml) or {}
        except Exception:
            pass
        if not isinstance(old_rec, dict):
            old_rec = {}
        enrich_cfg = old_rec.get("enrich") or {}
        old_extract = old_rec.get("extract") if isinstance(old_rec.get("extract"), dict) else {}
        if old_extract.get("strategy") in {"social_adapter", "native_feed"} or _safe_parse_social_url(req.url) is not None:
            # A generic DOM recipe never works on walled-garden platforms: on a logged-out X profile it "heals" to
            # the page footer (Terms of Service / Privacy Policy / Cookie Policy / Imprint / Ads info).
            return HealResponse(
                healed=False,
                error="heal skipped: social adapter and native feed sources are never replaced by a generic DOM recipe",
            )

        try:
            await validate_public_http_url(req.url)
            page = await fetch_with_escalation(
                req.url,
                settings,
                pool,
                min_level="L1",
                max_level="L3b" if settings.browser_enabled else ("L2" if settings.lightpanda_cdp_url else "L1"),
                headers=headers,
                cookies=cookies,
                proxy_url=proxy_url,
            )
        except Exception as exc:
            return HealResponse(healed=False, error=f"heal fetch failed: {exc}")

        # Never synthesize/overwrite a working recipe against 4xx/5xx/WAF challenge pages!
        if page.status_code >= 400 or page.blocked_reason:
            return HealResponse(
                healed=False,
                level_used=page.level_used,
                error=f"heal aborted: upstream returned HTTP {page.status_code} ({page.blocked_reason or 'error'})",
            )

        res = await synthesizer.discover_and_verify(
            page,
            full_text=bool(enrich_cfg.get("full_text")),
            proxy_media=bool(enrich_cfg.get("proxy_media", True)),
            old_recipe_yaml=req.old_recipe_yaml,
            failure_reason=req.failure_reason,
        )
        return HealResponse(
            healed=bool(res.get("ok")),
            used_ai=bool(res.get("used_ai")),
            level_used=res.get("level_used", page.level_used),
            new_recipe_yaml=res.get("recipe_yaml", ""),
            preview_items=res.get("items", [])[:15],
            validation_notes=res.get("validation_notes", []),
            error=res.get("error", ""),
        )

    @app.post("/v1/fulltext", response_model=FullTextResponse, dependencies=[Depends(verify_token)])
    async def handle_fulltext(req: FullTextRequest) -> FullTextResponse:
        headers, cookies = _scoped_credentials(req.credentials, req.source_url, req.url)
        proxy_url = req.proxy_url or settings.default_proxy
        return await _fetch_and_extract_fulltext(req.url, headers=headers, cookies=cookies, proxy_url=proxy_url)

    @app.post("/v1/fulltext/batch", response_model=BatchFullTextResponse, dependencies=[Depends(verify_token)])
    async def handle_fulltext_batch(
        req: BatchFullTextRequest,
        x_rssbar_budget_ms: Optional[str] = Header(default=None),
    ) -> BatchFullTextResponse:
        budget = _request_budget_seconds(x_rssbar_budget_ms, default=20.0)
        proxy_url = req.proxy_url or settings.default_proxy
        urls = [u for u in req.urls[:10] if u]
        if not urls:
            return BatchFullTextResponse(results=[])
        sem = asyncio.Semaphore(max(1, min(req.max_concurrency, 6)))

        async def run_one(u: str) -> FullTextResponse:
            # Aggregator feeds (HN, Reddit, X...) link to arbitrary third-party sites: never leak the
            # subscription's BYOC cookies / auth headers to a different site.
            headers, cookies = _scoped_credentials(req.credentials, req.source_url, u)
            async with sem:
                return await _fetch_and_extract_fulltext(u, headers=headers, cookies=cookies, proxy_url=proxy_url, timeout=10.0)

        # Return whatever finished within the caller's budget (unfinished URLs get an error entry) instead of
        # making the control plane discard the whole batch when one slow article page blows its deadline.
        tasks = [asyncio.create_task(run_one(u)) for u in urls]
        _done, pending = await asyncio.wait(tasks, timeout=budget)
        for t in pending:
            t.cancel()
        results: list[FullTextResponse] = []
        for u, t in zip(urls, tasks):
            if t in pending or t.cancelled():
                results.append(FullTextResponse(url=u, error="fulltext timeout: request budget exhausted"))
                continue
            exc = t.exception()
            results.append(FullTextResponse(url=u, error=str(exc)) if exc else t.result())
        if pending:
            await asyncio.gather(*pending, return_exceptions=True)
        return BatchFullTextResponse(results=results)

    @app.post("/v1/social/wechat/search", dependencies=[Depends(verify_token)])
    async def handle_wechat_search(req: WeChatSearchRequest) -> dict[str, Any]:
        cookies = req.credentials.cookies if req.credentials else ""
        hdrs = (req.credentials.headers if req.credentials else {}) or {}
        token = hdrs.get("X-WeChat-Token") or hdrs.get("x-wechat-token") or ""
        proxy_url = (req.credentials.proxy_url if req.credentials and req.credentials.proxy_url else req.proxy_url) or settings.default_proxy
        return await search_wechat_accounts(req.query, token=token, cookies=cookies, proxy_url=proxy_url)

    @app.post("/v1/visual/snapshot", response_model=VisualSnapshotResponse, dependencies=[Depends(verify_token)])
    async def handle_visual_snapshot(req: VisualSnapshotRequest) -> VisualSnapshotResponse:
        t0 = time.monotonic()
        try:
            clean_url = await validate_public_http_url(req.url)
        except ValueError as exc:
            return VisualSnapshotResponse(ok=False, error=str(exc), latency_ms=int((time.monotonic() - t0) * 1000))

        headers = req.credentials.headers if req.credentials else None
        cookies = req.credentials.cookies if req.credentials else ""
        proxy_url = (req.credentials.proxy_url if req.credentials and req.credentials.proxy_url else req.proxy_url) or ""
        min_level = req.min_level if req.min_level in {"L1", "L2", "L3a", "L3b"} else "L1"
        max_level = "L3b" if settings.browser_enabled else ("L2" if settings.lightpanda_cdp_url else "L1")

        try:
            page = await fetch_with_escalation(
                clean_url,
                settings,
                pool,
                min_level=min_level,
                max_level=max_level,
                headers=headers,
                cookies=cookies,
                proxy_url=proxy_url,
            )
        except Exception as exc:
            return VisualSnapshotResponse(ok=False, url=clean_url, error=f"抓取网页失败：{exc}", latency_ms=int((time.monotonic() - t0) * 1000))

        if page.status_code >= 400 or page.blocked_reason:
            hint = ""
            if page.blocked_reason and settings.profile == "lite":
                hint = "（目标网站开启了人机校验/JS 防护，可切换至标准模式或尝试直接订阅其原生 RSS）"
            return VisualSnapshotResponse(
                ok=False,
                url=clean_url,
                final_url=page.final_url or clean_url,
                status_code=page.status_code,
                level_used=page.level_used,
                error=f"目标网页返回 HTTP {page.status_code} ({page.blocked_reason or 'error'}){hint}",
                latency_ms=int((time.monotonic() - t0) * 1000),
            )

        raw_html = page.html or ""
        if len(raw_html) > 3 * 1024 * 1024:
            raw_html = raw_html[: 3 * 1024 * 1024]
        final_url = page.final_url or clean_url

        warnings: list[str] = []
        if page.needs_js and page.level_used == "L1":
            warnings.append("检测到该页面可能依赖前端 JS 动态渲染；若画布内容不完整，可启用 L2/L3 渲染引擎或使用伴侣扩展推送。")

        def _process_snapshot() -> tuple[str, str, str, str, dict[str, dict[str, str]], list[WorkerItem], str]:
            title, desc = extract_page_metadata(raw_html, final_url)
            snap_html = sanitize_visual_snapshot(raw_html, final_url)
            sug_sel = ""
            sug_fields: dict[str, dict[str, str]] = {}
            sug_items: list[WorkerItem] = []
            sug_yaml = ""
            if req.auto_suggest:
                guess = _detect_dom_article_cluster(raw_html)
                if guess and guess.get("item_selector"):
                    sug_sel = str(guess["item_selector"])
                    sug_fields = dict(guess.get("fields") or {})
                    sug_items, sug_yaml, _ = build_visual_recipe_and_extract(
                        url=clean_url,
                        final_url=final_url,
                        raw_html=raw_html,
                        item_selector=sug_sel,
                        fields=sug_fields,
                        name=title,
                        description=desc,
                        level_used=page.level_used,
                    )
            return title, desc, snap_html, sug_sel, sug_fields, sug_items, sug_yaml

        title, desc, snap_html, sug_sel, sug_fields, sug_items, sug_yaml = await asyncio.to_thread(_process_snapshot)
        return VisualSnapshotResponse(
            ok=True,
            url=clean_url,
            final_url=final_url,
            title=title,
            description=desc,
            level_used=page.level_used,
            status_code=page.status_code,
            snapshot_html=snap_html,
            raw_html=raw_html,
            suggested_item_selector=sug_sel,
            suggested_fields=sug_fields,
            suggested_items=sug_items[:25],
            suggested_recipe_yaml=sug_yaml,
            warnings=warnings,
            latency_ms=int((time.monotonic() - t0) * 1000),
        )

    @app.post("/v1/visual/extract", response_model=VisualExtractResponse, dependencies=[Depends(verify_token)])
    async def handle_visual_extract(req: VisualExtractRequest) -> VisualExtractResponse:
        t0 = time.monotonic()
        raw_html = req.raw_html or ""
        final_url = req.final_url or req.url
        level_used = req.level_used or "L1"

        if not raw_html.strip():
            try:
                clean_url = await validate_public_http_url(req.url)
                headers = req.credentials.headers if req.credentials else None
                cookies = req.credentials.cookies if req.credentials else ""
                proxy_url = (req.credentials.proxy_url if req.credentials and req.credentials.proxy_url else req.proxy_url) or ""
                page = await fetch_with_escalation(
                    clean_url,
                    settings,
                    pool,
                    min_level=level_used if level_used in {"L1", "L2", "L3a", "L3b"} else "L1",
                    max_level="L3b" if settings.browser_enabled else ("L2" if settings.lightpanda_cdp_url else "L1"),
                    headers=headers,
                    cookies=cookies,
                    proxy_url=proxy_url,
                )
                raw_html = page.html or ""
                final_url = page.final_url or clean_url
                level_used = page.level_used
            except Exception as exc:
                return VisualExtractResponse(ok=False, error=f"重新拉取页面失败：{exc}", latency_ms=int((time.monotonic() - t0) * 1000))

        items, recipe_yaml, warnings = await asyncio.to_thread(
            build_visual_recipe_and_extract,
            url=req.url,
            final_url=final_url,
            raw_html=raw_html,
            item_selector=req.item_selector,
            fields=req.fields,
            name=req.name,
            description=req.description,
            level_used=level_used,
            full_text=req.full_text,
            proxy_media=req.proxy_media,
            max_items=req.max_items,
        )
        return VisualExtractResponse(
            ok=True,
            items=items,
            recipe_yaml=recipe_yaml,
            warnings=warnings,
            latency_ms=int((time.monotonic() - t0) * 1000),
        )

    return app


def _request_budget_seconds(raw_ms: Optional[str], *, default: float) -> float:
    """Converts the control plane's X-RSSBar-Budget-Ms header into a local deadline with a safety margin."""
    try:
        ms = int(str(raw_ms or "").strip())
    except ValueError:
        return default
    if ms <= 0:
        return default
    return max(3.0, min(ms / 1000.0 - 1.5, 300.0))


def _clamp_max_items(raw: Any, *, default: int) -> int:
    try:
        val = int(raw) if raw not in (None, "") else default
    except (TypeError, ValueError):
        val = default
    return max(1, min(val, 100))


def _safe_parse_social_url(url: str) -> Optional[SocialTarget]:
    """parse_social_url hardened against malformed input (e.g. 'http://[abc' raises ValueError in urlparse)."""
    try:
        return parse_social_url(url or "")
    except Exception:
        return None


def _build_social_target(url: str, extract_cfg: dict[str, Any]) -> Optional[SocialTarget]:
    src = str(extract_cfg.get("source") or "").strip()
    raw_opts = extract_cfg.get("options")
    extra_opts = {str(k): str(v) for k, v in raw_opts.items()} if isinstance(raw_opts, dict) else {}
    if ":" in src:
        parts = src.split(":", 2)
        if len(parts) == 3:
            platform, target_type, target_id = parts
            domain_map = {
                "x": "x.com",
                "xiaohongshu": "xiaohongshu.com",
                "zhihu": "zhihu.com",
                "wechat_mp": "mp.weixin.qq.com",
                "bluesky": "bsky.app",
                "telegram": "t.me",
            }
            return SocialTarget(
                platform=platform,
                target_type=target_type,
                target_id=target_id,
                url=url,
                domain=domain_map.get(platform, ""),
                extra=extra_opts,
            )
    parsed = _safe_parse_social_url(url)
    if parsed is not None and extra_opts:
        parsed.extra.update(extra_opts)
    return parsed


def _build_social_recipe_yaml(
    target: SocialTarget,
    *,
    name: str,
    description: str,
    level: str,
    full_text: bool,
    proxy_media: bool,
) -> str:
    import re

    rec_id = re.sub(r"[^a-z0-9]+", "-", f"{target.platform}-{target.target_type}-{target.target_id}".lower()).strip("-")
    extract_block: dict[str, Any] = {
        "strategy": "social_adapter",
        "source": f"{target.platform}:{target.target_type}:{target.target_id}",
    }
    if target.extra:
        extract_block["options"] = dict(target.extra)
    rec = {
        "id": rec_id[:48] or f"{target.platform}-feed",
        "name": name,
        "description": description,
        "version": 1,
        "match": {"url": target.url, "domains": [target.domain]},
        "fetch": {
            "min_level": level or "L1",
            "max_level": "L3a",
            "tls_profile": "chrome124",
            "egress": "direct",
            "poll_interval": "adaptive",
        },
        "extract": extract_block,
        "enrich": {
            "full_text": full_text,
            "extractor": "trafilatura",
            "proxy_media": proxy_media,
            "max_items": 25,
        },
        "health": {
            "min_items": 1,
            "auto_heal": False,
        },
    }
    return yaml.safe_dump(rec, sort_keys=False, allow_unicode=True)


def _scoped_credentials(credentials: Any, source_url: str, target_url: str) -> tuple[Optional[dict[str, str]], str]:
    """Returns (headers, cookies) to use for target_url: full BYOC credentials only for same-site targets."""
    if not credentials:
        return None, ""
    headers = credentials.headers or None
    cookies = credentials.cookies or ""
    # Same-site AND TLS only: session cookies / tokens must never travel to other sites or over cleartext HTTP.
    if source_url and target_url.lower().startswith("https://") and same_site_domain(source_url, target_url):
        return headers, cookies
    return (strip_sensitive_headers(headers) or None), ""


async def _fetch_and_extract_fulltext(
    url: str,
    *,
    headers: Optional[dict[str, str]] = None,
    cookies: str = "",
    proxy_url: str = "",
    timeout: float = 12.0,
) -> FullTextResponse:
    try:
        page = await fetch_l1_tls(url, headers=headers, cookies=cookies, proxy_url=proxy_url, timeout=timeout, max_attempts=2)
        if page.status_code >= 400:
            return FullTextResponse(url=url, error=f"HTTP {page.status_code}")
        if page.blocked_reason:
            return FullTextResponse(url=url, error=f"blocked: {page.blocked_reason}")
        ft = await asyncio.to_thread(extract_full_text, page.html, page.final_url or url)
        return FullTextResponse(
            url=page.final_url or url,
            title=ft.title,
            author=ft.author,
            published_at=ft.published_at,
            image_url=ft.image_url,
            content_html=ft.content_html,
            content_text=ft.content_text,
            extractor=ft.extractor,
        )
    except Exception as exc:
        return FullTextResponse(url=url, error=str(exc))


async def _enrich_items_fulltext(
    items: list[WorkerItem],
    *,
    source_url: str = "",
    headers: Optional[dict[str, str]] = None,
    cookies: str = "",
    proxy_url: str = "",
) -> None:
    sem = asyncio.Semaphore(4)

    async def enrich_one(item: WorkerItem) -> None:
        if not item.canonical_url or len(item.content_text) > 600:
            return
        # Strictly isolate BYOC cookies & auth headers to same-site article domains only!
        allow_auth = bool(source_url) and same_site_domain(source_url, item.canonical_url)
        item_headers = headers if allow_auth else strip_sensitive_headers(headers)
        item_cookies = cookies if allow_auth else ""
        async with sem:
            try:
                res = await _fetch_and_extract_fulltext(
                    item.canonical_url, headers=item_headers, cookies=item_cookies, proxy_url=proxy_url, timeout=12.0
                )
                if res.content_html:
                    item.content_html = res.content_html
                    item.content_text = res.content_text
                if not item.author and res.author:
                    item.author = res.author
                if not item.image_url and res.image_url:
                    item.image_url = res.image_url
            except Exception as exc:
                logger.debug("fulltext enrich failed for %s: %s", item.canonical_url, exc)

    await asyncio.gather(*(enrich_one(it) for it in items))


app = create_app()
