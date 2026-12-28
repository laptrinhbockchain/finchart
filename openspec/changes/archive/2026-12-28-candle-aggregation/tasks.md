# Tasks

## 1. Share candle and calendar boundaries

- [x] 1.1 Add explicit crypto UTC and Vietnamese equity calendar rules to the timeframe boundary and timestamp-mapping helpers, including the 2025-01-01 3D anchors; document them in `docs/04-market-data.md` and verify 3D, Monday-week, month, and year-boundary unit cases in both calendars.
- [x] 1.2 Add a reusable OHLCV candle shape with `isClosed` and adapt fixture/chart types only where needed; verify the existing fixture, timestamp mapping, and chart synchronization tests still pass.

## 2. Implement deterministic aggregation

- [x] 2.1 Add source-to-target compatibility checks and validate timestamps, OHLC bounds, finite values, volume, and `asOf`; verify incompatible and malformed inputs fail with clear errors and no partial result.
- [x] 2.2 Canonicalize duplicate and out-of-order source candles using the documented last-occurrence rule; verify repeated open-candle timestamps contribute once and outputs are in ascending time order.
- [x] 2.3 Aggregate open, high, low, close, and volume for supported target buckets while leaving empty buckets absent; verify DATA-01 output and DATA-03 holiday/no-trade gaps without synthetic candles.
- [x] 2.4 Preserve aggregate open/closed state using bucket end, `asOf`, and source closure flags; verify both an incomplete latest bucket and a completed bucket.

## 3. Verify integration

- [x] 3.1 Run `npm test`, `npm run typecheck`, and `npm run build` under Node.js 24; verify new DATA-01 through DATA-04 aggregation coverage and existing chart synchronization tests pass.
