# okx-spot-provider Specification

## Purpose

Connect OKX Spot public market data to FinChart through the shared provider contract, preserving native instrument identity, UTC candle boundaries, and provider errors during history and live updates.

## Requirements

### Requirement: Discover active OKX Spot instruments
The provider MUST expose live OKX Spot instruments with venue `okx`, market type `spot`, native instrument ID, and a readable base/quote display name.

#### Scenario: Look up live Spot markets
- **WHEN** a client requests OKX Spot instruments
- **THEN** the provider returns live Spot instruments with their native OKX IDs

#### Scenario: Keep venue identity distinct
- **WHEN** another provider exposes the same base and quote currencies
- **THEN** the OKX instrument remains identified by venue `okx` and market type `spot`

### Requirement: Normalize OKX candles
The provider MUST convert OKX candle timestamps, OHLC values, base-currency Spot volume, and confirmation state into the shared candle contract.

#### Scenario: Convert an OKX Spot candle
- **WHEN** the provider receives a valid OKX candle row
- **THEN** it returns the open time in Unix seconds, numeric OHLCV values, and `confirm` as the closed state

#### Scenario: Reject malformed candle data
- **WHEN** a required timestamp, price, volume, or confirmation field is malformed or violates candle bounds
- **THEN** the provider returns a structured provider error and emits no invalid candle

### Requirement: Match OKX bars to shared timeframe boundaries
The provider MUST request OKX UTC bars where available and MUST aggregate smaller bars when an OKX bar boundary does not match FinChart's shared UTC timeframe rules.

#### Scenario: Use UTC-native bars
- **WHEN** a request uses a shared timeframe with an OKX UTC bar variant
- **THEN** the provider returns candles whose open times match FinChart's UTC bucket boundaries

#### Scenario: Keep the shared 3D anchor
- **WHEN** the provider returns 3D candles
- **THEN** each candle starts on a three-calendar-day boundary anchored at 2025-01-01 00:00 UTC

### Requirement: Paginate OKX candle history
The provider MUST fetch OKX history in pages of no more than 300 rows, preserve requested time bounds, deduplicate by candle open time, and return ascending candles.

#### Scenario: Retrieve more than one page
- **WHEN** a request needs more than 300 candles
- **THEN** the provider continues paging toward older candles and returns available results in ascending order

#### Scenario: Resolve overlapping or out-of-range rows
- **WHEN** a page repeats a candle or includes a row outside the requested bounds
- **THEN** the provider returns each in-range candle once

### Requirement: Stream OKX candle updates
The provider MUST stream normalized OKX candle updates for each subscribed Spot instrument and timeframe, including changes to an open candle and its confirmed state.

#### Scenario: Update an open candle
- **WHEN** OKX sends a candle with `confirm` equal to `0`
- **THEN** the provider emits the candle as open using its open timestamp

#### Scenario: Confirm a candle
- **WHEN** OKX sends the final candle update with `confirm` equal to `1`
- **THEN** the provider emits the candle as closed without creating another timestamp

### Requirement: Recover OKX streams without changing venue
The provider MUST maintain OKX WebSocket subscriptions with heartbeat handling, bounded reconnect backoff, history backfill, and cancellation cleanup.

#### Scenario: Recover a disconnected stream
- **WHEN** the OKX stream disconnects unexpectedly
- **THEN** the provider reconnects, backfills the missing interval, and resumes the same OKX subscription

#### Scenario: Release a subscription during recovery
- **WHEN** a client releases its subscription while reconnect or backfill is pending
- **THEN** the provider cancels recovery work and releases sockets and timers without emitting later events

### Requirement: Surface OKX source status and errors
The local service MUST expose OKX availability and safe provider errors so clients can display them without switching to another venue or sample data.

#### Scenario: Public endpoint returns an error
- **WHEN** OKX discovery, history, or streaming reports an access, rate-limit, or provider error
- **THEN** the service reports the OKX source error and preserves OKX as the selected venue

#### Scenario: Recover source availability
- **WHEN** the OKX stream reconnects and its backfill completes
- **THEN** the source status reports OKX Spot as available again
