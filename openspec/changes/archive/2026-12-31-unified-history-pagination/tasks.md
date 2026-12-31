# Tasks

## 1. Provider history ranges

- [x] 1.1 Add SSI older-range extension and bounded-window merge by trading date; verify provider tests cover requests before the initial cache, overlapping pages, exhausted history, and adjusted-series retention.
- [x] 1.2 Verify Binance, OKX, and Bybit honor bounded `from` and `to` ranges; existing deterministic adapter tests cover provider paging, overlap removal, ascending order, and range endpoints.

## 2. Shared chart-edge loading

- [x] 2.1 Replace the Binance-only chart edge handler with a shared live-source loader for older and newer bounded pages; verify unit and Chrome E2E tests cover all four venues, direction, empty-edge exhaustion, and duplicate in-flight suppression.
- [x] 2.2 Merge page results only into the matching market/timeframe series and preserve synchronized absolute ranges; verify tests discard stale responses after source/timeframe changes and retain one candle per timestamp.
- [x] 2.3 Keep deterministic sample history finite; verify the boundary selector returns no live request for sample data.

## 3. Integration verification

- [x] 3.1 Run relevant API and web tests, both typechecks, and both builds; record passed, failed, and blocked checks separately.
- [x] 3.2 Verify browser navigation reaches older and newer loaded history for Binance, OKX, Bybit, and SSI without disrupting cross-chart range synchronization; confirm fixture-based Chrome E2E and live read-only history smoke for all four providers.
