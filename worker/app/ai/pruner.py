from __future__ import annotations

import re
from collections import defaultdict
from typing import Any
from urllib.parse import urlparse

from bs4 import BeautifulSoup, Comment, Tag

from app.extractors.adaptive import HASH_CLASS_RE, semantic_classes
from app.extractors.jsonpath import discover_article_arrays, extract_embedded_json_sources
from app.fetchers.http_tls import FetchedPage

NOISE_TAGS = {"script", "style", "svg", "noscript", "iframe", "canvas", "form", "button", "input", "select", "textarea", "footer"}
KEEP_ATTRS = {"id", "class", "href", "src", "datetime", "time", "itemprop", "role", "data-testid"}


def prune_html_for_llm(html: str, max_chars: int = 8500) -> str:
    """
    Compresses a 300KB+ web page into a ~4–8KB structural skeleton so cloud LLM
    synthesis costs < $0.001 per call while preserving exact selectors & repeating patterns.
    """
    if not html:
        return ""
    soup = BeautifulSoup(html, "lxml")

    for comment in soup.find_all(string=lambda t: isinstance(t, Comment)):
        comment.extract()
    for tag in soup.find_all(list(NOISE_TAGS)):
        tag.decompose()

    root = soup.find("main") or soup.find(attrs={"role": "main"}) or soup.body or soup

    # Collapse long repeating sibling lists to 3 representative samples.
    for parent in list(root.find_all(True)):
        if not isinstance(parent, Tag):
            continue
        children = [c for c in parent.find_all(recursive=False) if isinstance(c, Tag)]
        if len(children) <= 5:
            continue
        by_sig: dict[tuple[str, str], list[Tag]] = defaultdict(list)
        for ch in children:
            cls = ch.get("class") or []
            first_c = cls[0] if isinstance(cls, list) and cls else ""
            by_sig[(ch.name, first_c)].append(ch)
        for (_, _), grp in by_sig.items():
            if len(grp) > 4:
                for extra in grp[3:]:
                    extra.decompose()

    # Strip bloated attributes and truncate verbose text nodes.
    for el in root.find_all(True):
        if not isinstance(el, Tag):
            continue
        cleaned_attrs: dict[str, Any] = {}
        for k, v in list(el.attrs.items()):
            if k not in KEEP_ATTRS:
                continue
            if k == "class":
                cls_list = v if isinstance(v, list) else str(v).split()
                cleaned_attrs["class"] = cls_list[:3]
            elif k in ("href", "src"):
                sval = str(v)
                if sval.startswith("data:"):
                    continue
                cleaned_attrs[k] = sval[:140]
            else:
                cleaned_attrs[k] = str(v)[:80]
        el.attrs = cleaned_attrs

    out = re.sub(r"\s+", " ", str(root))
    if len(out) > max_chars:
        out = out[:max_chars] + " <!-- truncated -->"
    return out


def extract_page_metadata(html: str, url: str) -> tuple[str, str]:
    """Returns (page_title, meta_description)."""
    host = urlparse(url).hostname or url
    if not html:
        return host, ""
    soup = BeautifulSoup(html, "lxml")
    title = ""
    og_t = soup.find("meta", attrs={"property": "og:title"})
    if og_t and og_t.get("content"):
        title = str(og_t["content"]).strip()
    if not title and soup.title:
        title = soup.title.get_text(" ", strip=True)
    desc = ""
    md = soup.find("meta", attrs={"name": "description"}) or soup.find("meta", attrs={"property": "og:description"})
    if md and md.get("content"):
        desc = str(md["content"]).strip()
    return title or host, desc


