from __future__ import annotations

import json
import re
from typing import Any

from bs4 import BeautifulSoup

TOKEN_RE = re.compile(r"\[\*\]|\[(\d+)\]|\[['\"]([^'\"]+)['\"]\]|\.([^.\[]+)|^([^.\[$]+)")
INITIAL_STATE_PATTERNS = [
    ("window.__INITIAL_STATE__", re.compile(r"window\.__INITIAL_STATE__\s*=\s*(\{.*?\})\s*;", re.S)),
    ("window.__NUXT__", re.compile(r"window\.__NUXT__\s*=\s*(\{.*?\})\s*;", re.S)),
    ("window.__PRELOADED_STATE__", re.compile(r"window\.__PRELOADED_STATE__\s*=\s*(\{.*?\})\s*;", re.S)),
]


def query_jsonpath(data: Any, path: str) -> list[Any]:
    """
    Lightweight, deterministic JSONPath evaluator supporting:
    - `$` root
    - `.key` dotted access
    - `['key']` bracket key access
    - `[0]` index access
    - `[*]` wildcard array fan-out
    """
    if data is None or not path:
        return []
    expr = path.strip()
    if expr == "$":
        return [data]
    if expr.startswith("$."):
        expr = expr[1:]  # keep leading dot for tokenizer
    elif expr.startswith("$"):
        expr = expr[1:]

    current: list[Any] = [data]
    pos = 0
    while pos < len(expr):
        m = TOKEN_RE.match(expr, pos)
        if not m:
            # Skip unknown token char defensively
            pos += 1
            continue
        pos = m.end()
        raw_tok = m.group(0)
        idx_str, bracket_key, dot_key, bare_key = m.group(1), m.group(2), m.group(3), m.group(4)

        nxt: list[Any] = []
        if raw_tok == "[*]":
            for node in current:
                if isinstance(node, list):
                    nxt.extend(node)
                elif isinstance(node, dict):
                    nxt.extend(node.values())
        elif idx_str is not None:
            idx = int(idx_str)
            for node in current:
                if isinstance(node, list) and -len(node) <= idx < len(node):
                    nxt.append(node[idx])
        else:
            key = bracket_key or dot_key or bare_key
            for node in current:
                if isinstance(node, dict) and key in node:
                    nxt.append(node[key])
        current = nxt
        if not current:
            break
    return current


def query_first(data: Any, path: str) -> Any:
    matches = query_jsonpath(data, path)
    for m in matches:
        if m is not None and m != "":
            return m
    return None


def extract_embedded_json_sources(html: str) -> dict[str, Any]:
    """
    Inspects raw HTML for modern SSR hydration payloads and semantic JSON-LD blocks:
    - <script id="__NEXT_DATA__" type="application/json">
    - <script id="__NUXT_DATA__" type="application/json">
    - <script type="application/ld+json">
    - window.__INITIAL_STATE__ / window.__PRELOADED_STATE__
    """
    found: dict[str, Any] = {}
    if not html:
        return found

    soup = BeautifulSoup(html, "lxml")

    for script_id in ("__NEXT_DATA__", "__NUXT_DATA__"):
        tag = soup.find("script", attrs={"id": script_id})
        if tag and tag.string:
            try:
                found[script_id] = json.loads(tag.string)
            except Exception:
                pass

    ld_blocks: list[Any] = []
    for tag in soup.find_all("script", attrs={"type": re.compile(r"application/ld\+json", re.I)}):
        raw = tag.string or tag.get_text()
        if not raw:
            continue
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                ld_blocks.extend(parsed)
            else:
                ld_blocks.append(parsed)
        except Exception:
            pass
    if ld_blocks:
        found["ld+json"] = ld_blocks

    for name, pat in INITIAL_STATE_PATTERNS:
        m = pat.search(html)
        if m:
            try:
                found[name] = json.loads(m.group(1))
            except Exception:
                pass

    return found


TITLE_KEYS = ("title", "headline", "name", "subject")
LINK_KEYS = ("url", "link", "href", "canonical_url", "permalink", "path", "slug")
DATE_KEYS = ("publishedAt", "published_at", "datePublished", "pubDate", "createdAt", "created_at", "date", "time", "updatedAt")
SUMMARY_KEYS = ("summary", "description", "excerpt", "abstract", "lead", "snippet", "subtitle")
AUTHOR_KEYS = ("author", "creator", "byline", "authors")


