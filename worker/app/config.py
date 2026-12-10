from __future__ import annotations

import os
from dataclasses import dataclass


def _env_bool(name: str, default: bool = False) -> bool:
    val = os.getenv(name, "").strip().lower()
    if not val:
        return default
    return val in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    host: str = os.getenv("WORKER_HOST", "0.0.0.0")
    port: int = int(os.getenv("WORKER_PORT", "8001"))
    worker_token: str = os.getenv("RSSBAR_WORKER_TOKEN", "").strip()
    profile: str = os.getenv("RSSBAR_PROFILE", "lite").strip().lower()

    # OpenAI-compatible Cloud LLM API (DeepSeek / Gemini Flash / OpenAI / OpenRouter)
    llm_base_url: str = os.getenv("LLM_BASE_URL", "https://api.deepseek.com/v1").rstrip("/")
    llm_api_key: str = os.getenv("LLM_API_KEY", "").strip()
    llm_model: str = os.getenv("LLM_MODEL", "deepseek-chat").strip()
    llm_timeout: float = float(os.getenv("LLM_TIMEOUT_SECONDS", "40"))
    llm_max_tokens: int = int(os.getenv("LLM_MAX_TOKENS", "2048"))

    # L2 Lightpanda CDP sidecar (optional; enabled in standard/stealth profiles)
    lightpanda_cdp_url: str = os.getenv("LIGHTPANDA_CDP_URL", "").strip()

    # L3 Stealth browser pool (optional; disabled by default in lite 1C1G profile)
    browser_enabled: bool = _env_bool("BROWSER_ENABLED", False)
    browser_engine: str = os.getenv("BROWSER_ENGINE", "patchright").strip().lower()
    max_browser_concurrency: int = max(1, int(os.getenv("MAX_BROWSER_CONCURRENCY", "1")))
    browser_recycle_after: int = max(5, int(os.getenv("BROWSER_RECYCLE_AFTER", "30")))

    # Optional default residential / Tailscale exit node proxy
    default_proxy: str = os.getenv("DEFAULT_RESIDENTIAL_PROXY", "").strip()

    @property
    def llm_configured(self) -> bool:
        return bool(self.llm_api_key and self.llm_base_url and self.llm_model)

    @property
    def available_levels(self) -> list[str]:
        levels = ["L0", "L1"]
        if self.lightpanda_cdp_url:
            levels.append("L2")
        if self.browser_enabled:
            levels.append("L3b" if self.browser_engine == "camoufox" else "L3a")
        return levels


def load_settings() -> Settings:
    return Settings(
        host=os.getenv("WORKER_HOST", "0.0.0.0"),
        port=int(os.getenv("WORKER_PORT", "8001")),
        worker_token=os.getenv("RSSBAR_WORKER_TOKEN", "").strip(),
        profile=os.getenv("RSSBAR_PROFILE", "lite").strip().lower(),
        llm_base_url=os.getenv("LLM_BASE_URL", "https://api.deepseek.com/v1").rstrip("/"),
        llm_api_key=os.getenv("LLM_API_KEY", "").strip(),
        llm_model=os.getenv("LLM_MODEL", "deepseek-chat").strip(),
        llm_timeout=float(os.getenv("LLM_TIMEOUT_SECONDS", "40")),
        llm_max_tokens=int(os.getenv("LLM_MAX_TOKENS", "2048")),
        lightpanda_cdp_url=os.getenv("LIGHTPANDA_CDP_URL", "").strip(),
        browser_enabled=_env_bool("BROWSER_ENABLED", False),
        browser_engine=os.getenv("BROWSER_ENGINE", "patchright").strip().lower(),
        max_browser_concurrency=max(1, int(os.getenv("MAX_BROWSER_CONCURRENCY", "1"))),
        browser_recycle_after=max(5, int(os.getenv("BROWSER_RECYCLE_AFTER", "30"))),
        default_proxy=os.getenv("DEFAULT_RESIDENTIAL_PROXY", "").strip(),
    )
