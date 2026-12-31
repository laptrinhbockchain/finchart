# Spec Delta

## ADDED Requirements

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
