# Proposal

## Why

FinChart has timeframe boundary helpers and fixture candles, but no shared aggregation contract for deriving larger candles from smaller crypto or Vietnamese equity intervals. A deterministic aggregation layer will make OHLCV, calendar boundaries, missing sessions, and open-bucket behavior consistent before provider adapters consume it.

## What Changes

- Add a shared candle aggregation capability for supported larger timeframes, with explicit source and target interval compatibility checks.
- Use UTC calendar boundaries for crypto and Asia/Ho_Chi_Minh calendar dates for Vietnamese equities, including a documented 3D anchor, Monday-start weeks, and calendar months.
- Aggregate open from the first candle, high and low from extrema, close from the last candle, and volume by summing candles with a consistent unit.
- Keep empty buckets absent, retain valid gaps, deterministically order input, resolve duplicate timestamps by last occurrence in input order, and distinguish open from closed aggregate buckets.
- Reject malformed OHLCV and incompatible intervals with clear errors; add deterministic unit tests for aggregation and boundaries.

## Capabilities

### New Capabilities
- `candle-aggregation`: Aggregate valid smaller OHLCV candles into supported larger timeframe buckets using market-specific calendar boundaries.

### Modified Capabilities

## Impact

- Affects `apps/web/src/charts/timeframes.ts` and the chart candle model, and adds an aggregation module and Vitest coverage.
- No exchange adapters, live market requests, trading-calendar service, persistence, or provider volume conversion are included.
