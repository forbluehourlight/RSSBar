from __future__ import annotations

import json
import time
from datetime import datetime, timezone

import pytest

from app.config import Settings
from app.fetchers.browser import BrowserPool
from app.fetchers.http_tls import FetchedPage
from app.models.schemas import WorkerItem
from app.social import x_twitter as X
from app.social.base import parse_social_url


@pytest.fixture(autouse=True)
def _reset_x_state(monkeypatch: pytest.MonkeyPatch):
    X.clear_x_caches()
    monkeypatch.delenv("X_GRAPHQL_QUERY_IDS", raising=False)
    monkeypatch.delenv("X_GRAPHQL_MANIFEST_URL", raising=False)
    monkeypatch.delenv("X_HYDRATE_LIMIT", raising=False)
    yield
    X.clear_x_caches()


def _page(url: str, status: int = 200, *, json_data=None, html: str = "") -> FetchedPage:
    return FetchedPage(url=url, final_url=url, status_code=status, json_data=json_data, html=html)


def _settings() -> Settings:
    return Settings(profile="lite", browser_enabled=False)


# ---------------------------------------------------------------------------
# 1. GraphQL queryId discovery: no placeholders, manifest + bundle layering, coalesced refresh, feature learning
# ---------------------------------------------------------------------------


def test_default_query_ids_are_well_formed_and_cover_all_ops() -> None:
    legacy_placeholders = {"E3opIU6bubble876543210", "bt4IlYdq4206_410467500", "2P6S64K8385_813148200"}
    for op, qid in X._DEFAULT_GQL_QUERY_IDS.items():
        assert X._GQL_QID_RE.fullmatch(qid), (op, qid)
        assert qid not in legacy_placeholders
    for op in ("UserTweets", "UserTweetsAndReplies", "UserMedia", "ListLatestTweetsTimeline", "SearchTimeline", "TweetDetail", "UserByScreenName"):
        assert op in X._DEFAULT_GQL_QUERY_IDS


