# Financial charting application plan

A personal web application for analyzing crypto and Vietnamese equities, with up to four time-synchronized charts, indicators, and drawing tools. The plan uses Lightweight Charts and lightweight-charts-indicators.

This document defines the scope and implementation order. A free Vietnamese equity data source and OKX connectivity still need to be verified during implementation.

## 1. Agreed scope

- A layout of one to four charts for the same market instrument, with independent timeframes and indicators. Synchronize the crosshair, zoom, and visible time range when panning.
- Support minute, hourly, and daily timeframes, plus 3D, 1W, and 1M. Vietnamese equities use end-of-day data and therefore support daily and longer timeframes.
- Provide a range of drawing tools. Allow drawing sharing across charts for the same instrument to be toggled, with sharing enabled by default.
- Create and save multiple categories, each containing multiple symbols or pairs.
- Support Binance Spot, OKX Spot, and Bybit Spot for crypto. Automatically fetch Vietnamese equity end-of-day data when the application opens. The user can register for a data API if it is free.

## 2. Proposed design

### Charts and time

Use React, TypeScript, and one Lightweight Charts instance per chart. Normalize timestamps, map the crosshair to the candle containing the corresponding time, and propagate the visible time range when panning or zooming. Prevent synchronization feedback loops.

One layout could contain 1D, 3D, 1W, and 1M charts. The proposal uses a fixed anchor for three-calendar-day intervals, Monday as the start of the week, and calendar months. Use UTC for crypto and Vietnamese local dates for equities. Check each provider's native candle boundaries before using or aggregating them.

### Indicators and drawings

Integrate lightweight-charts-indicators through a per-chart indicator manager. Start with SMA, EMA, RSI, MACD, Bollinger Bands, ATR, and Volume. Allow parameter and color changes, hiding, and removal. Review each community script's license and load indicators on demand.

Build drawing tools using series primitives. The proposed tools include trend lines, horizontal and vertical lines, rays, parallel channels, rectangles, ellipses, polylines, arrows, text, Fibonacci tools, buy and sell position ranges, and price or time measurements. Store anchors in time and price coordinates. Support selection, dragging, color changes, locking, hiding, deletion, and undo. Evaluate Pitchfork, Gann, and other advanced tools after the basic set.

### Categories and storage

Use IndexedDB as the proposed store for categories, layouts, timeframes, indicators, and drawings. Identify instruments by venue, market type, base and quote assets, or stock ticker to avoid collisions across venues. An instrument can belong to multiple categories. Provide versioned backup export and import.

### Saving and managing chart configurations

Allow users to save, reopen, rename, duplicate, and delete multiple named chart configurations. Each configuration stores chart count and layout, instrument, each chart's timeframe, indicators and parameters, and synchronization settings. Drawings are stored per instrument or per chart according to the sharing mode.

Automatically save the latest working session when it changes. Opening a saved configuration restores its settings and reloads market data. Changes to the current session update a named configuration only when the user explicitly overwrites it.

### Data

A local Node.js service calls APIs that require credentials and normalizes OHLCV data. Keep credentials in the service and out of source code and logs. Crypto uses REST for history and WebSocket for live candles, with reconnection and backfilling. On startup, check the latest Vietnamese equity trading date and fetch missing data.

Evaluate SSI FastConnect first, with DNSE as a fallback. Separate data fees, storage rights, HOSE/HNX/UPCoM coverage, and history must be verified with a real account. CSV is a fallback import option.

## 3. Implementation stages

### Stage 1. Verify libraries and data sources

Confirm compatible versions of both libraries, primitives, indicator rendering, and licenses. Test REST and WebSocket in the actual runtime environment. Verify equity data access, fees, coverage, and price adjustments.

Acceptance: a capability and limitations matrix for each source, valid sample data, and a plan for source failures. Automated equity updates remain unverified until a free API key is available.

### Stage 2. Application shell and synchronization

Build layouts of one, two, or four charts, with instrument and timeframe selection. Normalize time and synchronize crosshairs, zoom, and panning.

Acceptance: BTC/USDT displays 15m, 1h, 4h, and 1D using verifiable sample data. Also test 1D, 3D, 1W, and 1M. Actions on any chart update the others, including when candles are missing.

### Stage 3. Crypto data

Implement adapters for Binance Spot, OKX Spot, and Bybit Spot. Map symbols, timeframes, volume, and candle status. Paginate history, manage WebSocket streams, and backfill after disconnects.

Acceptance: select each venue, load history, and receive new candles. Test 403 and 429 errors and 3D, 1W, and 1M. Do not silently switch venues when a source fails.

### Stage 4. Vietnamese equities

Integrate the free source verified in Stage 1. On startup, fetch missing daily data and aggregate 3D, 1W, and 1M candles using the Vietnamese trading calendar.

Acceptance: check HOSE, HNX, and UPCoM symbols within source coverage and display the last update time. Test holidays, invalid credentials, adjusted prices, and periods without trades.

### Stage 5. Indicators

Integrate the initial indicators, parameters, and colors. Recalculate when candles change and check license conditions before adding community scripts.

Acceptance: two charts for the same instrument can use different indicators. Compare results against fixed OHLCV data and test insufficient history and open candles.

### Stage 6. Drawing tools

Build shared anchor placement, selection, and editing. Add the listed tools incrementally, including locking, hiding, deletion, and undo.

Acceptance: drawings retain their time and price positions after zooming, panning, and changing timeframes. Sharing can be toggled without mixing drawings across venues.

### Stage 7. Categories and storage

Create, rename, and delete categories, and add, remove, and reorder instruments. Save, reopen, rename, duplicate, delete, and explicitly overwrite named chart configurations. Automatically save the latest session. Propose backup and restore.

Acceptance: refreshing restores the current state. Save two configurations with different layouts and indicators and reopen each. Test empty categories, duplicate names, deletion, and older stored data.

### Stage 8. Testing and completion

Run unit, integration, and UI tests. Test four charts with multiple indicators, drawings, and long histories.

Acceptance: core workflows survive symbol changes, network loss, and reloads. Test the UI in a browser and record the results. Provide local setup instructions and a list of remaining limitations.

## 4. Dependencies and risks

Stage 1 verifies sources and libraries. Stage 2 provides the foundation for data adapters, indicators, and drawings. Storage depends on the configuration and drawing models. Stage 8 verifies the complete workflow.

- OKX returned HTTP 403 in the research environment. Verify access in the deployment environment and comply with access conditions.
- Binance and Bybit returned candles in public HTTP checks. WebSocket has not yet been tested. Equity API access and data still require real credentials.
- The indicator library includes community scripts with separate licenses. Review them before use or distribution. Manual drawing tools require additional development.

## 5. References

- [Lightweight Charts](https://github.com/tradingview/lightweight-charts)
- [lightweight-charts-indicators](https://github.com/deepentropy/lightweight-charts-indicators)
- [Binance Spot Market Data](https://github.com/binance/binance-spot-api-docs/blob/master/faqs/market_data_only.md)
- [OKX API](https://www.okx.com/docs-v5/en/)
- [Bybit Kline](https://bybit-exchange.github.io/docs/v5/market/kline)
- [SSI OHLC](https://developers.ssi.com.vn/en/docs/api-reference/data-ohlc)
- [SSI FAQ](https://developers.ssi.com.vn/docs/faq/service-overview)
- [DNSE OHLC](https://developers.dnse.com.vn/docs/dnse/get-ohlc-history/)
