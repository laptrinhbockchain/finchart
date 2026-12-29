# Tasks

## 1. OKX discovery and normalization

- [x] 1.1 Add the OKX Spot adapter, public endpoint configuration, startup registration path, and deterministic instrument/candle fixtures; verify npm installation and workspace typecheck.
- [x] 1.2 Implement live Spot discovery, OKX response validation, interval mapping, candle normalization, and UTC boundary checks; verify fixtures cover native IDs, base volume, confirm flags, malformed rows, and the shared 3D anchor.

## 2. OKX history

- [x] 2.1 Implement backward pagination with 300-row limits, timestamp deduplication, requested bounds, cancellation, and stable rate-limit/provider errors; verify fixture tests cover overlapping pages, descending responses, 403/429 and OKX error codes, malformed JSON, and invalid candles.
- [x] 2.2 Document OKX public REST endpoints, candle limits, pagination direction, UTC bars, volume units, and error behavior; verify documentation matches adapter requests.

## 3. OKX streams and recovery

- [x] 3.1 Implement normalized business-channel candle updates and text ping/pong heartbeat handling; verify fake WebSocket tests cover heartbeat, open candles, and confirmed candle replacement.
- [x] 3.2 Implement bounded reconnect, resubscription, event buffering, REST backfill, and cancellation cleanup; verify fixture tests cover disconnect, gaps, deduplication, and release during recovery.

## 4. Service and workspace integration

- [x] 4.1 Expose OKX source status through the local API and register OKX without preventing API startup when public discovery is unavailable; verify service tests cover available/error status and no venue fallback.
- [x] 4.2 Add OKX Spot to the explicit source and instrument selector, load each active timeframe, subscribe to updates, and display status/errors; verify browser tests cover venue identity and no fallback to Binance or sample candles.
- [x] 4.3 Document local OKX source setup, workspace selection, public-data behavior, status, heartbeat, and recovery limits; verify documented commands match package scripts.

## 5. Verification

- [x] 5.1 Run unit/integration tests, browser tests, TypeScript checks, build, and authorized OKX REST/WebSocket smoke checks where available; report fixture results separately from live access and UTC boundary results.

## Workflow follow-up

- Archive the verified change and confirm both main specs are synced.
- Commit only OKX Spot implementation and OpenSpec artifacts with `feat: okx-spot`; do not push.
