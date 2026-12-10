from __future__ import annotations

from html import escape
from typing import Any
from urllib.parse import quote

from app.config import Settings
from app.extractors.adaptive import _normalize_date
from app.fetchers.http_tls import fetch_l1_tls
from app.models.schemas import WorkerItem
from app.social.base import SocialFetchResult, SocialTarget


async def fetch_bluesky(
    target: SocialTarget,
    settings: Settings,
    *,
    proxy_url: str = "",
    max_items: int = 25,
) -> SocialFetchResult:
    """
    Open AT Protocol (Bluesky) Adapter — zero login, official public AppView API!
    Endpoint: https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed
    """
    actor = target.target_id.lstrip("@")
    url = (
        "https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed"
        f"?actor={quote(actor)}&limit={min(max_items, 50)}&filter=posts_no_replies"
    )
    page = await fetch_l1_tls(url, headers={"Accept": "application/json"}, proxy_url=proxy_url or settings.default_proxy)
    if page.status_code >= 400 or not isinstance(page.json_data, dict):
        return SocialFetchResult(
            platform="bluesky",
            level_used="L0",
            site_url=f"https://bsky.app/profile/{actor}",
            error=f"Bluesky AppView HTTP {page.status_code}",
        )

    feed_rows = page.json_data.get("feed") or []
    items: list[WorkerItem] = []
    display_name = actor

    for row in feed_rows:
        post = row.get("post") if isinstance(row, dict) else None
        if not isinstance(post, dict):
            continue
        author_obj = post.get("author") or {}
        handle = str(author_obj.get("handle") or actor)
        aname = str(author_obj.get("displayName") or handle)
        if handle.lower() == actor.lower():
            display_name = aname

        record = post.get("record") or {}
        text = str(record.get("text") or "").strip()
        uri = str(post.get("uri") or "")
        rkey = uri.rsplit("/", 1)[-1] if "/" in uri else ""
        if not text and not rkey:
            continue

        link = f"https://bsky.app/profile/{handle}/post/{rkey}" if rkey else f"https://bsky.app/profile/{handle}"
        imgs = _extract_bsky_images(post.get("embed"))
        html_parts = [f"<p>{escape(text).replace(chr(10), '<br/>')}</p>"]
        for im in imgs:
            html_parts.append(f'<p><img src="{escape(im)}" /></p>')

        short_title = " ".join(text.split())
        if len(short_title) > 90:
            short_title = short_title[:87] + "..."

        items.append(
            WorkerItem(
                guid=uri or link,
                canonical_url=link,
                title=f"{aname}: {short_title or '[Media Post]'}",
                author=f"{aname} (@{handle})",
                summary=text,
                content_html="\n".join(html_parts),
                content_text=text,
                image_url=imgs[0] if imgs else "",
                published_at=_normalize_date(str(record.get("createdAt") or post.get("indexedAt") or "")),
            )
        )
        if len(items) >= max_items:
            break

    return SocialFetchResult(
        platform="bluesky",
        level_used="L0",
        title=f"{display_name} (@{actor}) / Bluesky",
        site_url=f"https://bsky.app/profile/{actor}",
        items=items,
        notes=[f"Fetched {len(items)} posts via open AT Protocol (Bluesky public AppView)"],
    )


def _extract_bsky_images(embed: Any) -> list[str]:
    if not isinstance(embed, dict):
        return []
    imgs: list[str] = []
    for im in embed.get("images") or []:
        if isinstance(im, dict):
            u = im.get("fullsize") or im.get("thumb")
            if u:
                imgs.append(str(u))
    if isinstance(embed.get("media"), dict):
        imgs.extend(_extract_bsky_images(embed["media"]))
    return imgs
