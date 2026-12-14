# syntax=docker/dockerfile:1
# ============================================================
# Stage 1: lite (Default — Optimized for 1C1G–1C2G VPS)
# No Chromium/Playwright overhead; ~70–100MB RSS in production
# ============================================================
FROM python:3.12-slim AS lite
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    RSSBAR_PROFILE=lite

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    libxml2 \
    libxslt1.1 \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -g 1000 rssbar \
    && useradd -u 1000 -g rssbar -m -s /usr/sbin/nologin rssbar

COPY requirements-lite.txt ./
RUN pip install --no-cache-dir -r requirements-lite.txt

COPY --chown=rssbar:rssbar app ./app
USER rssbar

EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]

# ============================================================
# Stage 2: stealth (Optional — For 2C4G+ standard/stealth VPS)
# Adds Patchright stealth Chromium + Camoufox
# ============================================================
FROM lite AS stealth
USER root
ENV RSSBAR_PROFILE=stealth \
    BROWSER_ENABLED=true \
    PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers

COPY requirements-stealth.txt ./
RUN pip install --no-cache-dir -r requirements-stealth.txt \
    && mkdir -p /opt/pw-browsers \
    && patchright install chromium --with-deps \
    && chmod -R a+rX /opt/pw-browsers \
    && rm -rf /var/lib/apt/lists/*

USER rssbar
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
