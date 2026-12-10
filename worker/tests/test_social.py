from __future__ import annotations

import json
import pytest
import yaml

from app.extractors.fulltext import extract_full_text
from app.social.base import extract_initial_state_from_html, parse_social_url, sanitize_js_initial_state
from app.social.wechat import parse_wechat_appmsgpublish, parse_wechat_article_html
from app.social.x_twitter import parse_syndication_entries, parse_x_graphql_usertweets
from app.social.xiaohongshu import parse_xhs_api_notes, parse_xhs_initial_state
from app.social.zhihu import parse_zhihu_hot_list, parse_zhihu_ssr_initial_data, parse_zhihu_v4_items


def test_parse_social_url_routing() -> None:
    assert parse_social_url("https://x.com/karpathy").platform == "x"  # type: ignore[union-attr]
    assert parse_social_url("https://twitter.com/OpenAI").target_id == "OpenAI"  # type: ignore[union-attr]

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
                                        "digest": "从 RSSHub 到自适应自愈引擎的演进",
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
