# Design

## Context

The web workspace is currently a static React page with Vite and Vitest. There is no chart library, chart data model, or browser test setup. See proposal.md for the motivation and the delta spec for user-visible behavior.

## Goals / Non-Goals

**Goals:**
- Replace the landing content with a browser-only workspace that starts with four useful chart panels.
- Keep chart lifecycle, time conversion, and synchronization testable outside the visual components.
- Exercise both synchronization rules in unit tests and chart interactions in a browser test.

**Non-Goals:**
- Add a provider, network data layer, persistence model, indicator registry, or drawing model.
- Generalize the workspace to multiple instruments or chart layouts beyond the four-panel limit.

## Decisions

- Add TradingView Lightweight Charts to `apps/web` and keep the chart library behind a small React chart component. Each component owns one chart and candlestick series and disposes subscriptions and chart resources when it unmounts. This keeps library lifecycle details out of the workspace and synchronization rules.
- Start with four stable chart slots for one synthetic BTC/USDT instrument. Each slot has its own timeframe selector; adding and removing a slot changes the count but never the workspace symbol. BTC/USDT is a fixture choice, not a market selector.
- Keep checked-in deterministic OHLCV fixtures for each supported timeframe, with UTC open timestamps, explicit gaps, and enough history to pan and zoom. Use a fixed fixture origin for 3D buckets, Monday-start weekly buckets, and calendar-month buckets. Prebuilt per-timeframe fixtures avoid adding aggregation behavior to this chart-only change.
- Put synchronization in a workspace-level coordinator. It publishes absolute UTC time ranges and crosshair timestamps with an origin chart ID and transaction token. Applying a synchronized update is guarded so its resulting chart callbacks are ignored as echoes. This avoids logical-index coupling and feedback loops.
- Map a crosshair timestamp by searching for the target candle whose half-open interval contains it. If no candle contains the timestamp, clear that chart's crosshair. For a mapped candle, place the target crosshair at its open time and close price so the library receives a valid point.
- Synchronize visible ranges in absolute time. Each chart converts the shared range to its available candle boundaries; if the range exceeds its fixture, clamp to the available extent and show a history-limit state. Keep gaps empty rather than filling them.
- Use Vitest for pure timestamp mapping and coordinator echo-guard tests. Add a Playwright browser test for four simultaneous charts, pan/zoom propagation, crosshair mapping, and independent timeframe changes, following the test layers in docs/07-testing.md. Playwright covers the visible library interactions that unit tests cannot establish.

## Risks / Trade-offs

- [A library event or time-scale callback differs across chart versions] → Isolate Lightweight Charts calls in the chart component and validate with the browser test.
- [Synchronized ranges exceed the shorter fixture of a timeframe] → Clamp only to available data and show the limit; do not synthesize candles.
- [Chart creation and teardown can leak subscriptions during React rerenders] → Keep chart instances stable per slot and test cleanup when slots are removed or timeframes change.
- [Browser test setup may require a browser binary in CI] → Document the Playwright install command and keep unit tests independent of browser availability.

## Migration Plan

No data migration is needed. Replace the landing component with the chart workspace and add its dependency, fixtures, synchronization logic, and tests. Rollback restores the prior landing page and removes the chart-specific dependency and files.
