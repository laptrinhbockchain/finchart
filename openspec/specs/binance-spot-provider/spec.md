# binance-spot-provider Specification

## Purpose

Connect Binance Spot public market data to FinChart through the shared provider contract, preserving Binance instrument identity and exposing failures and recovery state to local clients.

## Requirements

### Requirement: Discover Binance Spot instruments
The provider MUST expose Binance instruments that are currently trading and permit Spot trading, with venue `binance`, market type `spot`, native symbol, and a readable base/quote display name.

#### Scenario: Look up active Spot markets
- **WHEN** a client requests Binance instruments
- **THEN** the provider returns currently trading Spot instruments with their native Binance symbols

#### Scenario: Keep venue identity distinct
- **WHEN** another provider exposes an instrument with the same pair name
- **THEN** the Binance instrument remains identified by venue `binance` and market type `spot`

### Requirement: Normalize Binance candles
The provider MUST convert Binance kline open times, OHLC values, base-asset volume, and closed state into the shared candle contract.

#### Scenario: Convert a Binance kline
- **WHEN** the provider receives a valid Binance kline
- **THEN** it returns the open time in Unix seconds, numeric OHLCV values, and the provider's closed flag

#### Scenario: Reject malformed kline data
- **WHEN** any required time, price, volume, or closure field is malformed or violates candle bounds
- **THEN** the provider returns a structured provider error and emits no invalid candle

### Requirement: Paginate Binance history
The provider MUST retrieve history in pages within Binance's per-request limit, preserve the requested time bounds, deduplicate by candle open time, and return ascending candles.

#### Scenario: Retrieve history spanning multiple pages
- **WHEN** a requested time range contains more candles than one Binance page
- **THEN** the provider fetches subsequent pages and returns all available candles in ascending order

#### Scenario: Resolve overlapping pages
- **WHEN** adjacent provider pages repeat a candle open time
- **THEN** the candle appears once in the result

### Requirement: Match Binance intervals to shared timeframes
The provider MUST use native Binance bars only when their boundaries match FinChart's UTC timeframe rules and MUST aggregate smaller bars when a target boundary does not match.

#### Scenario: Return native supported timeframe bars
- **WHEN** a request uses 15m, 1h, 4h, 1D, 3D, 1W, or 1M and Binance bars match the shared UTC boundaries
- **THEN** the returned candles use those exact shared timeframe boundaries

#### Scenario: Respect the shared 3D anchor
- **WHEN** Binance 3D bars are returned for crypto
- **THEN** each bar starts on a three-calendar-day boundary anchored at 2025-01-01 00:00 UTC

### Requirement: Stream Binance candle updates
The provider MUST stream normalized Binance kline updates for each subscribed Spot instrument and timeframe, including updates to an open candle and its final closed state.

#### Scenario: Update an open candle
- **WHEN** Binance sends a kline update whose closed flag is false
- **THEN** the provider emits the corresponding open candle using its open timestamp

#### Scenario: Close a candle
- **WHEN** Binance sends the final kline update for a candle
- **THEN** the provider emits that candle as closed without creating a second candle timestamp

### Requirement: Recover Binance streams without changing venue
The provider MUST reconnect with bounded backoff after a stream disconnect, backfill the missing interval, resume updates, and release timers and sockets when its subscription is canceled.

#### Scenario: Recover a disconnected stream
- **WHEN** a Binance stream disconnects unexpectedly
- **THEN** the provider reconnects, backfills candles since the last completed candle, and resumes the same Binance subscription

#### Scenario: Cancel during reconnect
- **WHEN** a client releases a subscription while reconnect or backfill is pending
- **THEN** the provider cancels recovery work and closes the Binance socket without emitting later events

### Requirement: Surface Binance source status and errors
The local service MUST expose Binance availability and provider errors with structured status that the chart workspace can display without switching to another source.

#### Scenario: Public endpoint is unavailable
- **WHEN** Binance discovery or history returns an access, rate-limit, or provider error
- **THEN** the service reports a structured Binance source error and does not route the request to another venue

#### Scenario: Recover source availability
- **WHEN** the Binance provider reconnects and backfill completes
- **THEN** the source status reports that Binance Spot is available again
