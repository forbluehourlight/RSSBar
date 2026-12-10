# syntax=docker/dockerfile:1
FROM golang:1.26-alpine AS builder
WORKDIR /src

ENV CGO_ENABLED=0 GOTOOLCHAIN=auto
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN go build -trimpath -ldflags="-s -w" -o /out/rssbar ./cmd/rssbar

FROM alpine:3.21
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app

COPY --from=builder /out/rssbar /usr/local/bin/rssbar
RUN mkdir -p /app/data /app/recipes /app/plugins

EXPOSE 8080 2525
ENTRYPOINT ["/usr/local/bin/rssbar"]
