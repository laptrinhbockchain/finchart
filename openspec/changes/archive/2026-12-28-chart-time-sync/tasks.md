# Tasks

## 1. Add chart and browser-test tooling

- [x] 1.1 Add TradingView Lightweight Charts and Playwright test-runner dependencies to the existing npm workspace, add a separate root `test:e2e` script and Playwright configuration, and update the lockfile; verify `npm install` succeeds under Node.js 24 and the unit-test command excludes browser specs.

## 2. Build deterministic candle and time-mapping logic

- [x] 2.1 Add fixed UTC OHLCV fixtures for BTC/USDT at 15m, 1h, 4h, 1D, 3D, 1W, and 1M, including a deliberate gap and enough history to pan and zoom; verify fixture values and timestamps are identical across reloads and all candles satisfy OHLCV bounds.
- [x] 2.2 Implement timeframe interval and timestamp-to-candle mapping helpers, then add Vitest coverage for all supported timeframes, interval boundaries, and gaps; verify a timestamp maps only to a candle containing it and never to a neighboring candle across a gap.

## 3. Implement synchronization coordination

- [x] 3.1 Implement a workspace synchronization coordinator for absolute UTC visible ranges and crosshair timestamps with source IDs and an echo guard; add Vitest cases for updates from each source chart and callback suppression, and verify synchronized updates do not loop or re-emit as user input.
- [x] 3.2 Cover range mapping when target fixtures have shorter histories and crosshair mapping when candles are missing; verify only available data is exposed and boundary states are returned without fabricating candles.

## 4. Implement the chart workspace and browser coverage

- [x] 4.1 Replace the static landing content with four Lightweight Charts candlestick panels for the shared BTC/USDT fixture, add independent timeframe controls and chart-count controls capped at four, and add Playwright coverage for initial rendering and independent timeframe changes; verify all four charts render with the same symbol and changing one selector leaves the other timeframes unchanged.
- [x] 4.2 Wire chart pan, zoom, and crosshair events through the coordinator and add Playwright scenarios for range synchronization, timestamp mapping, gaps, and history limits; verify interaction from each chart updates the others and settles without repeated updates.
- [x] 4.3 Document the Node.js 24 prerequisite and unit/browser test commands, including the Playwright browser-install command, in README; verify every documented command matches a root npm script or the stated install command.

## 5. Run full acceptance checks

- [x] 5.1 Run `npm install`, `npm test`, `npm run test:e2e`, `npm run typecheck`, and `npm run build` under Node.js 24; verify the four-chart, timeframe, pan/zoom, crosshair, missing-history, loop-prevention, and existing-foundation checks pass, and record any browser-environment limitation.
