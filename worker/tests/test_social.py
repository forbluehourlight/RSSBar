from __future__ import annotations

import json
import pytest
import yaml

from app.extractors.fulltext import extract_full_text
from app.social.base import extract_initial_state_from_html, parse_social_url, sanitize_js_initial_state
from app.social.wechat import parse_wechat_appmsgpublish, parse_wechat_article_html
from app.social.x_twitter import (
    _filter_stale_top_liked_cliff,
    clear_x_caches,
    fetch_x,
    get_x_channel_diagnostics,
    parse_fxtwitter_tweet,
    parse_syndication_entries,
    parse_x_graphql_usertweets,
    parse_x_ssr_relay_html,
)
from app.social.xiaohongshu import parse_xhs_api_notes, parse_xhs_initial_state
from app.social.zhihu import parse_zhihu_hot_list, parse_zhihu_ssr_initial_data, parse_zhihu_v4_items


def test_parse_social_url_routing() -> None:
    assert parse_social_url("https://x.com/karpathy").platform == "x"  # type: ignore[union-attr]
    assert parse_social_url("https://twitter.com/OpenAI").target_id == "OpenAI"  # type: ignore[union-attr]

    x_list = parse_social_url("https://x.com/i/lists/1585430245762441216?exclude_retweets=1")
    assert x_list is not None and x_list.platform == "x" and x_list.target_type == "list"
    assert x_list.target_id == "1585430245762441216" and x_list.extra.get("exclude_retweets") == "1"

    x_search = parse_social_url("https://x.com/search?q=DeepSeek%20AI")
    assert x_search is not None and x_search.target_type == "search" and x_search.target_id == "DeepSeek AI"

    x_tag = parse_social_url("https://x.com/hashtag/OpenSource")
    assert x_tag is not None and x_tag.target_type == "search" and x_tag.target_id == "#OpenSource"

    x_status = parse_social_url("https://x.com/OpenAI/status/2131466959531442389")
    assert x_status is not None and x_status.target_type == "status" and x_status.target_id == "2131466959531442389"
    assert x_status.extra.get("handle") == "OpenAI"

    x_media = parse_social_url("https://x.com/OpenAI/media")
    assert x_media is not None and x_media.target_type == "media" and x_media.extra.get("media_only") == "1"

    x_rep = parse_social_url("https://x.com/OpenAI/with_replies")
    assert x_rep is not None and x_rep.target_type == "replies" and x_rep.extra.get("include_replies") == "1"

    x_uid = parse_social_url("https://x.com/i/user/4398626122")
    assert x_uid is not None and x_uid.target_type == "profile" and x_uid.extra.get("user_id") == "4398626122"

    x_scheme = parse_social_url("x://list/99887766")
    assert x_scheme is not None and x_scheme.target_type == "list" and x_scheme.target_id == "99887766"

    xhs = parse_social_url("https://www.xiaohongshu.com/user/profile/5f3a1234567890abcdef")
    assert xhs is not None and xhs.platform == "xiaohongshu" and xhs.target_id == "5f3a1234567890abcdef"

    zh_col = parse_social_url("https://zhuanlan.zhihu.com/c_123456")
    assert zh_col is not None and zh_col.platform == "zhihu" and zh_col.target_type == "column" and zh_col.target_id == "c_123456"

    zh_hot = parse_social_url("https://www.zhihu.com/hot")
    assert zh_hot is not None and zh_hot.platform == "zhihu" and zh_hot.target_type == "hot"

    wx_acc = parse_social_url("wechat://MzI3ODk0MTIzNA==")
    assert wx_acc is not None and wx_acc.platform == "wechat_mp" and wx_acc.target_type == "account" and wx_acc.target_id == "MzI3ODk0MTIzNA=="

    wx_art = parse_social_url("https://mp.weixin.qq.com/s/abcdef123456")
    assert wx_art is not None and wx_art.platform == "wechat_mp" and wx_art.target_type == "article"

    bsky = parse_social_url("https://bsky.app/profile/bsky.app")
    assert bsky is not None and bsky.platform == "bluesky" and bsky.target_id == "bsky.app"