def synthesize_heuristic_recipe(page: FetchedPage, *, full_text: bool = False, proxy_media: bool = True) -> dict[str, Any] | None:
    """
    Zero-LLM deterministic Recipe synthesizer!
    Priority order:
    1. Pure JSON API response
    2. Intercepted XHR/GraphQL JSON payload
    3. Embedded hydration JSON (__NEXT_DATA__, __NUXT_DATA__, ld+json, window.__INITIAL_STATE__)
    4. Repeating DOM article card cluster detection
    """
    title, desc = extract_page_metadata(page.html, page.final_url or page.url)
    host = urlparse(page.final_url or page.url).hostname or "site"
    base_id = re.sub(r"[^a-z0-9]+", "-", host.lower()).strip("-") or "feed"

    # 0. Raw RSS / Atom / JSON Feed / Sitemap XML (e.g. when L0 escalated past WAF or transient 503!)
    head_sample = (page.html or "").lstrip("\ufeff \t\r\n")[:512].lower()
    if (
        (isinstance(page.json_data, dict) and str(page.json_data.get("version", "")).startswith("https://jsonfeed.org/"))
        or "<rss" in head_sample
        or "<feed" in head_sample
        or "<rdf:rdf" in head_sample
    ):
        return _build_recipe_dict(
            rec_id=base_id,
            name=title,
            description=desc,
            url=page.url,
            min_level=page.level_used,
            strategy="native_feed",
            fields={},
            full_text=full_text,
            proxy_media=proxy_media,
        )
    if "<urlset" in head_sample or "<sitemapindex" in head_sample:
        return _build_recipe_dict(
            rec_id=base_id,
            name=title,
            description=desc,
            url=page.url,
            min_level=page.level_used,
            strategy="sitemap",
            fields={},
            full_text=full_text,
            proxy_media=proxy_media,
        )

    # 1. Direct JSON API
    if page.json_data is not None:
        cands = discover_article_arrays(page.json_data)
        if cands:
            top = cands[0]
            return _build_recipe_dict(
                rec_id=base_id,
                name=title,
                description=desc,
                url=page.url,
                min_level=page.level_used,
                strategy="json_api",
                items_path=top["items_path"],
                fields=top["fields"],
                full_text=full_text,
                proxy_media=proxy_media,
            )

    # 2. XHR/GraphQL intercepted JSON payloads
    for xhr in page.xhr_payloads:
        cands = discover_article_arrays(xhr.get("data"))
        if cands:
            top = cands[0]
            return _build_recipe_dict(
                rec_id=base_id,
                name=title,
                description=desc,
                url=page.url,
                min_level=page.level_used,
                strategy="xhr_intercept",
                source=re.escape(urlparse(xhr.get("url", "")).path),
                items_path=top["items_path"],
                fields=top["fields"],
                full_text=full_text,
                proxy_media=proxy_media,
            )

    # 3. Embedded Hydration JSON (__NEXT_DATA__, ld+json, etc.)
    embedded = extract_embedded_json_sources(page.html)
    for src_name, blob in embedded.items():
        cands = discover_article_arrays(blob)
        if cands and cands[0]["count"] >= 2:
            top = cands[0]
            return _build_recipe_dict(
                rec_id=base_id,
                name=title,
                description=desc,
                url=page.url,
                min_level=page.level_used,
                strategy="hydration_json",
                source=src_name,
                items_path=top["items_path"],
                fields=top["fields"],
                full_text=full_text,
                proxy_media=proxy_media,
            )

    # 4. DOM repeating article cluster detector
    dom_guess = _detect_dom_article_cluster(page.html)
    if dom_guess is not None:
        return _build_recipe_dict(
            rec_id=base_id,
            name=title,
            description=desc,
            url=page.url,
            min_level=page.level_used,
            strategy="adaptive_dom",
            item_selector=dom_guess["item_selector"],
            fields=dom_guess["fields"],
            full_text=full_text,
            proxy_media=proxy_media,
        )
    return None


