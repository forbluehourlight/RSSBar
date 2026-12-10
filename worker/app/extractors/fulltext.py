from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Optional

from bs4 import BeautifulSoup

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

    # Tier 1: Trafilatura
    try:
        import trafilatura

        meta = trafilatura.extract_metadata(html, default_url=url or None)
        extracted_html = trafilatura.extract(
            html,
            url=url or None,
            output_format="html",
            include_links=True,
            include_images=True,
            include_tables=True,
            include_formatting=True,
            favor_recall=True,
        )
        extracted_txt = trafilatura.extract(
            html,
            url=url or None,
            output_format="txt",
            favor_recall=True,
        )
        if extracted_html and len((extracted_txt or "").strip()) >= 80:
            return FullTextResult(
                title=(meta.title if meta and meta.title else ""),
                author=(meta.author if meta and meta.author else ""),
                published_at=(meta.date if meta and meta.date else ""),
                image_url=(meta.image if meta and meta.image else ""),
                content_html=extracted_html,
                content_text=(extracted_txt or "").strip(),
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
                content_html=summary_html,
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
        content_html=str(container),
        content_text=text,
        extractor="semantic_fallback",
    )
