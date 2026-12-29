# Proposal

## Why

The chart workspace has no way to record or edit price and time annotations. A small, stable drawing model and interaction layer is needed before FinChart can add geometric tools and sharing safely.

## What Changes

- Add serializable time/price anchored trend lines, horizontal lines, vertical lines, and rays.
- Support placement, selection, anchor dragging, color changes, locking, visibility, deletion, and undo.
- Render drawings in chart coordinates so zooming, panning, resizing, and timeframe changes preserve their stored anchors.
- Clean up drawing primitives and input listeners with the chart lifecycle.

## Capabilities

### New Capabilities
- `chart-drawings`: Core drawing model, rendering, interaction, and editing behavior.

### Modified Capabilities

## Impact

- Affects `apps/web` chart primitives, chart controls, and drawing geometry/history tests.
- Adds no runtime dependency, market API, or persisted storage format.
