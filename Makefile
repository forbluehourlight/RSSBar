.PHONY: build-core test-core test-worker test run-core run-worker deploy-lite

build-core:
	cd core && go build -o bin/rssbar ./cmd/rssbar

test-core:
	cd core && go test -v ./...

test-worker:
	cd worker && pytest -v

test: test-core test-worker

run-core:
	cd core && RSSBAR_RECIPES_DIR=../recipes go run ./cmd/rssbar

run-worker:
	cd worker && uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload

deploy-lite:
	chmod +x scripts/deploy-vps.sh && ./scripts/deploy-vps.sh lite
