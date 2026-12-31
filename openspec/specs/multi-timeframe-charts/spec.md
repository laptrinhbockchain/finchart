# multi-timeframe-charts Specification

## Purpose

Provides a same-symbol chart workspace for comparing deterministic candlestick data across independent timeframes with synchronized time navigation.

## Requirements

### Requirement: Same-symbol multi-chart workspace
The workspace MUST render one to four charts at the same time, and every chart MUST display the workspace's single symbol.

#### Scenario: Open the four-chart workspace
- **WHEN** the user opens the chart workspace
- **THEN** four charts for the same displayed symbol render simultaneously

#### Scenario: Keep the workspace within its chart limit
- **WHEN** the workspace adds or removes charts
- **THEN** it displays between one and four charts

### Requirement: Independent chart timeframes
Each chart MUST let the user select 15m, 1h, 4h, 1D, 3D, 1W, or 1M independently of the other charts.

#### Scenario: Change one chart timeframe
- **WHEN** the user changes the timeframe on one chart
- **THEN** that chart displays the selected timeframe while the other charts retain their selected timeframes

### Requirement: Deterministic sample candles
The workspace MUST render OHLCV candles from deterministic sample data for its shared symbol and supported timeframes without requiring a live market provider.

#### Scenario: Render sample data consistently
- **WHEN** the user opens or reloads the workspace
- **THEN** the same sample candle values and timestamps are available for each supported timeframe
- **AND** each candle uses its actual open time and OHLCV values

### Requirement: Crosshair synchronization by timestamp
Moving a chart crosshair MUST synchronize other charts by absolute timestamp so each target chart identifies the candle containing that time, without copying a logical index.

#### Scenario: Map a timestamp to different timeframe candles
- **WHEN** the user moves a crosshair to a timestamp inside candles on charts with different timeframes
- **THEN** each chart identifies the candle whose time interval contains that timestamp

#### Scenario: No candle contains the synchronized timestamp
- **WHEN** a target chart has no candle containing the source timestamp
- **THEN** that chart clears or omits its synchronized crosshair instead of assigning a nonexistent or unrelated candle

### Requirement: Visible time range synchronization
Panning or zooming any chart MUST synchronize the corresponding absolute visible time range across the other charts, mapped to each chart's available candle boundaries.

#### Scenario: Pan or zoom any chart
- **WHEN** the user pans or zooms one chart
- **THEN** the other charts update to the corresponding absolute time range
- **AND** updates settle after the input ends without repeated renders or a feedback loop

### Requirement: Missing candles and insufficient history
The workspace MUST show the current data boundary when a requested range exceeds available sample history and MUST NOT fabricate candles or map a crosshair to a missing candle.

#### Scenario: Request time outside available history
- **WHEN** the synchronized visible range extends beyond a chart's available sample candles
- **THEN** the chart indicates the available history limit and renders only available candles

#### Scenario: Encounter a gap in sample candles
- **WHEN** a visible range or crosshair timestamp falls in a gap between available candles
- **THEN** the chart leaves the gap empty and does not fabricate a candle or crosshair position

### Requirement: Explicit market source selection and status
The workspace MUST let users choose deterministic sample data or a Binance Spot, OKX Spot, or Bybit Spot instrument and MUST show the selected source's loading, available, disconnected, or error state.

#### Scenario: Select a Binance Spot instrument
- **WHEN** the user selects Binance Spot, OKX Spot, or Bybit Spot and a listed instrument
- **THEN** every chart displays that same venue-specific instrument while retaining its independent timeframe

#### Scenario: Show a provider error
- **WHEN** Binance, OKX, or Bybit history or streaming fails
- **THEN** the workspace displays the selected provider's source error and does not silently replace it with sample data or another venue

#### Scenario: Return to sample data
- **WHEN** the user explicitly selects deterministic sample data
- **THEN** all charts display the existing sample instrument and release the previous live provider subscriptions

### Requirement: Independent price display types
Each chart MUST offer Candlestick, Line and Area price displays independently of other charts.

#### Scenario: Change one price display
- **WHEN** a user changes a chart from Candlestick to Line or Area
- **THEN** it plots closing prices for that chart and retains its timeframe, indicators, drawings and synchronized time range
- **AND** other charts retain their display types

### Requirement: Progressive history loading for live charts
For a live market source, the workspace MUST request additional candles when a chart approaches either edge of its loaded history and merge only in-range candles for the same instrument and timeframe.

#### Scenario: Load older candles near the left edge
- **WHEN** a live chart's visible range approaches its earliest loaded candle and older history may exist
- **THEN** the workspace requests an earlier page and appends its unique candles in ascending timestamp order

#### Scenario: Load newer candles near the right edge
- **WHEN** a live chart's visible range approaches its newest loaded candle and newer history may exist
- **THEN** the workspace requests a newer page and merges its unique candles in ascending timestamp order

#### Scenario: Reach a provider history boundary
- **WHEN** a provider returns no candles beyond a requested edge
- **THEN** the workspace stops requesting that edge until the source, instrument, or timeframe changes

#### Scenario: Keep charts and requests isolated
- **WHEN** more than one chart or source requests history during navigation
- **THEN** each result applies only to its originating instrument and timeframe, and repeated in-flight requests for the same edge do not create duplicate pages

#### Scenario: Navigate finite sample data
- **WHEN** a chart uses deterministic sample data and its visible range reaches a sample boundary
- **THEN** the workspace keeps the finite sample boundary behavior and does not issue a live history request