def _detect_dom_article_cluster(html: str) -> dict[str, Any] | None:
    if not html:
        return None
    soup = BeautifulSoup(html, "lxml")
    for bad in soup(["script", "style", "nav", "footer", "header", "aside"]):
        bad.decompose()

    groups: dict[tuple[int, str, str], list[Tag]] = defaultdict(list)
    for el in soup.find_all(["article", "li", "div", "tr", "section"]):
        if not isinstance(el, Tag) or el.parent is None:
            continue
        cls = el.get("class") or []
        first_c = cls[0] if isinstance(cls, list) and cls else ""
        groups[(id(el.parent), el.name, first_c)].append(el)

    best_score = 0.0
    best_group: list[Tag] = []
    best_sel = ""

    for (_, tag_name, first_c), members in groups.items():
        if len(members) < 2:
            continue
        valid_cards = 0
        heading_cards = 0
        total_title_len = 0
        for m in members[:15]:
            a = m.find("a", href=True)
            if not a:
                continue
            href = str(a.get("href") or "")
            if not href or href.startswith("#") or href.startswith("javascript:"):
                continue
            h = m.find(["h1", "h2", "h3", "h4"])
            txt = (h or a).get_text(" ", strip=True)
            if len(txt) >= 8:
                valid_cards += 1
                total_title_len += min(len(txt), 120)
                if h is not None:
                    heading_cards += 1

        if valid_cards < 2:
            continue

        avg_len = total_title_len / valid_cards
        score = valid_cards * 2.0 + heading_cards * 3.0 + (avg_len / 20.0)
        if tag_name == "article":
            score += 8.0
        elif tag_name == "li":
            score += 2.0
        # Penalize giant wrapper containers containing nested articles
        if any(len(m.find_all("a", href=True)) > 15 for m in members[:3]):
            score *= 0.2

        if score > best_score:
            best_score = score
            best_group = members
            best_sel = _make_group_selector(members[0], tag_name, first_c)

    if not best_group or not best_sel:
        return None

    sample = best_group[min(1, len(best_group) - 1)]
    fields: dict[str, dict[str, str]] = {}

    h = sample.find(["h1", "h2", "h3", "h4"])
    if h is not None:
        h_a = h.find("a", href=True)
        if h_a is not None:
            fields["title"] = {"path": f"{h.name} a"}
            fields["link"] = {"path": f"{h.name} a", "attr": "href"}
        else:
            fields["title"] = {"path": h.name}
            fields["link"] = {"path": "a", "attr": "href"}
    else:
        fields["title"] = {"path": "a"}
        fields["link"] = {"path": "a", "attr": "href"}

    p = sample.find("p")
    if p is not None and len(p.get_text(strip=True)) >= 15:
        fields["summary"] = {"path": "p"}
    tm = sample.find("time")
    if tm is not None:
        fields["published_at"] = {"path": "time", "attr": "datetime"} if tm.get("datetime") else {"path": "time"}
    img = sample.find("img", src=True)
    if img is not None:
        fields["image"] = {"path": "img", "attr": "src"}

    return {"item_selector": best_sel, "fields": fields}


def _make_group_selector(sample: Tag, tag_name: str, first_c: str) -> str:
    parent = sample.parent
    prefix = ""
    if isinstance(parent, Tag) and parent.name not in {"body", "html", "[document]"}:
        pid = parent.get("id")
        if pid and isinstance(pid, str) and not HASH_CLASS_RE.match(pid):
            prefix = f"#{pid} > "
        else:
            pcls = semantic_classes(parent)
            if pcls:
                prefix = f"{parent.name}.{pcls[0]} > "
    if first_c and re.match(r"^[A-Za-z_-][A-Za-z0-9_-]*$", first_c):
        return f"{prefix}{tag_name}.{first_c}"
    return f"{prefix}{tag_name}"


def _build_recipe_dict(
    *,
    rec_id: str,
    name: str,
    description: str,
    url: str,
    min_level: str,
    strategy: str,
    fields: dict[str, Any],
    source: str = "",
    items_path: str = "",
    item_selector: str = "",
    full_text: bool = False,
    proxy_media: bool = True,
) -> dict[str, Any]:
    extract: dict[str, Any] = {"strategy": strategy, "fields": fields}
    if source:
        extract["source"] = source
    if items_path:
        extract["items_path"] = items_path
    if item_selector:
        extract["item_selector"] = item_selector

    return {
        "id": rec_id,
        "name": name,
        "description": description,
        "version": 1,
        "match": {"url": url},
        "fetch": {
            "min_level": min_level or "L1",
            "max_level": "L3a",
            "tls_profile": "chrome124",
            "egress": "direct",
            "poll_interval": "adaptive",
        },
        "extract": extract,
        "enrich": {
            "full_text": full_text,
            "extractor": "trafilatura",
            "proxy_media": proxy_media,
            "max_items": 30,
        },
        "health": {
            "min_items": 1,
            "auto_heal": True,
            "fail_threshold_to_heal": 2,
        },
    }
