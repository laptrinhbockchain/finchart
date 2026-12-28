# Tasks

## 1. Binance provider discovery and normalization

- [x] 1.1 Add the Binance Spot adapter, public endpoint configuration, startup registration path, `ws` runtime dependency, and deterministic exchange-info/kline fixtures; verify npm installation and workspace typecheck.
- [x] 1.2 Implement Spot instrument discovery, source status, interval mapping, candle normalization, and malformed payload rejection; verify fixture tests cover trading filters, symbol identity, OHLCV units, close state, and 3D UTC anchor alignment.

## 2. Binance REST history

- [x] 2.1 Implement bounded paginated kline history with timestamp deduplication, cancellation, stable error codes, and Retry-After parsing; verify fixture tests cover multiple pages, overlaps, bounds, 403, 429/418, malformed JSON, and invalid klines.
- [x] 2.2 Document Binance public REST endpoint selection, source limits, and error behavior; verify the documentation matches the adapter configuration.

## 3. Binance streaming and recovery

- [x] 3.1 Implement normalized live kline updates and closed-candle replacement by open time; verify deterministic WebSocket fixture tests cover open and closed updates.
- [x] 3.2 Implement bounded reconnect backoff, resubscription, event buffering, REST backfill, and cancellation cleanup; verify fixture tests cover disconnect, gap recovery, duplicate timestamps, and release during recovery.

## 4. Service and workspace integration

- [x] 4.1 Expose typed provider status through the local API and register Binance without preventing API startup when public discovery is unavailable; verify service tests cover available/error status and no venue fallback.
- [x] 4.2 Add explicit Sample/Binance source and Binance instrument selection to the workspace, load active timeframe history, subscribe to updates, and display loading/error/disconnected states; verify browser tests cover selection and that errors do not restore sample candles.
- [x] 4.3 Document local Binance source setup, public-data behavior, source status, and recovery limitations; verify documented service and workspace commands match package scripts.

## 5. Verification

- [x] 5.1 Run unit/integration tests, browser tests, TypeScript checks, build, and an authorized public endpoint smoke check where available; record fixture results separately from live access or regional limitations.

## Workflow follow-up

- Archive the verified change and confirm both main specs are synced.
- Commit only Binance Spot implementation and OpenSpec files with `feat: binance-spot`; do not push.