@pytest.mark.asyncio
async def test_manifest_and_bundle_layering_with_env_override(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[str] = []
    manifest = {
        "graphql": {
            "UserTweets": {"queryId": "ManifestUserTweets0001", "features": {"new_flag_enabled": True, "bad": "x"}},
            "TweetDetail": {"queryId": "ManifestTweetDetail001", "features": {}},
            "NotUsedOp": {"queryId": "IgnoredIgnoredIgnored1"},
        }
    }
    entry_html = '<script src="https://abs.twimg.com/responsive-web/client-web/main.abc123.js"></script>'
    main_js = 'e.exports={queryId:`BundleUserTweets00001`,operationName:`UserTweets`,operationType:`query`};' \
              '"endpoints.UserTimeline":"9f8e7d6",'
    lazy_js = 'operationName:"UserMedia",operationType:"query",queryId:"BundleUserMedia000001"'

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        calls.append(url)
        if "TwitterInternalAPIDocument" in url:
            return _page(url, json_data=manifest)
        if url.startswith("https://x.com/home") or url.startswith("https://x.com/explore"):
            return _page(url, html=entry_html)
        if url.endswith("main.abc123.js"):
            return _page(url, html=main_js)
        if "endpoints.UserTimeline.9f8e7d6a.js" in url:
            return _page(url, html=lazy_js)
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    monkeypatch.setenv("X_GRAPHQL_QUERY_IDS", json.dumps({"SearchTimeline": "EnvSearchTimeline0001", "Bad": "short"}))

    ids = await X._get_gql_query_ids("", cookies="auth_token=a; ct0=b")
    assert ids["UserTweets"] == "BundleUserTweets00001"  # live bundle beats manifest
    assert ids["UserMedia"] == "BundleUserMedia000001"  # resolved from lazy endpoint chunk map
    assert ids["TweetDetail"] == "ManifestTweetDetail001"  # manifest fills gaps
    assert ids["SearchTimeline"] == "EnvSearchTimeline0001"  # env override wins
    assert ids["UserByScreenName"] == X._DEFAULT_GQL_QUERY_IDS["UserByScreenName"]  # baseline fallback
    assert "NotUsedOp" not in ids
    feats = X._gql_features_for("UserTweets", {"base_flag": False})
    assert feats["new_flag_enabled"] is True and feats["base_flag"] is False and "bad" not in feats
    assert set(X.get_x_channel_diagnostics()["gql_ids_sources"]) == {"bundle", "manifest"}

    # Fresh cache: no further network calls
    n = len(calls)
    await X._get_gql_query_ids("", cookies="auth_token=a; ct0=b")
    assert len(calls) == n
    # Forced refreshes are coalesced (max 1 per 10 min)
    await X._get_gql_query_ids("", cookies="auth_token=a; ct0=b", force_refresh=True)
    m = len(calls)
    await X._get_gql_query_ids("", cookies="auth_token=a; ct0=b", force_refresh=True)
    assert len(calls) == m


@pytest.mark.asyncio
async def test_manifest_list_format_and_disable_switch(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        return _page(url, json_data=[{"operationName": "UserTweets", "queryId": "ListFormatUserTweets1"}])

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    monkeypatch.setenv("X_GRAPHQL_MANIFEST_URL", "https://example.com/ops.json")
    assert await X._fetch_gql_manifest("") == {"UserTweets": "ListFormatUserTweets1"}
    monkeypatch.setenv("X_GRAPHQL_MANIFEST_URL", "off")
    assert await X._fetch_gql_manifest("") == {}


@pytest.mark.asyncio
async def test_graphql_learns_missing_features_and_rotates_on_404(monkeypatch: pytest.MonkeyPatch) -> None:
    seen_features: list[dict] = []
    gql_hits: list[str] = []
    tweet_payload = {
        "data": {"user": {"result": {"timeline_v2": {"timeline": {"instructions": [{"entries": [{"content": {"itemContent": {"tweet_results": {"result": {
            "rest_id": "2200000000000000100",
            "core": {"user_results": {"result": {"legacy": {"screen_name": "tester", "name": "Tester"}}}},
            "legacy": {"id_str": "2200000000000000100", "full_text": "self-healed", "created_at": "Sun Dec 13 08:00:00 +0000 2026"},
        }}}}}]}]}}}}}
    }

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if "api.fxtwitter.com/tester" in url:
            return _page(url, json_data={"user": {"id": "42", "screen_name": "tester", "name": "Tester"}})
        if "TwitterInternalAPIDocument" in url:
            return _page(url, json_data={"graphql": {"UserTweets": {"queryId": "RotatedUserTweets0001", "features": {}}}})
        if "/i/api/graphql/" in url:
            gql_hits.append(url)
            from urllib.parse import parse_qs, urlparse

            feats = json.loads(parse_qs(urlparse(url).query)["features"][0])
            seen_features.append(feats)
            if f"/{X._DEFAULT_GQL_QUERY_IDS['UserTweets']}/" in url:
                return _page(url, 404)
            if "shiny_new_flag" not in feats:
                return _page(url, 400, json_data={"errors": [{"message": "The following features cannot be null: shiny_new_flag, other_flag_two"}]})
            return _page(url, json_data=tweet_payload)
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    # Pretend the dynamic cache was just populated with the (now rotated) baseline id
    X._GQL_ID_CACHE.update({"UserTweets": X._DEFAULT_GQL_QUERY_IDS["UserTweets"]})
    X._GQL_ID_REFRESHED_AT = time.monotonic()

    res = await X.fetch_x(parse_social_url("https://x.com/tester"), _settings(), BrowserPool(_settings()), cookies="auth_token=t1; ct0=c1")
    assert res.items and "self-healed" in res.items[0].content_text
    assert any("/RotatedUserTweets0001/" in u for u in gql_hits)
    assert seen_features[-1].get("shiny_new_flag") is True and seen_features[-1].get("other_flag_two") is True


# ---------------------------------------------------------------------------
# 2. SSR Relay: multi-strategy decoding, legacy schema, isSsrDisabled parking
# ---------------------------------------------------------------------------

_SSR_TWEET = {
    "__typename": "Tweet",
    "rest_id": "2134000000000000001",
    "core": {"user_results": {"result": {"legacy": {"screen_name": "demo", "name": "Demo"}}}},
    "legacy": {"id_str": "2134000000000000001", "full_text": "legacy-schema tweet", "created_at": "Fri Dec 18 10:00:00 +0000 2026"},
}


def test_relay_blob_extraction_variants_and_legacy_schema() -> None:
    blob = {"data": {"user": {"result": {"rest_id": "77", "legacy": {"screen_name": "demo", "name": "Demo", "description": "bio"}}}, "timeline": {"entries": [_SSR_TWEET]}}}
    stringified = json.dumps(json.dumps(blob))
    variants = [
        f"<script>$R[1]={{kind:0,value:{stringified}}}</script>",
        f'<script>self.push({{"value":{stringified}}})</script>',
        f'<script type="application/json">{json.dumps(blob)}</script>',
    ]
    for html in variants:
        blobs = X._extract_tsr_relay_blobs(html)
        assert len(blobs) == 1, html[:60]
        meta, items = X.parse_x_ssr_relay_html(html, handle="demo")
        assert meta["id"] == "77" and meta["description"] == "bio"
        assert len(items) == 1 and "legacy-schema tweet" in items[0].content_text
        assert items[0].published_at.startswith("2026-12-18")


@pytest.mark.asyncio
async def test_ssr_disabled_parks_channel_per_egress(monkeypatch: pytest.MonkeyPatch) -> None:
    ssr_calls: list[str] = []

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if url.startswith("https://x.com/"):
            ssr_calls.append(kwargs.get("proxy_url", ""))
            return _page(url, html='<script>window.__INITIAL_DATA__={"isSsrDisabled":true}</script>')
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    s, pool = _settings(), BrowserPool(_settings())
    tgt = parse_social_url("https://x.com/demo")
    r1 = await X.fetch_x(tgt, s, pool, proxy_url="http://proxy-a:8080")
    assert not r1.items and any("isSsrDisabled" in n for n in r1.notes)
    await X.fetch_x(tgt, s, pool, proxy_url="http://proxy-a:8080")
    assert ssr_calls.count("http://proxy-a:8080") == 1  # parked for this egress
    await X.fetch_x(tgt, s, pool, proxy_url="http://proxy-b:8080")
    assert ssr_calls.count("http://proxy-b:8080") == 1  # other egress unaffected
    assert X._SSR_HEALTH["state"] == "disabled"
    diag = X.get_x_channel_diagnostics(s)
    assert diag["ssr_relay_ready"] is True  # default (direct) egress is not parked
    assert all("proxy-a" not in k for k in diag["cooldowns"])


# ---------------------------------------------------------------------------
# 3 + 4. Hydration budget/cache and anonymous single-status chain
# ---------------------------------------------------------------------------


def test_syndication_token_matches_v8_number_to_string() -> None:
    # Reference values computed with Node.js: ((Number(id)/1e15)*Math.PI).toString(36).replace(/(0+|\.)/g, "")
    assert X._syndication_tweet_token("1585341984679469056") == "3uchycv2wqc"
    assert X._syndication_tweet_token("20") == "6dq1a2xwd93"
    assert X._syndication_tweet_token("2134053666172940345") == "568bs7fxngt"


@pytest.mark.asyncio
async def test_status_chain_falls_back_to_vxtwitter(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if "api.fxtwitter.com/2/status/" in url:
            return _page(url, 503)
        if "api.fxtwitter.com" in url:
            return _page(url, 500)
        if "api.vxtwitter.com" in url:
            return _page(url, json_data={
                "tweetID": "2134053666172940345", "text": "vx fallback works", "user_name": "OpenAI", "user_screen_name": "OpenAI",
                "date_epoch": 1797633017, "media_extended": [{"type": "image", "url": "https://pbs.twimg.com/media/a.jpg"}],
                "qrt": {"tweetID": "1", "text": "quoted", "user_name": "Q", "user_screen_name": "q"},
            })
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    res = await X.fetch_x(parse_social_url("https://x.com/OpenAI/status/2134053666172940345"), _settings(), BrowserPool(_settings()))
    assert len(res.items) == 1 and "vx fallback works" in res.items[0].content_text
    assert res.items[0].image_url.endswith("a.jpg") and "<blockquote" in res.items[0].content_html
    assert any("fx_status" in n for n in res.notes)
    # 503 parked the v2 provider (gateway outage), the plain 500 did NOT park v1
    assert X._is_in_cooldown("fx_status_v2") and not X._is_in_cooldown("fx_status")


@pytest.mark.asyncio
async def test_hydration_budget_cache_and_repost_context(monkeypatch: pytest.MonkeyPatch) -> None:
    fx_calls: list[str] = []

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        fx_calls.append(url)
        tid = url.rsplit("/", 1)[-1]
        return _page(url, json_data={"tweet": {"id": tid, "text": "FULL LONG BODY " * 20, "author": {"screen_name": "a", "name": "A"}, "created_at": "Fri Dec 18 10:00:00 +0000 2026"}})

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    items = [
        X._build_tweet_item("a", "A", str(2134000000000000000 + i), "truncated preview… https://t.co/x", "2026-12-18T12:00:00+00:00", [], retweeted_by="Bob" if i == 0 else "")
        for i in range(12)
    ]
    out = await X._hydrate_truncated_tweets(list(items), "")
    assert len(fx_calls) == 8  # default adaptive budget
    assert sum("FULL LONG BODY" in it.content_text for it in out) == 8
    assert out[0].title.startswith("🔁") and "转发自" in out[0].content_html  # repost banner preserved
    assert out[0].published_at == items[0].published_at and out[0].published_at.startswith("2026-12-18T12")
    fx_calls.clear()
    out2 = await X._hydrate_truncated_tweets(list(items), "")
    assert len(fx_calls) == 4  # 8 served from cache, only the remaining 4 fetched
    assert all("FULL LONG BODY" in it.content_text for it in out2)


# ---------------------------------------------------------------------------
# 5. FxTwitter v2 zero-login timeline
# ---------------------------------------------------------------------------

_FX_TIMELINE = {
    "code": 200,
    "results": [
        {"type": "status", "id": "2134079572580925453", "text": "own fresh post", "created_at": "Fri Dec 18 23:00:00 +0000 2026",
         "author": {"id": "12", "screen_name": "jack", "name": "Jack D", "description": "bio"}, "replying_to": None,
         "media": {"all": [{"type": "photo", "url": "https://pbs.twimg.com/media/p.jpg"}]}},
        {"type": "status", "id": "2133967751622410679", "text": "reposted post", "created_at": "Fri Dec 18 16:48:53 +0000 2026",
         "author": {"id": "9", "screen_name": "other", "name": "Other"}, "reposted_by": {"id": "12", "name": "jack", "screen_name": "jack"},
         "media": {"all": [{"type": "video", "url": "https://video.twimg.com/v.mp4", "thumbnail_url": "https://pbs.twimg.com/t.jpg"}]}},
        {"type": "status", "id": "2133946137488892208", "text": "a reply", "created_at": "Fri Dec 18 15:23:00 +0000 2026",
         "author": {"id": "12", "screen_name": "jack", "name": "jack"}, "replying_to": {"screen_name": "x", "status": "1"}, "media": {}},
    ],
}


@pytest.mark.asyncio
async def test_fxtwitter_timeline_channel_filters_and_order(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        if url.startswith("https://x.com/"):
            return _page(url, html="<html>no ssr</html>")
        if "api.fxtwitter.com/2/profile/jack/statuses" in url:
            return _page(url, json_data=_FX_TIMELINE)
        return _page(url, 404)

    monkeypatch.setattr(X, "fetch_l1_tls", fake_fetch)
    s, pool = _settings(), BrowserPool(_settings())
    res = await X.fetch_x(parse_social_url("https://x.com/jack"), s, pool)
    assert [it.canonical_url.rsplit("/", 1)[-1] for it in res.items] == ["2134079572580925453", "2133967751622410679", "2133946137488892208"]
    assert res.title == "Jack D (@jack) / X" and res.description == "bio"
    assert res.items[1].title.startswith("🔁") and res.items[1].enclosure_url.endswith("v.mp4")
    assert res.items[0].image_url.endswith("p.jpg")
    assert any("FxTwitter v2" in n for n in res.notes)
    assert X._SSR_HEALTH["state"] == "schema_miss"

    X.clear_x_caches()
    tgt = parse_social_url("https://x.com/jack")
    tgt.extra = {"exclude_retweets": "1", "exclude_replies": "1"}
    res2 = await X.fetch_x(tgt, s, pool)
    assert [it.canonical_url.rsplit("/", 1)[-1] for it in res2.items] == ["2134079572580925453"]


# ---------------------------------------------------------------------------
# 6. Pinned-aware stale cliff guard
# ---------------------------------------------------------------------------

_NOW = datetime(2026, 12, 19, tzinfo=timezone.utc)


def _wi(tid: str, date: str) -> WorkerItem:
    return WorkerItem(title=tid, canonical_url=f"https://x.com/u/status/{tid}", published_at=date)


def test_stale_cliff_ignores_old_pinned_and_scans_all_gaps() -> None:
    items = [
        _wi("900", "2024-03-01T00:00:00+00:00"),  # old pinned tweet surfacing first
        _wi("903", "2026-12-18T00:00:00+00:00"),
        _wi("902", "2026-12-10T00:00:00+00:00"),
        _wi("901", "2026-11-30T00:00:00+00:00"),
        _wi("800", "2025-09-01T00:00:00+00:00"),  # top-liked archive starts here
        _wi("700", "2025-05-01T00:00:00+00:00"),
    ]
    kept, clipped = X._filter_stale_top_liked_cliff(items, pinned_ids={"900"}, now=_NOW)
    assert clipped is True
    assert [it.title for it in kept] == ["903", "902", "901"]


def test_stale_cliff_keeps_inactive_account_history_and_uses_snowflake_fallback() -> None:
    inactive = [_wi("3", "2025-01-01T00:00:00+00:00"), _wi("2", "2024-06-01T00:00:00+00:00")]
    kept, clipped = X._filter_stale_top_liked_cliff(inactive, now=_NOW)
    assert clipped is False and len(kept) == 2

    recent_id = str(((int(_NOW.timestamp() * 1000) - X._TWITTER_EPOCH_MS - 86_400_000) << 22))
    old_id = str(((int(datetime(2025, 6, 1, tzinfo=timezone.utc).timestamp() * 1000) - X._TWITTER_EPOCH_MS) << 22))
    undated = [_wi(recent_id, ""), _wi(old_id, "not-a-date")]
    kept2, clipped2 = X._filter_stale_top_liked_cliff(undated, now=_NOW)
    assert clipped2 is True and [it.title for it in kept2] == [recent_id]


def test_syndication_pinned_ids_extraction() -> None:
    entries = [
        {"entry_id": "tweet-1", "content": {"tweet": {"id_str": "1", "user": {"pinned_tweet_ids_str": ["555"]}}}},
        {"entry_id": "pinned-tweet-9", "content": {"tweet": {"id_str": "9", "user": {}}}},
    ]
    assert X._extract_syndication_pinned_ids(entries) == {"555", "9"}


# ---------------------------------------------------------------------------
# 7. Scoped circuit breakers with exponential backoff
# ---------------------------------------------------------------------------


def test_scoped_cooldowns_backoff_and_redaction() -> None:
    a = X._ck("syndication_uid", egress="http://user:pass@proxy-a:1080")
    b = X._ck("syndication_uid", egress="http://proxy-b:1080")
    assert a != b and "proxy" not in a and "pass" not in a
    assert X._ck("syndication_uid") == "syndication_uid"

    d1 = X._trip_cooldown(a, 120.0)
    d2 = X._trip_cooldown(a, 120.0)
    d3 = X._trip_cooldown(a, 120.0)
    assert (d1, d2, d3) == (120.0, 240.0, 480.0)
    assert X._is_in_cooldown(a) and not X._is_in_cooldown(b) and not X._is_in_cooldown("syndication_uid")
    for _ in range(10):
        dmax = X._trip_cooldown(a, 120.0)
    assert dmax == X._COOLDOWN_MAX_SEC

    acc1 = X._ck("gql_byoc", account="auth-token-one")
    acc2 = X._ck("gql_byoc", account="auth-token-two")
    X._trip_cooldown(acc1, 180.0)
    assert X._is_in_cooldown(acc1) and not X._is_in_cooldown(acc2)

    diag = X.get_x_channel_diagnostics(_settings())
    keys = " ".join(diag["cooldowns"].keys())
    assert "syndication_uid@scope#1" in keys and "gql_byoc@scope#1" in keys
    assert "auth-token" not in keys and "proxy-a" not in keys and X._fp("auth-token-one") not in keys
    assert diag["syndication_uid_ready"] is True  # direct egress unaffected

    X._note_success(a)
    assert not X._is_in_cooldown(a)
    assert X._trip_cooldown(a, 120.0) == 120.0  # strikes reset after success
