# Tasks

## 1. Provider discovery and normalization

- [x] 1.1 Add the Bybit Spot provider, startup registration, endpoint configuration, and deterministic instrument/candle fixtures; verify installation and workspace typecheck with Node 24.
- [x] 1.2 Implement active Spot instrument discovery and candle normalization; verify native symbols, OHLCV, malformed rows, and confirmation flags with adapter tests.
- [x] 1.3 Implement shared timeframe mapping and 3D aggregation; verify 3D anchor, Monday-start 1W and month-start 1M boundaries with fixtures.

## 2. History and recovery behavior

- [x] 2.1 Implement backward REST pagination up to 1000 rows, deduplication, bounds, cancellation, and Bybit access/rate-limit errors; verify overlapping pages and 403/10006/malformed responses.
- [x] 2.2 Document Bybit REST endpoints, response order, volume unit, interval mapping, and rate-limit behavior; verify the docs against provider requests.
- [x] 2.3 Implement WebSocket subscription, JSON heartbeat, update normalization, reconnect/backfill, and cancellation; verify open/confirmed rows and fake socket recovery tests.

## 3. Workspace integration

- [x] 3.1 Expose Bybit source status from the API and register the venue without making API startup depend on successful discovery; verify API status and no cross-venue fallback tests.
- [x] 3.2 Add Bybit Spot source and instrument selection to the workspace; verify Playwright coverage for native identity, timeframe requests, errors, and no fallback.
- [x] 3.3 Document Bybit setup, workspace selection, stream status, and recovery; verify documented commands match package scripts.

## 4. Integration verification

- [x] 4.1 Run unit/integration tests, browser tests, typecheck, build, and authorized public REST/WebSocket smoke checks where available; report fixture outcomes, access limits, and live 3D/1W/1M boundary results separately.