def test_x_syndication_and_graphql_parsers() -> None:
    syn_entries = [
        {
            "content": {
                "tweet": {
                    "id_str": "1888888888",
                    "full_text": "Building resilient open syndication engines in 2026!",
                    "created_at": "Thu Dec 10 08:00:00 +0000 2026",
                    "user": {"screen_name": "karpathy", "name": "Andrej Karpathy"},
                    "extended_entities": {"media": [{"media_url_https": "https://pbs.twimg.com/media/abc.jpg"}]},
                }
            }
        }
    ]
    items = parse_syndication_entries(syn_entries, "karpathy")
    assert len(items) == 1
    assert items[0].canonical_url == "https://x.com/karpathy/status/1888888888"
    assert items[0].image_url == "https://pbs.twimg.com/media/abc.jpg"

    gql_payload = {
        "data": {
            "user": {
                "result": {
                    "timeline_v2": {
                        "timeline": {
                            "instructions": [
                                {
                                    "entries": [
                                        {
                                            "content": {
                                                "itemContent": {
                                                    "tweet_results": {
                                                        "result": {
                                                            "__typename": "TweetWithVisibilityResults",
                                                            "tweet": {
                                                                "rest_id": "1999999999",
                                                                "core": {
                                                                    "user_results": {
                                                                        "result": {"legacy": {"screen_name": "openai", "name": "OpenAI"}}
                                                                    }
                                                                },
                                                                "legacy": {
                                                                    "id_str": "1999999999",
                                                                    "full_text": "GraphQL UserTweets XHR intercept works cleanly!",
                                                                    "created_at": "Thu Dec 10 09:00:00 +0000 2026",
                                                                },
                                                            },
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    ]
                                }
                            ]
                        }
                    }
                }
            }
        }
    }
    gql_items = parse_x_graphql_usertweets(gql_payload, "openai")
    assert len(gql_items) == 1
    assert gql_items[0].canonical_url == "https://x.com/openai/status/1999999999"
    assert "GraphQL UserTweets" in gql_items[0].content_text


def test_xiaohongshu_initial_state_undefined_sanitization_and_xsec_token() -> None:
    raw_html = """<html><head></head><body><script>
    window.__INITIAL_STATE__={"user":{"userPageData":{"basicInfo":{"nickname":"极客设计室","desc":undefined}},"notes":[[{"id":"6758abcd1234","xsecToken":"AB12CD34ef==","noteCard":{"displayTitle":"2026 极简桌面搭建灵感","type":"normal","user":{"nickname":"极客设计室"},"cover":{"urlDefault":"http://sns-webpic-qc.xhscdn.com/pic1.webp"},"interactInfo":{"likedCount":"1.2万"}}},{"id":"6758efgh5678","xsecToken":"XY99ZZ00==","noteCard":{"displayTitle":"自建 RSS 核心踩坑记录","type":"video","user":{"nickname":"极客设计室"},"cover":{"urlDefault":"https://sns-webpic-qc.xhscdn.com/pic2.webp"},"interactInfo":{"likedCount":"860"}}}]]}};
    </script></body></html>"""

    state = extract_initial_state_from_html(raw_html)
    assert isinstance(state, dict)
    nick, items = parse_xhs_initial_state(state, "uid123")
    assert nick == "极客设计室"
    assert len(items) == 2
    assert items[0].title == "2026 极简桌面搭建灵感"
    assert "xsec_token=AB12CD34ef" in items[0].canonical_url
    assert items[0].image_url == "https://sns-webpic-qc.xhscdn.com/pic1.webp"
    assert "[视频笔记]" in items[1].summary

    api_items = parse_xhs_api_notes(
        {
            "data": {
                "notes": [
                    {
                        "note_id": "9999aaaa",
                        "xsec_token": "TOK123",
                        "display_title": "XHR Intercepted XHS Note",
                        "user": {"nickname": "Tester"},
                        "cover": {"url_default": "https://sns-webpic-qc.xhscdn.com/c.webp"},
                    }
                ]
            }
        }
    )
    assert len(api_items) == 1 and "xsec_token=TOK123" in api_items[0].canonical_url


def test_zhihu_v4_hot_and_ssr_parsers() -> None:
    v4_rows = [
        {
            "type": "answer",
            "id": "3456789",
            "question": {"id": "12345", "title": "2026 年如何自建高可用 RSS 聚合引擎？"},
            "author": {"name": "系统架构师"},
            "excerpt": "核心在于多通道摄入与自适应提取...",
            "content": "<p>核心在于多通道摄入与自适应提取正文。</p>",
            "created_time": 1796889600,
        },
        {
            "type": "article",
            "id": "987654",
            "title": "深入剖析 Go + Python 混合架构",
            "url": "https://api.zhihu.com/articles/987654",
            "author": {"name": "技术专栏"},
            "excerpt": "1C1G VPS 也能跑稳...",
            "created": 1796880000,
        },
    ]
    items = parse_zhihu_v4_items(v4_rows)
    assert len(items) == 2
    assert items[0].canonical_url == "https://www.zhihu.com/question/12345/answer/3456789"
    assert items[1].canonical_url == "https://zhuanlan.zhihu.com/p/987654"

    hot_items = parse_zhihu_hot_list(
        [
            {
                "detail_text": "1280 万热度",
                "target": {"id": "55555", "title": "开源大模型最新基准测试", "excerpt": "详细对比结果", "created": 1796889600},
                "children": [{"thumbnail": "https://picx.zhimg.com/cover.jpg"}],
            }
        ]
    )
    assert len(hot_items) == 1
    assert "[1280 万热度]" in hot_items[0].summary
    assert hot_items[0].canonical_url == "https://www.zhihu.com/question/55555"

    ssr_html = '<html><script id="js-initialData" type="text/json">' + json.dumps(
        {"initialState": {"entities": {"articles": {"987654": v4_rows[1]}}}}
    ) + "</script></html>"
    ssr_items = parse_zhihu_ssr_initial_data(ssr_html)
    assert len(ssr_items) == 1 and ssr_items[0].title == "深入剖析 Go + Python 混合架构"


def test_wechat_appmsgpublish_and_article_data_src_rewrite() -> None:
    nested_payload = {
        "base_resp": {"ret": 0},
        "publish_page": json.dumps(
            {
                "publish_list": [
                    {
                        "publish_info": json.dumps(
                            {
                                "appmsgex": [
                                    {
                                        "aid": "2650000001_1",
                                        "title": "深度长文：下一代个人信息流架构",
                                        "link": "https://mp.weixin.qq.com/s/test123",
                                        "digest": "自适应自愈 RSS 核心引擎的架构演进",
                                        "cover": "https://mmbiz.qpic.cn/sz_mmbiz_jpg/cover1/0",
                                        "author_name": "架构前沿",
                                        "update_time": 1796889600,
                                    }
                                ]
                            }
                        )
                    }
                ]
            }
        ),
    }
    items = parse_wechat_appmsgpublish(nested_payload)
    assert len(items) == 1
    assert items[0].title == "深度长文：下一代个人信息流架构"
    assert items[0].canonical_url == "https://mp.weixin.qq.com/s/test123"
    assert items[0].image_url == "https://mmbiz.qpic.cn/sz_mmbiz_jpg/cover1/0"

    wx_html = """<!doctype html><html><body>
    <h1 id="activity-name">深度长文：下一代个人信息流架构</h1>
    <a id="js_name">架构前沿</a>
    <script>var ct = "1796889600"; var msg_cdn_url = "https://mmbiz.qpic.cn/cover.jpg";</script>
    <div id="js_content" style="visibility: hidden;">
      <p>这是一篇微信公众号完整正文，包含高清防盗链图片测试内容，长度足够触发微信专用正文清洗器。</p>
      <img data-src="https://mmbiz.qpic.cn/mmbiz_png/real_image_1/640" />
    </div></body></html>"""

    art = parse_wechat_article_html(wx_html, "https://mp.weixin.qq.com/s/test123")
    assert art.title == "深度长文：下一代个人信息流架构"
    assert art.author == "架构前沿"
    assert 'src="https://mmbiz.qpic.cn/mmbiz_png/real_image_1/640"' in art.content_html
    assert "data-src" not in art.content_html
    assert "visibility: hidden" not in art.content_html

    # Verify fulltext cascade automatically routes WeChat articles to `wechat_js_content`
    ft = extract_full_text(wx_html, "https://mp.weixin.qq.com/s/test123")
    assert ft.extractor == "wechat_js_content"
    assert 'src="https://mmbiz.qpic.cn/mmbiz_png/real_image_1/640"' in ft.content_html


def test_x_snowflake_sort_entities_quotes_retweets_videos_and_notetweets() -> None:
    # 1. Syndication entries out of chronological order (2023 pinned before 2026!) + HTML entity + t.co URL + RT + Quote + Video
    syn_entries = [
        {
            "content": {
                "tweet": {
                    "id_str": "1617979122625712128",
                    "full_text": "Pinned old tweet: Agency &gt; Intelligence https://t.co/abc123",
                    "created_at": "Tue Jan 24 20:14:18 +0000 2023",
                    "user": {"screen_name": "karpathy", "name": "Andrej Karpathy"},
                    "entities": {"urls": [{"url": "https://t.co/abc123", "expanded_url": "https://example.org/essay"}]},
                }
            }
        },
        {
            "content": {
                "tweet": {
                    "id_str": "2131500728103678032",
                    "full_text": "RT @orig: Shared post",
                    "created_at": "Fri Dec 11 21:25:49 +0000 2026",
                    "user": {"screen_name": "karpathy", "name": "Andrej Karpathy"},
                    "retweeted_status": {
                        "id_str": "2131499000000000000",
                        "full_text": "Original un-truncated retweet content!",
                        "user": {"screen_name": "orig", "name": "Original Author"},
                    },
                }
            }
        },
        {
            "content": {
                "tweet": {
                    "id_str": "2131479599213351401",
                    "full_text": "Fresh 2026 release with HD video &amp; quote!",
                    "created_at": "Fri Dec 11 20:01:52 +0000 2026",
                    "user": {"screen_name": "karpathy", "name": "Andrej Karpathy"},
                    "extended_entities": {
                        "media": [
                            {
                                "type": "video",
                                "media_url_https": "https://pbs.twimg.com/thumb.jpg",
                                "video_info": {
                                    "variants": [
                                        {"content_type": "video/mp4", "bitrate": 432000, "url": "https://video.twimg.com/low.mp4"},
                                        {"content_type": "video/mp4", "bitrate": 2176000, "url": "https://video.twimg.com/hd.mp4"},
                                    ]
                                },
                            }
                        ]
                    },
                    "quoted_tweet": {
                        "id_str": "2131400000000000001",
                        "full_text": "Quoted context here",
                        "user": {"screen_name": "helper", "name": "Helper"},
                    },
                }
            }
        },
    ]

    # Excluding retweets should drop the RT and sort 2026 BEFORE 2023!
    items_no_rt = parse_syndication_entries(syn_entries, "karpathy", exclude_retweets=True)
    assert len(items_no_rt) == 2
    assert items_no_rt[0].canonical_url.endswith("/2131479599213351401")
    assert items_no_rt[0].enclosure_url == "https://video.twimg.com/hd.mp4"
    assert items_no_rt[0].enclosure_type == "video/mp4"
    assert "<blockquote" in items_no_rt[0].content_html and "Quoted context here" in items_no_rt[0].content_html
    # Must NOT double-escape HTML entities (`&gt;` -> `>` in text, `&gt;` once in HTML, NEVER `&amp;gt;`)
    assert "Agency > Intelligence" in items_no_rt[1].content_text
    assert "&amp;gt;" not in items_no_rt[1].content_html
    assert "https://example.org/essay" in items_no_rt[1].content_html

    # Including retweets unwraps original author & text cleanly
    items_all = parse_syndication_entries(syn_entries, "karpathy", exclude_retweets=False)
    assert len(items_all) == 3
    assert "Original un-truncated retweet content!" in items_all[0].content_text
    assert "🔁" in items_all[0].title

    # 2. GraphQL long-form `note_tweet` extraction (prefers full note_tweet over truncated legacy.full_text!)
    gql_long = {
        "data": {
            "user": {
                "result": {
                    "timeline_v2": {
                        "timeline": {
                            "instructions": [
                                {
                                    "entries": [
                                        {
                                            "content": {
                                                "itemContent": {
                                                    "tweet_results": {
                                                        "result": {
                                                            "rest_id": "2200000000000000001",
                                                            "core": {
                                                                "user_results": {
                                                                    "result": {"legacy": {"screen_name": "openai", "name": "OpenAI"}}
                                                                }
                                                            },
                                                            "legacy": {
                                                                "id_str": "2200000000000000001",
                                                                "full_text": "Truncated preview…",
                                                                "created_at": "Sat Dec 12 10:00:00 +0000 2026",
                                                            },
                                                            "note_tweet": {
                                                                "note_tweet_results": {
                                                                    "result": {
                                                                        "text": "Full long-form Note Tweet body with > 280 characters preserved completely without truncation!",
                                                                        "entity_set": {"urls": []},
                                                                    }
                                                                }
                                                            },
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    ]
                                }
                            ]
                        }
                    }
                }
            }
        }
    }
    long_items = parse_x_graphql_usertweets(gql_long, "openai")
    assert len(long_items) == 1
    assert "preserved completely without truncation" in long_items[0].content_text

    # 3. FxTwitter X Article + Poll parser
    fx_item = parse_fxtwitter_tweet(
        {
            "id": "2200000000000000002",
            "text": "",
            "created_at": "Sat Dec 12 12:00:00 +0000 2026",
            "author": {"screen_name": "writer", "name": "Tech Writer"},
            "article": {
                "title": "Deep Dive Into Liquid Glass UI",
                "content": {"blocks": [{"text": "Paragraph one."}, {"text": "Paragraph two."}]},
                "cover_media": {"media_info": {"original_img_url": "https://pbs.twimg.com/cover.jpg"}},
            },
            "poll": {"choices": [{"label": "Light Glass", "percentage": 62}, {"label": "Dark Glass", "percentage": 38}]},
        }
    )
    assert fx_item is not None
    assert "Deep Dive Into Liquid Glass UI" in fx_item.content_text
    assert "Paragraph two." in fx_item.content_text
    assert "Light Glass (62%)" in fx_item.content_html
    assert fx_item.image_url == "https://pbs.twimg.com/cover.jpg"


@pytest.mark.asyncio
async def test_x_direct_byoc_graphql_and_circuit_breaker(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.config import Settings
    from app.fetchers.browser import BrowserPool
    from app.fetchers.http_tls import FetchedPage
    from app.social import x_twitter

    clear_x_caches()
    calls: list[str] = []

    async def fake_fetch(url: str, **kwargs):  # type: ignore[no-untyped-def]
        calls.append(url)
        if "api.fxtwitter.com/tester" in url:
            return FetchedPage(
                url=url,
                final_url=url,
                status_code=200,
                json_data={"user": {"id": "123456", "screen_name": "tester", "name": "Tester Pro", "description": "Bio"}},
            )
        if "/i/api/graphql/" in url and "/UserTweets" in url:
            assert kwargs.get("headers", {}).get("x-csrf-token") == "csrf_tok_ok"
            return FetchedPage(
                url=url,
                final_url=url,
                status_code=200,
                json_data={
                    "data": {
                        "user": {
                            "result": {
                                "timeline_v2": {
                                    "timeline": {
                                        "instructions": [
                                            {
                                                "entries": [
                                                    {
                                                        "content": {
                                                            "itemContent": {
                                                                "tweet_results": {
                                                                    "result": {
                                                                        "rest_id": "2200000000000000099",
                                                                        "core": {"user_results": {"result": {"legacy": {"screen_name": "tester", "name": "Tester Pro"}}}},
                                                                        "legacy": {
                                                                            "id_str": "2200000000000000099",
                                                                            "full_text": "Direct L1 GraphQL works on 1C1G VPS!",
                                                                            "created_at": "Sun Dec 13 08:00:00 +0000 2026",
                                                                        },
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }
                                                ]
                                            }
                                        ]
                                    }
                                }
                            }
                        }
                    }
                },
            )
        return FetchedPage(url=url, final_url=url, status_code=404)

    monkeypatch.setattr(x_twitter, "fetch_l1_tls", fake_fetch)
    settings = Settings(profile="lite", browser_enabled=False)
    pool = BrowserPool(settings)
    target = parse_social_url("https://x.com/tester")
    assert target is not None

    res = await fetch_x(target, settings, pool, cookies="auth_token=abc; ct0=csrf_tok_ok")
    assert len(res.items) == 1
    assert res.title == "Tester Pro (@tester) / X"
    assert "Direct L1 GraphQL works on 1C1G VPS!" in res.items[0].content_text
    assert any("GraphQL" in n for n in res.notes)

    # Second fetch must hit cached user_id (0 extra api.fxtwitter.com calls!)
    before_fx = sum(1 for u in calls if "api.fxtwitter.com" in u)
    res2 = await fetch_x(target, settings, pool, cookies="auth_token=abc; ct0=csrf_tok_ok")
    after_fx = sum(1 for u in calls if "api.fxtwitter.com" in u)
    assert len(res2.items) == 1 and before_fx == after_fx == 1
    diag = get_x_channel_diagnostics(settings)
    assert diag["cached_users"] >= 1
    clear_x_caches()


def test_x_ssr_relay_chronological_parser_and_stale_cliff_guard() -> None:
    relay_obj = {
        "data": {
            "user_result_by_screen_name": {
                "result": {
                    "__typename": "User",
                    "rest_id": "1669276256",
                    "core": {"screen_name": "op7418", "name": "歸藏(guizang.ai)"},
                    "profile_bio": {"description": "AI & Design"},
                    "timeline": {
                        "entries": [
                            {
                                "__typename": "Tweet",
                                "rest_id": "2132042011633144070",
                                "core": {"user_results": {"result": {"core": {"screen_name": "op7418", "name": "歸藏(guizang.ai)"}}}},
                                "details": {"created_at_ms": 1797153401000, "full_text": "https://t.co/1qxYMSt1DF"},
                                "article": {
                                    "article_results": {
                                        "result": {
                                            "title": "藏师傅的 6.3 Astra 玩法大全",
                                            "preview_text": "完整实战总结与提示词分享",
                                        }
                                    }
                                },
                                "url_entities": [{"url": "https://t.co/1qxYMSt1DF", "expanded_url": "https://x.com/i/article/123"}],
                                "media_entities2": [],
                            },
                            {
                                "__typename": "Tweet",
                                "rest_id": "2132064284654153919",
                                "core": {"user_results": {"result": {"core": {"screen_name": "op7418", "name": "歸藏(guizang.ai)"}}}},
                                "details": {"created_at_ms": 1797158711000, "full_text": "最新实时动态！"},
                                "quoted_tweet_results": {
                                    "result": {
                                        "__typename": "Tweet",
                                        "rest_id": "2131981965352116608",
                                        "core": {"user_results": {"result": {"core": {"screen_name": "thsottiaux", "name": "Tibo"}}}},
                                        "details": {"created_at_ms": 1797140000000, "full_text": "The 3X is permanent."},
                                        "media_entities2": [],
                                    }
                                },
                                "media_entities2": [
                                    {"type": "photo", "media_url_https": "https://pbs.twimg.com/media/fresh.jpg"}
                                ],
                            },
                        ]
                    },
                }
            }
        }
    }
    raw_js_str = json.dumps(json.dumps(relay_obj, ensure_ascii=False))
    html = f"<script>($R=>$R[19]={{kind:0,value:{raw_js_str}}})</script>"

    meta, items = parse_x_ssr_relay_html(html, handle="op7418")
    assert meta["name"] == "歸藏(guizang.ai)"
    assert meta["id"] == "1669276256"
    assert len(items) == 2
    # Must sort strictly newest-first by Snowflake ID (2132064... before 2132042...)
    assert items[0].canonical_url.endswith("/2132064284654153919")
    assert "最新实时动态" in items[0].content_text
    assert "<blockquote" in items[0].content_html and "The 3X is permanent." in items[0].content_html
    assert items[0].image_url == "https://pbs.twimg.com/media/fresh.jpg"
    assert "藏师傅的 6.3 Astra 玩法大全" in items[1].content_text
    assert items[1].published_at.startswith("2026-12-13")

    # Verify stale Top-Liked Syndication cliff guard strips year-old archive pollution!
    from app.models.schemas import WorkerItem

    mixed = [
        WorkerItem(title="Fresh Today", canonical_url="https://x.com/u/status/2", published_at="2026-12-13T10:00:00+00:00"),
        WorkerItem(title="1 Year Ago Top Liked", canonical_url="https://x.com/u/status/1", published_at="2025-10-13T10:00:00+00:00"),
    ]
    kept, clipped = _filter_stale_top_liked_cliff(mixed)
    assert clipped is True
    assert len(kept) == 1 and kept[0].title == "Fresh Today"
