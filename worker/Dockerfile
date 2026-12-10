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
    && rm -rf /var/lib/apt/lists/*

COPY requirements-lite.txt ./
RUN pip install --no-cache-dir -r requirements-lite.txt

COPY app ./app

EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]

# ============================================================
# Stage 2: stealth (Optional — For 2C4G+ standard/stealth VPS)
# Adds Patchright stealth Chromium + Camoufox
# ============================================================
FROM lite AS stealth
ENV RSSBAR_PROFILE=stealth \
    BROWSER_ENABLED=true

COPY requirements-stealth.txt ./
RUN pip install --no-cache-dir -r requirements-stealth.txt \
    && patchright install chromium --with-deps \
    && rm -rf /var/lib/apt/lists/*

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
