from __future__ import annotations

import re
from collections import defaultdict
from typing import Any
from urllib.parse import urlparse

from bs4 import BeautifulSoup, Comment, Tag

from app.extractors.adaptive import HASH_CLASS_RE, _extract_best_image_url, _is_placeholder_image, semantic_classes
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


UTILITY_CLASS_RE = re.compile(
    r"^(?:flex|grid|block|inline|hidden|relative|absolute|fixed|sticky|container|wrapper|row|col|clearfix|"
    r"m[trblxy]?-\d|p[trblxy]?-\d|w-|h-|min-|max-|text-|bg-|border|rounded|shadow|gap-|space-|items-|justify-|overflow-|z-|"
    r"hover:|focus:|active:|sm:|md:|lg:|xl:|2xl:|dark:|group|peer)",
    re.I,
)
ITEM_HINT_CLASS_RE = re.compile(
    r"(?:item|card|post|entry|article|story|athing|box-row|list-item|news|feed|result|topic|thread|paper|blog|update)",
    re.I,
)
DATE_TEXT_RE = re.compile(
    r"(?:\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}|\d{1,2}月\d{1,2}日|\d+\s*(?:秒|分钟|小时|天|周|月)前|\b\d+\s*(?:sec|min|hour|hr|day|week|h|m|d)s?\s*ago\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}\b)",
    re.I,
)
AVATAR_HINT_RE = re.compile(r"(?:avatar|portrait|icon|logo|emoji|badge|favicon|sprite|placeholder|skeleton|loading|spinner|lazyload|corner)", re.I)


def _best_semantic_class(tag: Tag) -> str:
    """Picks the most descriptive non-hash, non-utility CSS class on an element."""
    raw = tag.get("class") or []
    if isinstance(raw, str):
        raw = raw.split()
    valid = [
        c
        for c in raw
        if c
        and re.match(r"^[A-Za-z_-][A-Za-z0-9_-]*$", c)
        and not HASH_CLASS_RE.match(c)
        and not UTILITY_CLASS_RE.match(c)
    ]
    for c in valid:
        if ITEM_HINT_CLASS_RE.search(c):
            return c
    if valid:
        return valid[0]
    return ""


def _pick_primary_title_link(card: Tag) -> tuple[Tag | None, Tag | None]:
    """Finds the most article-like (title_node, link_node) pair inside a card container."""
    h = card.find(["h1", "h2", "h3", "h4"])
    if h is not None:
        h_a = h.find("a", href=True)
        if h_a is not None and len(h_a.get_text(" ", strip=True)) >= 4:
            return h_a, h_a
        if card.name == "a" and card.get("href"):
            return h, card
        first_a = card.find("a", href=True)
        if len(h.get_text(" ", strip=True)) >= 4:
            return h, first_a

    # Score candidate <a> links inside card: prefer longer descriptive titles, penalize user/tag/comment links!
    best_a: Tag | None = None
    best_s = -1.0
    links = [card] if (card.name == "a" and card.get("href")) else card.find_all("a", href=True)
    for a in links[:12]:
        href = str(a.get("href") or "").strip()
        if not href or href.startswith(("#", "javascript:", "mailto:")):
            continue
        txt = " ".join(a.get_text(" ", strip=True).split())
        if len(txt) < 4:
            continue
        s = min(len(txt), 100)
        low_href = href.lower()
        cls_str = " ".join(a.get("class") or []).lower()
        if any(k in low_href for k in ("user?", "/user/", "/author/", "/tag/", "/category/", "vote?", "hide?", "from?site=", "item?id=")):
            s -= 35
        if any(k in cls_str for k in ("title", "headline", "u-url", "post-link", "article")):
            s += 40
        p = a.parent
        if isinstance(p, Tag):
            pcls = " ".join(p.get("class") or []).lower()
            if p.name in ("h1", "h2", "h3", "h4") or any(k in pcls for k in ("title", "headline", "titleline")):
                s += 45
        if s > best_s:
            best_s = s
            best_a = a
    return best_a, best_a


