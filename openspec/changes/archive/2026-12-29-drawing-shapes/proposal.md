# Proposal

## Why

The drawing core supports only lines, so users cannot mark common chart areas, multi-point paths, directional moves, or text notes. This change adds those annotations while keeping every anchor attached to market time and price.

## What Changes

- Add parallel channels, rectangles, ellipses, polylines, arrows, and text to the chart drawing toolbox.
- Define creation gestures and anchor geometry for each tool, including Enter to finish polylines and Escape to cancel incomplete drawings.
- Reuse drawing selection, editing, visibility, lock, delete, undo, and chart primitive lifecycle behavior.
- Keep parallel channel edges parallel when any of its anchors are edited, and validate degenerate shapes before adding them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chart-drawings`: extend the supported drawing types with geometric shapes, multi-point polylines, directional arrows, and text annotations.

## Impact

- Extends `apps/web/src/charts/drawingModel.ts`, `drawingGeometry.ts`, `drawingPrimitive.ts`, and `ChartPanel.tsx`.
- Adds focused unit and Playwright coverage for geometry, completion/cancellation, editing, and timeframe stability.
- No new dependency, API endpoint, or persisted storage format is introduced.