def discover_article_arrays(obj: Any, prefix: str = "$", depth: int = 0) -> list[dict[str, Any]]:
    """
    Recursively scans a JSON object (e.g. __NEXT_DATA__, ld+json, or XHR JSON)
    to locate arrays of article-like dicts and propose ready-to-use JSONPath field mappings.
    """
    results: list[dict[str, Any]] = []
    if depth > 7:
        return results

    if isinstance(obj, list):
        dict_items = [x for x in obj if isinstance(x, dict)]
        if len(dict_items) >= 2:
            sample = dict_items[0]
            keys = set(sample.keys())
            title_k = _first_matching_key(keys, TITLE_KEYS)
            link_k = _first_matching_key(keys, LINK_KEYS)
            # Handle Schema.org ItemList where items wrap {"item": {...}}
            if not title_k and "item" in sample and isinstance(sample["item"], dict):
                sub_keys = set(sample["item"].keys())
                t2 = _first_matching_key(sub_keys, TITLE_KEYS)
                l2 = _first_matching_key(sub_keys, LINK_KEYS)
                if t2 or l2:
                    fields: dict[str, dict[str, str]] = {}
                    if t2:
                        fields["title"] = {"path": f"$.item.{t2}"}
                    if l2:
                        fields["link"] = {"path": f"$.item.{l2}"}
                    d2 = _first_matching_key(sub_keys, DATE_KEYS)
                    if d2:
                        fields["published_at"] = {"path": f"$.item.{d2}"}
                    s2 = _first_matching_key(sub_keys, SUMMARY_KEYS)
                    if s2:
                        fields["summary"] = {"path": f"$.item.{s2}"}
                    results.append({
                        "items_path": f"{prefix}[*]",
                        "count": len(dict_items),
                        "fields": fields,
                        "sample_keys": sorted(list(sub_keys))[:12],
                    })
                    return results

            if title_k and link_k:
                fields = {
                    "title": {"path": f"$.{title_k}"},
                    "link": {"path": f"$.{link_k}"},
                }
                if "id" in keys:
                    fields["id"] = {"path": "$.id"}
                d_k = _first_matching_key(keys, DATE_KEYS)
                if d_k:
                    fields["published_at"] = {"path": f"$.{d_k}"}
                s_k = _first_matching_key(keys, SUMMARY_KEYS)
                if s_k:
                    fields["summary"] = {"path": f"$.{s_k}"}
                a_k = _first_matching_key(keys, AUTHOR_KEYS)
                if a_k:
                    if isinstance(sample.get(a_k), dict) and "name" in sample[a_k]:
                        fields["author"] = {"path": f"$.{a_k}.name"}
                    elif isinstance(sample.get(a_k), list) and sample[a_k] and isinstance(sample[a_k][0], dict) and "name" in sample[a_k][0]:
                        fields["author"] = {"path": f"$.{a_k}[0].name"}
                    elif isinstance(sample.get(a_k), str):
                        fields["author"] = {"path": f"$.{a_k}"}
                results.append({
                    "items_path": f"{prefix}[*]",
                    "count": len(dict_items),
                    "fields": fields,
                    "sample_keys": sorted(list(keys))[:12],
                })
        for idx, elem in enumerate(obj[:5]):
            if isinstance(elem, (dict, list)):
                results.extend(discover_article_arrays(elem, f"{prefix}[{idx}]", depth + 1))
    elif isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, (dict, list)):
                seg = f".{k}" if re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", str(k)) else f"['{k}']"
                results.extend(discover_article_arrays(v, f"{prefix}{seg}", depth + 1))

    # Prefer arrays with more items and both title & link.
    results.sort(key=lambda r: r["count"], reverse=True)
    return results


def _first_matching_key(keys: set[str], candidates: tuple[str, ...]) -> str | None:
    lower_map = {k.lower(): k for k in sorted(keys)}
    for cand in candidates:
        if cand in keys:
            return cand
        if cand.lower() in lower_map:
            return lower_map[cand.lower()]
    return None