def _relative_selector_for(card: Tag, target: Tag) -> str:
    """Computes a clean CSS selector for `target` relative to `card` (avoiding hash/utility classes & tbody)."""
    if target is card:
        return "."
    tcls = _best_semantic_class(target)
    # Try simple tag.class first
    if tcls:
        cand = f"{target.name}.{tcls}"
        try:
            if card.select_one(cand) is target:
                return cand
        except Exception:
            pass
    # Try parent.class > tag or parent tag
    parent = target.parent
    if isinstance(parent, Tag) and parent is not card and parent.name not in ("tbody", "thead"):
        pcls = _best_semantic_class(parent)
        if pcls:
            cand = f"{parent.name}.{pcls} {target.name}"
            try:
                if card.select_one(cand) is target:
                    return cand
            except Exception:
                pass
        if parent.name in ("h1", "h2", "h3", "h4"):
            cand = f"{parent.name} {target.name}"
            try:
                if card.select_one(cand) is target:
                    return cand
            except Exception:
                pass
    # Try bare tag if unique match as first occurrence
    try:
        if card.select_one(target.name) is target:
            return target.name
    except Exception:
        pass
    # Fallback 2-level path
    parts: list[str] = []
    cur: Any = target
    while isinstance(cur, Tag) and cur is not card and len(parts) < 3:
        if cur.name not in ("tbody", "thead"):
            c = _best_semantic_class(cur)
            parts.append(f"{cur.name}.{c}" if c else cur.name)
        cur = cur.parent
    parts.reverse()
    return " ".join(parts) or target.name


