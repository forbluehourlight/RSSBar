from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Optional
from urllib.parse import urlparse

from bs4 import BeautifulSoup

from app.netutil import is_placeholder_image_url, sanitize_article_html

logger = logging.getLogger("rssbar.extractor.fulltext")


@dataclass
class FullTextResult:
    title: str = ""
    author: str = ""
    published_at: str = ""
    image_url: str = ""
    content_html: str = ""
    content_text: str = ""
    extractor: str = ""


def extract_full_text(html: str, url: str = "") -> FullTextResult:
    """
    Cascading full-text article extractor:
    1. Trafilatura (top open-source F1 benchmark accuracy + rich metadata)
    2. readability-lxml (battle-tested Mozilla Readability port)
    3. Clean semantic <article>/<main> fallback
    """
    if not html or not html.strip():
        return FullTextResult()

    # Tier 0: Specialized WeChat Official Account article cleaner ONLY for genuine mp.weixin.qq.com URLs
    # (or unit tests with empty url containing both js_content + WeChat msg_title marker).
    host = (urlparse(url or "").hostname or "").lower()
    is_wechat_url = host == "mp.weixin.qq.com" or (not url and 'id="js_content"' in html[:120000] and "msg_title" in html[:120000])
    if is_wechat_url:
        try:
            from app.social.wechat import parse_wechat_article_html

            wx_item = parse_wechat_article_html(html, url)
            if wx_item.content_html and len(wx_item.content_text) >= 40:
                return FullTextResult(
                    title=wx_item.title,
                    author=wx_item.author,
                    published_at=wx_item.published_at,
                    image_url=wx_item.image_url,
                    content_html=sanitize_article_html(wx_item.content_html, url),
                    content_text=wx_item.content_text,
                    extractor="wechat_js_content",
                )
        except Exception as exc:
            logger.debug("wechat fulltext cleaner failed: %s", exc)

    # Tier 1: Trafilatura single-pass extraction (2.4x faster than 3-pass metadata+html+txt parsing)
    try:
        import trafilatura
        from lxml import html as LHTML

        extracted_html = ""
        extracted_txt = ""
        title = ""
        author = ""
        pub_date = ""
        image = ""

        doc = trafilatura.bare_extraction(
            html,
            url=url or None,
            with_metadata=True,
            include_links=True,
            include_images=True,
            include_tables=True,
            include_formatting=True,
            favor_recall=True,
        )
        if doc is not None and getattr(doc, "body", None) is not None:
            try:
                from trafilatura.core import build_html_output

                extracted_html = build_html_output(doc, with_metadata=False) or ""
            except Exception:
                extracted_html = trafilatura.extract(
                    html,
                    url=url or None,
                    output_format="html",
                    include_links=True,
                    include_images=True,
                    include_tables=True,
                    include_formatting=True,
                    favor_recall=True,
                ) or ""
            if extracted_html:
                try:
                    extracted_txt = " ".join(LHTML.fromstring(extracted_html).text_content().split())
                except Exception:
                    extracted_txt = (getattr(doc, "text", None) or "").strip()
            title = getattr(doc, "title", None) or ""
            author = getattr(doc, "author", None) or ""
            pub_date = getattr(doc, "date", None) or ""
            image = getattr(doc, "image", None) or ""

            if is_placeholder_image_url(image):
                image = ""

        if extracted_html and len(extracted_txt) >= 80:
            return FullTextResult(
                title=title,
                author=author,
                published_at=pub_date,
                image_url=image,
                content_html=sanitize_article_html(extracted_html, url),
                content_text=extracted_txt,
                extractor="trafilatura",
            )
    except Exception as exc:
        logger.debug("trafilatura extraction skipped/failed: %s", exc)

    # Tier 2: readability-lxml
    try:
        from readability import Document  # type: ignore

        doc = Document(html)
        summary_html = doc.summary(html_partial=True)
        soup = BeautifulSoup(summary_html, "lxml")
        text = " ".join(soup.get_text(" ", strip=True).split())
        if len(text) >= 60:
            return FullTextResult(
                title=(doc.short_title() or "").strip(),
                content_html=sanitize_article_html(summary_html, url),
                content_text=text,
                extractor="readability",
            )
    except Exception as exc:
        logger.debug("readability-lxml extraction skipped/failed: %s", exc)

    # Tier 3: Semantic <article> / <main> fallback
    soup = BeautifulSoup(html, "lxml")
    for bad in soup(["script", "style", "nav", "footer", "aside", "noscript", "svg"]):
        bad.decompose()
    container = soup.find("article") or soup.find("main") or soup.body
    if container is None:
        return FullTextResult()
    title = soup.title.get_text(strip=True) if soup.title else ""
    text = " ".join(container.get_text(" ", strip=True).split())
    return FullTextResult(
        title=title,
        content_html=sanitize_article_html(str(container), url),
        content_text=text,
        extractor="semantic_fallback",
    )
