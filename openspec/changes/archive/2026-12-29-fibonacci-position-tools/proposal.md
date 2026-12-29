# Proposal

## Why

Chart users need common tools to compare price swings, define trade risk/reward, and measure price or elapsed time directly on the chart. This extends the existing time/price drawing layer with explicit financial calculations and visible units.

## What Changes

- Add configurable Fibonacci retracement and extension levels anchored to chart prices.
- Add long and short position ranges with entry, stop, and target anchors plus risk/reward values.
- Add price and elapsed-time measurement drawings that report signed/absolute differences and units.
- Reuse chart drawing selection, anchor editing, color, lock, hide, delete, and undo behavior.
- Validate anchors and levels so calculations never produce NaN or infinite output.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chart-drawings`: add financial drawing tools, configurable Fibonacci levels, trade-range calculations, and price/time measurements.

## Impact

- Extends the drawing model, geometry, primitive renderer, and chart controls in `apps/web/src/charts/`.
- Adds deterministic unit and Playwright tests for known levels, risk/reward direction, measurements, and editing.
- No market-data API or new dependency is required; all calculations use drawing anchors.
