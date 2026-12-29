# Design

## Context

Each `ChartPanel` owns a Lightweight Charts instance and candlestick series. The chart component already handles timeframe changes and synchronized ranges, but has no drawing state or primitive lifecycle.

## Goals / Non-Goals

**Goals:**
- Keep drawing models serializable and independent of pixels.
- Render and hit-test four line tools against each chart's current time and price scales.
- Keep chart gestures available outside drawing placement and anchor editing.
- Provide per-chart in-memory history and deterministic geometry tests.

**Non-Goals:**
- Geometric shapes, Fibonacci or position tools, cross-chart sharing, persistent storage, or redo.

## Decisions

- Store each anchor as a UTC epoch-seconds timestamp and finite price. Use one anchor for horizontal/vertical lines and two for trend lines/rays. Preserve these values on timeframe changes; apply the current chart calendar only when converting to Lightweight Charts coordinates.
- Attach one series primitive to the chart's candlestick series. Its pane view maps anchors with the current time scale and price scale on each viewport update. Keep hit testing in media coordinates and drawing models in domain coordinates.
- Use a small per-chart history object that snapshots immutable drawing arrays before supported mutations. This is sufficient for undo without adding a global state framework; the sharing feature can route collections later.
- Place single-anchor tools on the first pointer click and two-anchor tools on the second. Escape cancels an incomplete placement. Capture pointer events only for active tool placement and an unlocked anchor drag, so normal chart panning remains available.
- Hit-test anchors before drawing bodies, use a fixed screen-pixel radius, and make locked drawings selectable but never draggable. Draw each tool with a simple line style and selected anchor handles.
- Detach the primitive and remove component input handlers during chart teardown. React-managed listeners avoid a separate global listener registry.

## Risks / Trade-offs

- [A stored time falls outside loaded candle history] → Keep the anchor unchanged and omit its unprojectable visual until that time is available.
- [Pointer input starts chart panning while editing] → Intercept pointer events in capture phase only after an active tool or draggable anchor is identified.
- [A primitive is not refreshed after a viewport update] → Implement the primitive update hook and exercise pan, zoom, timeframe, and resize in browser tests.

## Migration Plan

No persisted drawing data exists. Add the model, geometry/history tests, primitive, and chart controls; verify the browser interaction; then archive the capability spec. Rollback removes the in-memory layer without a data migration.
