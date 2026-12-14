# syntax=docker/dockerfile:1
FROM golang:alpine AS builder
WORKDIR /src

ENV CGO_ENABLED=0 GOTOOLCHAIN=auto
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN go build -trimpath -ldflags="-s -w" -o /out/rssbar ./cmd/rssbar

FROM alpine:3.21
RUN apk add --no-cache ca-certificates tzdata su-exec \
    && addgroup -g 1000 -S rssbar \
    && adduser -u 1000 -S -G rssbar -h /app rssbar
WORKDIR /app

COPY --from=builder /out/rssbar /usr/local/bin/rssbar
RUN mkdir -p /app/data /app/recipes /app/plugins \
    && chown -R rssbar:rssbar /app/data \
    && printf '%s\n' \
      '#!/bin/sh' \
      'set -e' \
      'if [ "$(id -u)" = "0" ]; then' \
      '  mkdir -p /app/data /app/data/media_cache' \
      '  chown -R rssbar:rssbar /app/data 2>/dev/null || true' \
      '  exec su-exec rssbar /usr/local/bin/rssbar "$@"' \
      'fi' \
      'exec /usr/local/bin/rssbar "$@"' \
      > /usr/local/bin/rssbar-entrypoint.sh \
    && chmod +x /usr/local/bin/rssbar-entrypoint.sh

EXPOSE 8080 2525
ENTRYPOINT ["/usr/local/bin/rssbar-entrypoint.sh"]
