# Design

## Context

See proposal.md for motivation and specs/candle-aggregation/spec.md for behavior. The current web chart code has UTC timeframe boundary helpers in `apps/web/src/charts/timeframes.ts` and a fixture-owned OHLCV shape in `fixtures.ts`; it does not model candle closure or market calendars.

## Goals / Non-Goals

**Goals:**
- Reuse one bucket-boundary implementation for aggregation and timestamp mapping.
- Make aggregation a deterministic, pure operation over one source series and an explicit evaluation time.
- Preserve gaps and closure state without introducing provider or storage behavior.

**Non-Goals:**
- Build a provider adapter, live aggregation pipeline, trading-calendar service, or volume-unit conversion.
- Add equity sessions or holidays that are not represented by input candles.
- Aggregate already-aggregated weekly or 3D bars into a bucket whose boundaries overlap them.

## Decisions

- Extend the current timeframe boundary helpers with a market-calendar argument: UTC for crypto and Asia/Ho_Chi_Minh for Vietnamese equities. Keep UTC as the default so existing chart callers retain their behavior. Interpret the 3D anchor date as 2025-01-01 in the selected calendar; use Monday and the first day of the calendar month for weekly and monthly boundaries. Alternatives were a separate aggregation-only calendar implementation, which risks mapper drift, and a UTC-only helper, which cannot represent Vietnamese local dates.
- Keep the aggregation function pure and require source timeframe, target timeframe, market calendar, volume unit, and `asOf` as explicit input. Aggregate one instrument series per call and preserve its volume unit; do not convert or combine units. A broader provider-aware series model is deferred until adapters exist.
- Allow only aligned source/target pairs: 15m may feed 1h, 4h, 1D, 3D, 1W, or 1M; 1h may feed 4h, 1D, 3D, 1W, or 1M; 4h may feed 1D, 3D, 1W, or 1M; 1D may feed 3D, 1W, or 1M. Reject equal, larger, and non-aligned source intervals. In particular, 3D and 1W candles are not used to construct overlapping weekly or monthly buckets; callers use smaller aligned source candles.
- Use a reusable OHLCV candle shape with an explicit `isClosed` flag for aggregation input and output. Validate all input before producing a result. Resolve duplicate timestamps by last occurrence in input order, then sort the canonical input by open time. This is deterministic for a given provider batch and allows an updated open candle to replace its earlier version.
- Group canonical source candles by the shared calendar bucket start. Emit only groups that contain source candles. For each group use first open, maximum high, minimum low, last close, and summed volume. Do not require a complete sequence of source bars because empty spans may be valid no-trade periods or holidays and no trading calendar is in scope.
- Compute aggregate `isClosed` as `bucketEnd <= asOf` and every contributing source candle's `isClosed`. This distinguishes an ended target period from a still-open source candle. Alternatives were copying the last source status (which can close a 3D/week/month bucket too early) or reading the system clock implicitly (which makes tests nondeterministic).
- Reject non-finite timestamps or values, negative volume, invalid OHLC bounds, unsupported intervals, and invalid evaluation times before returning any buckets. Include the offending timestamp or interval in the error so the caller can diagnose bad provider data.

## Risks / Trade-offs

- [Providers can represent daily equity timestamps at different times] → Require normalized source open times in the selected market calendar; provider-specific normalization remains outside this change.
- [No-trade gaps and missing provider data look alike without a trading calendar] → Preserve the observed gap and never synthesize a candle; defer distinguishing the cause until calendar/provider metadata exists.
- [Last-occurrence duplicate resolution depends on provider batch order] → Document the rule and canonicalize each batch before aggregation; provider adapters must supply stable update order for duplicate revisions.
- [A bucket may be closed with sparse source coverage] → Closure means the target period ended and all supplied source candles are closed, not that every expected source interval traded or arrived.

## Migration Plan

No persisted data is migrated. Add the shared calendar-aware boundary behavior and aggregation types/function, update fixture types only where needed to reuse the OHLCV shape, then keep existing chart fixtures and sync behavior covered by regression tests. Rollback removes the aggregation API and restores the UTC-only helper signature.
