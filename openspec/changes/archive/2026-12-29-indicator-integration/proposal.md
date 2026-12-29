# Proposal

## Why

FinChart charts currently show candles without technical indicators, which limits the first multi-timeframe workspace for comparing price and momentum. Independent per-chart indicators let users build those views without coupling settings across timeframes.

## What Changes

- Add per-chart indicator instances for SMA, EMA, RSI, MACD, Bollinger Bands, ATR, and Volume.
- Let users add multiple instances, edit their parameters and colors, toggle visibility, and remove them.
- Recalculate and render indicators as chart candles or timeframes change, while handling warm-up periods and missing values.
- Clean up indicator rendering resources with the owning chart and load only selected indicator modules.

## Capabilities

### New Capabilities
- `chart-indicators`: Per-chart technical indicator configuration, calculation, rendering, and lifecycle.

### Modified Capabilities

## Impact

- Affects `apps/web` chart controls, chart indicator adapter, and Vitest coverage.
- Adds the compatible `lightweight-charts-indicators` and `oakscriptjs` runtime dependencies.
- Uses the package's standard built-in indicators only; community ports with separate licenses are excluded.
