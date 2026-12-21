from __future__ import annotations

from typing import Any, Optional
from pydantic import BaseModel, Field


class CredentialPayload(BaseModel):
    cookies: str = ""
    headers: dict[str, str] = Field(default_factory=dict)
    proxy_url: str = ""


class WorkerItem(BaseModel):
    guid: str = ""
    canonical_url: str = ""
    title: str
    author: str = ""
    summary: str = ""
    content_html: str = ""
    content_text: str = ""
    image_url: str = ""
    enclosure_url: str = ""
    enclosure_type: str = ""
    categories: list[str] = Field(default_factory=list)
    published_at: str = ""


class FetchRequest(BaseModel):
    url: str = Field(..., max_length=4096)
    recipe_yaml: str = Field(default="", max_length=262_144)
    etag: str = Field(default="", max_length=512)
    last_modified: str = Field(default="", max_length=256)
    full_text: bool = False
    credentials: Optional[CredentialPayload] = None
    proxy_url: str = Field(default="", max_length=1024)


class FetchResponse(BaseModel):
    status: str = "ok"  # ok | not_modified | auth_expired | error
    level_used: str = "L1"
    etag: str = ""
    last_modified: str = ""
    updated_recipe_yaml: str = ""
    adaptive_relocated: bool = False
    auth_expired: bool = False
    items: list[WorkerItem] = Field(default_factory=list)
    error: str = ""
    latency_ms: int = 0


class DiscoverRequest(BaseModel):
    url: str = Field(..., max_length=4096)
    hint: str = Field(default="", max_length=1024)
    min_level: str = Field(default="auto", max_length=16)
    full_text: bool = False
    proxy_media: bool = True
    credentials: Optional[CredentialPayload] = None
    proxy_url: str = Field(default="", max_length=1024)
    prefetched_html: str = Field(default="", max_length=4_000_000)
    prefetched_final_url: str = Field(default="", max_length=4096)
    prefetched_content_type: str = Field(default="", max_length=256)


class DiscoverResponse(BaseModel):
    name: str = ""
    description: str = ""
    site_url: str = ""
    level_used: str = "L1"
    strategy: str = "adaptive_dom"
    used_ai: bool = False
    auth_expired: bool = False
    recipe_yaml: str = ""
    preview_items: list[WorkerItem] = Field(default_factory=list)
    validation_notes: list[str] = Field(default_factory=list)
    error: str = ""


class HealRequest(BaseModel):
    url: str = Field(..., max_length=4096)
    old_recipe_yaml: str = Field(..., max_length=262_144)
    failure_reason: str = Field(default="", max_length=2048)
    credentials: Optional[CredentialPayload] = None
    proxy_url: str = Field(default="", max_length=1024)


class HealResponse(BaseModel):
    healed: bool = False
    used_ai: bool = False
    level_used: str = "L1"
    new_recipe_yaml: str = ""
    preview_items: list[WorkerItem] = Field(default_factory=list)
    validation_notes: list[str] = Field(default_factory=list)
    error: str = ""


class FullTextRequest(BaseModel):
    url: str = Field(..., max_length=4096)
    # Subscription site URL: BYOC credentials are only attached to same-site article URLs.
    source_url: str = Field(default="", max_length=4096)
    credentials: Optional[CredentialPayload] = None
    proxy_url: str = Field(default="", max_length=1024)


class FullTextResponse(BaseModel):
    url: str
    title: str = ""
    author: str = ""
    published_at: str = ""
    image_url: str = ""
    content_html: str = ""
    content_text: str = ""
    extractor: str = ""
    error: str = ""


class BatchFullTextRequest(BaseModel):
    urls: list[str] = Field(..., max_length=15)
    # Subscription site URL: BYOC credentials are only attached to same-site article URLs.
    source_url: str = Field(default="", max_length=4096)
    credentials: Optional[CredentialPayload] = None
    proxy_url: str = Field(default="", max_length=1024)
    max_concurrency: int = 5


class BatchFullTextResponse(BaseModel):
    results: list[FullTextResponse] = Field(default_factory=list)


class WeChatSearchRequest(BaseModel):
    query: str
    credentials: Optional[CredentialPayload] = None
    proxy_url: str = ""


class VisualSnapshotRequest(BaseModel):
    url: str = Field(..., max_length=4096)
    min_level: str = Field(default="L1", max_length=16)
    credentials: Optional[CredentialPayload] = None
    proxy_url: str = Field(default="", max_length=1024)
    auto_suggest: bool = True


class VisualSnapshotResponse(BaseModel):
    ok: bool = True
    url: str = ""
    final_url: str = ""
    title: str = ""
    description: str = ""
    level_used: str = "L1"
    status_code: int = 200
    snapshot_html: str = ""
    raw_html: str = ""
    suggested_item_selector: str = ""
    suggested_fields: dict[str, dict[str, str]] = Field(default_factory=dict)
    suggested_items: list[WorkerItem] = Field(default_factory=list)
    suggested_recipe_yaml: str = ""
    warnings: list[str] = Field(default_factory=list)
    error: str = ""
    latency_ms: int = 0


class VisualExtractRequest(BaseModel):
    url: str = Field(..., max_length=4096)
    final_url: str = Field(default="", max_length=4096)
    raw_html: str = Field(default="", max_length=4_000_000)
    name: str = Field(default="", max_length=256)
    description: str = Field(default="", max_length=2048)
    level_used: str = Field(default="L1", max_length=16)
    item_selector: str = Field(..., max_length=1024)
    fields: dict[str, dict[str, str]] = Field(default_factory=dict)
    full_text: bool = False
    proxy_media: bool = True
    max_items: int = 30
    credentials: Optional[CredentialPayload] = None
    proxy_url: str = Field(default="", max_length=1024)


class VisualExtractResponse(BaseModel):
    ok: bool = True
    items: list[WorkerItem] = Field(default_factory=list)
    recipe_yaml: str = ""
    warnings: list[str] = Field(default_factory=list)
    error: str = ""
    latency_ms: int = 0


class HealthResponse(BaseModel):
    status: str = "ok"
    profile: str = "lite"
    llm_configured: bool = False
    llm_model: str = ""
    available_levels: list[str] = Field(default_factory=list)
    extra: dict[str, Any] = Field(default_factory=dict)