def _detect_dom_article_cluster(html: str) -> dict[str, Any] | None:
    if not html:
        return None
    soup = BeautifulSoup(html, "lxml")
    for bad in soup(["script", "style", "nav", "aside"]):
        bad.decompose()
    # Only strip top-level site chrome <header>/<footer>, preserving <article><header> titles/dates!
    for chrome in soup.find_all(["header", "footer"]):
        if chrome.find_parent(["article", "main", "section", "li"]) is None:
            chrome.decompose()

    groups: dict[tuple[int, str, str], list[Tag]] = defaultdict(list)
    for el in soup.find_all(["article", "li", "div", "tr", "section", "a"]):
        if not isinstance(el, Tag) or el.parent is None:
            continue
        if el.name == "a" and not el.get("href"):
            continue
        sem_c = _best_semantic_class(el)
        groups[(id(el.parent), el.name, sem_c)].append(el)

    best_score = 0.0
    best_group: list[Tag] = []
    best_sel = ""

    for (_, tag_name, sem_c), members in groups.items():
        if len(members) < 2:
            continue
        valid_cards = 0
        heading_cards = 0
        total_title_len = 0
        distinct_titles: set[str] = set()
        for m in members[:20]:
            t_node, l_node = _pick_primary_title_link(m)
            if t_node is None or l_node is None:
                continue
            txt = " ".join(t_node.get_text(" ", strip=True).split())
            if len(txt) >= 8:
                valid_cards += 1
                total_title_len += min(len(txt), 120)
                distinct_titles.add(txt.lower())
                if m.find(["h1", "h2", "h3", "h4"]) is not None:
                    heading_cards += 1

        if valid_cards < 2 or len(distinct_titles) < 2:
            continue

        avg_len = total_title_len / valid_cards
        score = valid_cards * 2.2 + heading_cards * 3.0 + (avg_len / 14.0)
        if tag_name == "article":
            score += 10.0
        elif tag_name == "li":
            score += 3.0
        if sem_c and ITEM_HINT_CLASS_RE.search(sem_c):
            score += 9.0
        if tag_name == "tr" and not sem_c:
            score *= 0.45  # generic table rows without semantic class often wrap layout/subtext
        if tag_name == "a" and not (sem_c and ITEM_HINT_CLASS_RE.search(sem_c)):
            # Bare <a> lists are only preferred when each <a> acts like a rich card (contains heading/p/img)
            if not any(m.find(["h1", "h2", "h3", "h4", "p", "img"]) for m in members[:3]):
                score *= 0.35
        # Penalize giant wrapper containers containing nested articles or many links
        if any(len(m.find_all("a", href=True)) > 15 for m in members[:3]):
            score *= 0.15

        cand_sel = _make_group_selector(members[0], tag_name, sem_c)
        if score > best_score and cand_sel:
            best_score = score
            best_group = members
            best_sel = cand_sel

    if not best_group or not best_sel:
        return None

    sample = best_group[min(1, len(best_group) - 1)]
    fields: dict[str, dict[str, str]] = {}

    t_node, l_node = _pick_primary_title_link(sample)
    if t_node is not None:
        t_sel = _relative_selector_for(sample, t_node)
        fields["title"] = {"path": t_sel}
        if l_node is not None:
            l_sel = _relative_selector_for(sample, l_node)
            fields["link"] = {"path": l_sel, "attr": "href"}
    else:
        fields["title"] = {"path": "a"}
        fields["link"] = {"path": "a", "attr": "href"}

    # Summary: prefer <p> with descriptive text distinct from title
    title_txt = " ".join(t_node.get_text(" ", strip=True).split()) if t_node else ""
    for p in sample.find_all("p"):
        ptxt = " ".join(p.get_text(" ", strip=True).split())
        if len(ptxt) >= 18 and ptxt != title_txt:
            fields["summary"] = {"path": _relative_selector_for(sample, p)}
            break

    # Date: <time> first, else small <span>/<div> matching date patterns
    tm = sample.find("time")
    if tm is not None:
        t_path = _relative_selector_for(sample, tm)
        fields["published_at"] = {"path": t_path, "attr": "datetime"} if tm.get("datetime") else {"path": t_path}
    else:
        for cand_d in sample.find_all(["span", "div", "small", "em"]):
            if cand_d is t_node or (t_node is not None and cand_d in t_node.parents):
                continue
            dtxt = " ".join(cand_d.get_text(" ", strip=True).split())
            if 4 <= len(dtxt) <= 42 and DATE_TEXT_RE.search(dtxt):
                fields["published_at"] = {"path": _relative_selector_for(sample, cand_d)}
                break

    # Image: prefer non-avatar, non-placeholder content image that actually varies across cards
    for img in sample.find_all("img"):
        if str(img.get("aria-hidden") or "").lower() == "true":
            continue
        src_hint = " ".join(
            str(img.get(k) or "") for k in ("src", "data-src", "data-original", "data-lazy-src", "class", "alt")
        )
        if AVATAR_HINT_RE.search(src_hint):
            continue
        # Skip images nested inside avatar/portrait/badge containers
        anc_bad = False
        cur_p = img.parent
        for _ in range(3):
            if not isinstance(cur_p, Tag) or cur_p is sample:
                break
            pcls = " ".join(cur_p.get("class") or [])
            if AVATAR_HINT_RE.search(pcls):
                anc_bad = True
                break
            cur_p = cur_p.parent
        if anc_bad:
            continue
        # Skip tiny icons (<= 48px explicit width/height)
        w = str(img.get("width") or "").rstrip("px")
        h = str(img.get("height") or "").rstrip("px")
        if (w.isdigit() and int(w) <= 48) or (h.isdigit() and int(h) <= 48):
            continue
        img_sel = _relative_selector_for(sample, img)
        # Verify across sibling cards that this selector yields real, non-placeholder, non-identical images
        valid_urls: list[str] = []
        for card in best_group[:12]:
            try:
                m_el = card.select_one(img_sel) if img_sel not in ("", ".") else card
            except Exception:
                m_el = None
            if m_el is None:
                continue
            cand_u = _extract_best_image_url(m_el)
            if cand_u and not _is_placeholder_image(cand_u):
                valid_urls.append(cand_u.rstrip("/"))
        if len(valid_urls) < 2:
            continue
        if len(valid_urls) >= 3 and len(set(valid_urls)) == 1:
            # Every card resolves to one identical fallback/placeholder/logo URL — skip image extraction!
            continue
        fields["image"] = {"path": img_sel}
        break

    return {"item_selector": best_sel, "fields": fields}


def _make_group_selector(sample: Tag, tag_name: str, first_c: str) -> str:
    parent = sample.parent
    prefix = ""
    # Skip auto-inserted table wrappers like <tbody> so browser DOM & lxml selectors stay 100% consistent!
    while isinstance(parent, Tag) and parent.name in ("tbody", "thead"):
        parent = parent.parent
    # Prefer nearest ancestor #id within 2 levels (prevents leaking into unrelated sidebar lists sharing a class name!)
    anc: Any = parent
    for hops in range(2):
        if not isinstance(anc, Tag) or anc.name in {"body", "html", "[document]"}:
            break
        aid = anc.get("id")
        if aid and isinstance(aid, str) and re.match(r"^[A-Za-z_-][A-Za-z0-9_-]*$", aid) and not HASH_CLASS_RE.match(aid):
            comb = " > " if (hops == 0 and sample.parent is anc) else " "
            prefix = f"#{aid}{comb}"
            break
        anc = anc.parent
    if not prefix and isinstance(parent, Tag) and parent.name not in {"body", "html", "[document]"}:
        pcls = _best_semantic_class(parent)
        if pcls:
            comb = " " if sample.parent is not parent else " > "
            prefix = f"{parent.name}.{pcls}{comb}"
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
