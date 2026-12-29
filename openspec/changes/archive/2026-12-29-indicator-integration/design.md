# Design

## Context

`ChartPanel` owns one Lightweight Charts chart and candlestick series per chart slot. Candle data is normalized by the domain package, and chart updates currently replace candlestick data when timeframe or source data changes. Lightweight Charts does not calculate technical indicators itself.

## Goals / Non-Goals

**Goals:**
- Add independent indicator state and rendering for each chart.
- Keep calculation, display settings, and resource cleanup consistent for the seven initial indicators.
- Recompute from the chart's current normalized candles, including timeframe changes and open-candle updates.

**Non-Goals:**
- Community script catalog, indicator persistence, custom scripts, or live provider work.
- New indicators beyond the seven in the proposal.

## Decisions

- Pin `lightweight-charts-indicators` and its `oakscriptjs` peer dependency to compatible exact versions after checking the installed Lightweight Charts version and package API. Dynamically import only the six allowlisted standard calculation chunks from the pinned package; the package-wide loader manifest also includes every community port, so it is not used. Use Lightweight Charts' histogram series for Volume, which has no standard module in the package loader.
- Add a small web adapter that translates `Candle` values and a chart-local indicator configuration into the package's input/result and renderer APIs. Keep one renderer/resource owner per indicator instance so removal and chart teardown are explicit.
- Keep indicator state inside each `ChartPanel` instance. Configuration edits affect only that chart. Recalculate outputs when the chart's candles, timeframe, parameters, color, or visibility change; use the current candle set as the source of truth so timeframe switches do a full recalculation.
- Represent unavailable warm-up values as unavailable, never as zero or another finite value. Missing input candles remain gaps; the adapter does not synthesize bars. Show a concise insufficient-history state when no usable output is available.
- Use fixed unit fixtures for calculations and update behavior. Numerical comparisons use an absolute tolerance of `1e-8` for deterministic indicator outputs unless a package calculation is explicitly documented to require a larger tolerance.
- Enable only standard built-in indicators. The package's standard code is MIT licensed; community ports may retain separate upstream licenses and are excluded from this feature and bundle. Preserve the package license and dependency attribution with the installed dependency.

## Risks / Trade-offs

- [Package internal chunk paths change] → Pin the dependency exactly and cover each supported calculation and rendering path with fixed tests; update the allowlist deliberately on dependency upgrades.
- [A separate indicator pane can remain after removal] → Give each instance renderer ownership and clear it during remove, hide, data replacement as needed, and chart teardown.
- [Recalculating full history can cost more for large datasets] → Use the library's incremental rendering support only where verified by tests; prioritize correct output on timeframe/data changes.
- [Community entries may carry different licenses] → Load only the seven allowlisted standard indicator IDs, never the community catalog.

## Migration Plan

No persisted chart configuration exists to migrate. Install pinned dependencies, add the adapter and chart controls, run unit, browser, typecheck, and build checks, then archive the OpenSpec delta into the main chart-indicators spec. Rollback removes the adapter and dependencies without changing stored data.
