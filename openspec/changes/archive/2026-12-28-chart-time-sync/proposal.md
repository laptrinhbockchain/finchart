# Proposal

## Why

FinChart currently has only a static home page, so users cannot compare the same instrument across timeframes. A four-chart workspace with deterministic candle data establishes the core interaction model before live providers and other chart features are added.

## What Changes

- Replace the static landing content with a first functional workspace using TradingView Lightweight Charts.
- Render up to four candlestick charts for one shared symbol, with independently selectable 15m, 1h, 4h, 1D, 3D, 1W, and 1M timeframes.
- Synchronize crosshairs by absolute timestamp and synchronize visible time ranges across charts without feedback loops.
- Use deterministic sample OHLCV data and show clear limits when a chart has missing candles or insufficient history.
- Add unit coverage for timestamp mapping and synchronization loop prevention.

## Capabilities

### New Capabilities
- `multi-timeframe-charts`: Same-symbol candlestick workspace with independent timeframes and synchronized time navigation.

### Modified Capabilities

## Impact

- Affects the `apps/web` workspace, chart dependencies, chart workspace UI, deterministic OHLCV fixtures, synchronization logic, and unit tests.
- No live exchange APIs, indicators, drawing tools, saved configurations, or persistence are included.
