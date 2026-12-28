# candle-aggregation Specification

## Purpose

Defines deterministic aggregation of smaller OHLCV candles into larger market-timeframe candles while preserving calendar boundaries, gaps, and bucket closure state.

## Requirements

### Requirement: Market-specific timeframe boundaries
Aggregation MUST place candles into supported target timeframe buckets using UTC calendar dates for crypto and Asia/Ho_Chi_Minh calendar dates for Vietnamese equities.

#### Scenario: Group crypto candles by calendar boundaries
- **WHEN** smaller crypto candles are aggregated into 3D, 1W, or 1M candles
- **THEN** 3D windows use the fixed 2025-01-01 UTC anchor, weeks start on Monday UTC, and months start on the first day of the UTC month

#### Scenario: Group Vietnamese equity candles by local calendar boundaries
- **WHEN** smaller equity candles are aggregated into 3D, 1W, or 1M candles
- **THEN** dates and boundaries use Asia/Ho_Chi_Minh, 3D windows use the 2025-01-01 local-date anchor, weeks start Monday, and months start on the first local calendar day

#### Scenario: Keep timestamp mapping consistent with aggregation
- **WHEN** a timestamp is mapped to one of the aggregated timeframe buckets
- **THEN** it uses the same market timezone and bucket anchor as candle aggregation

### Requirement: OHLCV aggregation
For each nonempty target bucket, aggregation MUST use the first open, maximum high, minimum low, last close, and sum of source volumes that share a consistent unit.

#### Scenario: Aggregate the documented candles
- **WHEN** candles (10, 13, 9, 12, 5), (12, 15, 11, 14, 7), and (14, 16, 12, 13, 3) belong to one target bucket
- **THEN** the result is (10, 16, 9, 13, 15)

#### Scenario: Aggregate candles in chronological order
- **WHEN** valid source candles arrive out of timestamp order
- **THEN** the aggregate uses the earliest candle's open and the latest candle's close

### Requirement: Compatible and valid source candles
Aggregation MUST reject unsupported source-to-target intervals and malformed OHLCV input with a clear error, without returning partial aggregates.

#### Scenario: Reject an incompatible interval
- **WHEN** the source timeframe is not smaller than or cannot be aligned within the requested target timeframe
- **THEN** aggregation reports an incompatible-interval error

#### Scenario: Reject malformed OHLCV data
- **WHEN** any input candle has a non-finite value, negative volume, or invalid OHLC bounds
- **THEN** aggregation reports the invalid candle and returns no aggregate result

### Requirement: Deterministic duplicates and gaps
Aggregation MUST resolve duplicate source timestamps by keeping the last occurrence in input order, return candles in ascending time order, and omit empty target buckets without fabricating candles.

#### Scenario: Resolve duplicate and out-of-order input
- **WHEN** an input list contains repeated timestamps and unique timestamps out of order
- **THEN** the last input occurrence for each timestamp contributes once and the resulting buckets are time ordered

#### Scenario: Keep non-trading dates and empty intervals absent
- **WHEN** source candles omit a holiday, non-trading day, or interval with no trade
- **THEN** no source or target candle is created for the missing interval

### Requirement: Aggregate bucket closure state
An aggregate bucket MUST be marked closed only when its end boundary is at or before the supplied evaluation time and every contributing source candle is closed.

#### Scenario: Keep the latest incomplete bucket open
- **WHEN** the target bucket has not ended at the supplied evaluation time or any contributing source candle is open
- **THEN** the aggregate remains open

#### Scenario: Close a completed bucket
- **WHEN** the target bucket has ended and all contributing source candles are closed
- **THEN** the aggregate is marked closed
