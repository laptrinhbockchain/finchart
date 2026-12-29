# bybit-spot-provider Specification

## Purpose

Connect Bybit Spot public market data to FinChart through the shared provider contract, preserving venue identity, UTC candle boundaries, and provider errors during history and live updates.

## Requirements

### Requirement: Discover active Bybit Spot instruments
The provider MUST expose Bybit Spot instruments with venue `bybit`, market type `spot`, native symbol, and a readable base/quote display name.

#### Scenario: Look up Spot markets
- **WHEN** a client requests Bybit Spot instruments
- **THEN** the provider returns active Spot instruments with their native symbols

#### Scenario: Keep venue identity distinct
- **WHEN** another provider exposes the same base and quote currencies
- **THEN** the Bybit instrument remains identified by venue `bybit` and market type `spot`

### Requirement: Normalize Bybit candles
The provider MUST convert Bybit candle timestamps, OHLC values, base-currency Spot volume, and confirmation state into the shared candle contract.

#### Scenario: Convert a Bybit Spot candle
- **WHEN** the provider receives a valid Bybit candle update
- **THEN** it returns the open time in Unix seconds, numeric OHLCV values, and the correct closed state

#### Scenario: Reject malformed candle data
- **WHEN** a required timestamp, price, or volume is malformed or violates candle bounds
- **THEN** the provider returns a structured provider error and emits no invalid candle

### Requirement: Match Bybit bars to shared timeframe boundaries
The provider MUST use Bybit native bars only when their boundaries match FinChart's UTC timeframe rules and MUST aggregate smaller bars when a target boundary does not match.

#### Scenario: Use matching native bars
- **WHEN** a request uses a shared timeframe with a Bybit native interval
- **THEN** the provider returns candles whose open times match FinChart's UTC bucket boundaries

#### Scenario: Aggregate the shared 3D timeframe
- **WHEN** a client requests 3D candles
- **THEN** the provider aggregates daily candles into three-calendar-day buckets anchored at 2025-01-01 00:00 UTC

### Requirement: Paginate Bybit candle history
The provider MUST request only Spot data, retrieve no more than 1000 rows per page, preserve requested bounds, deduplicate by candle open time, and return candles in ascending order.

#### Scenario: Retrieve history spanning multiple pages
- **WHEN** a request needs more candles than one Bybit page contains
- **THEN** the provider continues toward older timestamps and returns available candles in ascending order

#### Scenario: Resolve overlapping or out-of-range rows
- **WHEN** a page repeats a candle or includes a row outside requested bounds
- **THEN** the provider returns each in-range candle once

### Requirement: Stream Bybit candle updates
The provider MUST stream normalized updates for each subscribed Bybit Spot instrument and timeframe, including open candle changes and final confirmation.

#### Scenario: Update an open candle
- **WHEN** Bybit sends a kline with `confirm` false
- **THEN** the provider emits the candle as open using its candle start timestamp

#### Scenario: Confirm a candle
- **WHEN** Bybit sends the final update with `confirm` true
- **THEN** the provider emits that candle as closed without creating another timestamp

### Requirement: Recover Bybit streams without changing venue
The provider MUST maintain subscriptions with heartbeat handling, bounded reconnect backoff, history backfill, and cancellation cleanup.

#### Scenario: Recover a disconnected stream
- **WHEN** the Bybit stream disconnects unexpectedly
- **THEN** the provider reconnects, backfills the missing interval, and resumes the same Bybit subscription

#### Scenario: Release a subscription during recovery
- **WHEN** a client releases its subscription while reconnect or backfill is pending
- **THEN** the provider cancels recovery and releases sockets and timers without emitting later events

### Requirement: Surface Bybit source status and errors
The local service MUST expose Bybit availability and safe provider errors so clients can display them without switching venue or data source.

#### Scenario: Public endpoint returns an error
- **WHEN** Bybit discovery, history, or streaming reports an access, rate-limit, or provider error
- **THEN** the service reports the Bybit error and preserves Bybit as the selected venue

#### Scenario: Recover source availability
- **WHEN** the Bybit stream reconnects and its backfill completes
- **THEN** the source status reports Bybit Spot as available again
