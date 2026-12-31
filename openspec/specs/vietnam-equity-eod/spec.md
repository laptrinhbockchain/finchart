# vietnam-equity-eod Specification

## Purpose

Provides Vietnamese equity daily market data and aggregated chart timeframes while making access, data rights, freshness, and price adjustment status explicit to the user.

## Requirements

### Requirement: Verified Vietnamese equity source availability
The system MUST keep Vietnamese equity retrieval unavailable until provider entitlement, usage rights, venue coverage, and price adjustment behavior have been verified for the configured account.

#### Scenario: Provider qualification is incomplete
- **WHEN** any required provider qualification is missing
- **THEN** the source reports a verification-required state and does not fetch or display provider candles

#### Scenario: Provider qualification and credentials are available
- **WHEN** the configured provider has verified qualification and valid credentials
- **THEN** the source may list only verified HOSE, HNX, and UPCoM instruments and load authorized history

### Requirement: Daily history refresh and freshness status
The system MUST fetch missing Vietnamese equity daily sessions when the workspace opens and expose the last successful update and any stale or error state without running a background scheduler.

#### Scenario: Open with missing sessions
- **WHEN** an authorized instrument is opened with a cached daily series that ends before the latest available session
- **THEN** the system requests only sessions after the cached end and reports the new last successful update

#### Scenario: Reopen with current data
- **WHEN** an instrument is opened while its in-memory daily series is already current
- **THEN** the system reuses that series without an unnecessary provider request

#### Scenario: Provider data is stale or unavailable
- **WHEN** the latest session cannot be fetched
- **THEN** the workspace keeps the last available series and visibly reports its update date and stale or error state

### Requirement: Vietnamese equity timeframe support
The system MUST provide 1D, 3D, 1W, and 1M chart history using actual daily sessions and the Vietnamese market calendar.

#### Scenario: Select a supported equity timeframe
- **WHEN** the user selects 1D, 3D, 1W, or 1M for a Vietnamese equity chart
- **THEN** the chart shows native daily candles or candles aggregated from actual daily sessions with Asia/Ho_Chi_Minh boundaries

#### Scenario: Encounter a holiday or missing session
- **WHEN** the source has no candle for a holiday, weekend, or no-trade session
- **THEN** the system omits that session and does not fabricate a candle

### Requirement: Equity series adjustment convention
The system MUST expose the verified price adjustment convention for Vietnamese equity series and MUST NOT silently mix series with different or unknown conventions.

#### Scenario: Load a series with a verified convention
- **WHEN** an authorized series and its split or dividend history use the verified source convention
- **THEN** the system labels the series with that convention and applies it consistently

#### Scenario: Adjustment convention is unknown or inconsistent
- **WHEN** the source convention is unknown or a series would mix conventions
- **THEN** the system blocks the series and reports that adjustment verification is required

### Requirement: Safe local provider credentials
The system MUST keep provider credentials in the local API service environment and MUST NOT expose them to the browser, errors, or logs.

#### Scenario: Credentials are missing or invalid
- **WHEN** an equity request has missing or invalid provider credentials
- **THEN** the system returns an actionable source error without exposing credential values

#### Scenario: Browser requests equity history
- **WHEN** the browser requests an authorized equity instrument
- **THEN** provider credentials remain within the local API service

### Requirement: SSI daily OHLC requests use date-time boundaries
The system MUST format SSI daily OHLC `from` and `to` query values as `YYYY/MM/DD HH:mm:ss`. The `from` value MUST use the beginning of its Vietnam-calendar date and the `to` value MUST use the end of its Vietnam-calendar date.

#### Scenario: Request daily history from SSI
- **WHEN** the system requests a range of daily OHLC candles from SSI
- **THEN** `from` uses `YYYY/MM/DD 00:00:00` and `to` uses `YYYY/MM/DD 23:59:59` for the corresponding Vietnam-calendar dates

### Requirement: Progressive older SSI daily history
The system MUST retrieve older authorized SSI daily candles in bounded ranges when requested, continuing toward the security's earliest available trading date without limiting history to the initial load window.

#### Scenario: Request an older SSI history page
- **WHEN** an authorized chart requests SSI daily history before its earliest loaded candle
- **THEN** the system returns available candles in the requested range, in ascending order, while preserving the verified adjustment convention

#### Scenario: Extend SSI history across multiple windows
- **WHEN** a user continues navigating toward older SSI history across successive provider pages
- **THEN** the system makes bounded requests, merges each unique trading date once, and retains the accumulated history

#### Scenario: SSI has no older history
- **WHEN** SSI returns no candles before the earliest loaded trading date
- **THEN** the system reports that edge as exhausted and does not repeatedly request the same empty range
