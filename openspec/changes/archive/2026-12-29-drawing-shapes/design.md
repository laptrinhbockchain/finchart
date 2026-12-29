# Design

## Context

`drawingModel.ts` currently stores one flat drawing shape with a fixed anchor count, `drawingGeometry.ts` hit-tests lines and rays, and one series primitive renders those tools. `ChartPanel` owns placement and edit gestures. The existing serializable time/price anchors and per-chart undo history remain the source of truth.

## Goals / Non-Goals

**Goals:**
- Add six geometric and annotation tools without changing the chart provider or storage layers.
- Keep shape geometry deterministic as anchors are edited and views change.
- Preserve the current chart-level selection, lock, visibility, delete, and undo behavior.

**Non-Goals:**
- Persist or share drawings across charts; those are handled by later guides.
- Add rich text formatting, freehand input, or arbitrary polygon fill.

## Decisions

- Extend the current drawing type union and retain market time/price anchors. Rectangles, ellipses, and arrows use two anchors; channels use three; text uses one plus a text value; polylines use a variable list with at least two distinct points. This avoids introducing a separate state framework while keeping each drawing serializable.
- A channel stores baseline start/end and the second edge's start. Its offset vector is the third anchor minus the first. The second edge ends at baseline end plus that offset. When the first baseline anchor moves, move the width anchor by the same delta; moving the width anchor changes the offset. This keeps both edges parallel after anchor edits. An anchor on the baseline is rejected as zero width.
- A polyline remains pending until Enter. Each click adds a point; Enter adds it only with at least two distinct finite points; Escape clears all pending points. Fixed-anchor tools keep their current click-count flow. The text tool creates a one-anchor annotation with editable plain text in the drawing row.
- Rendering and hit-testing share pure screen-space geometry helpers. The primitive projects each stored anchor through the chart scales, then draws rectangles, ellipses, segments, arrowheads, channel edges, and readable fixed-size text. Hit-testing checks handles first, then each visible shape's boundary or text bounds.
- Reject degenerate two-anchor shapes and channels in model validation before history records them. Unit tests cover validation, projection-independent geometry, parallel constraints, and hit precedence; browser tests cover representative creation, editing, and cancellation flows.

## Risks / Trade-offs

- [Variable-length polylines need explicit completion] → Enter commits only valid point lists, and Escape resets both points and tool state.
- [Channel anchors can be edited in ways that affect width] → Moving the first baseline anchor translates its paired width anchor; moving the width anchor intentionally changes width.
- [Text width estimates vary by font] → Use the same fixed font for rendering and hit bounds and keep text unformatted in this change.

## Migration Plan

No persisted drawings exist yet, so no data migration is needed. Extend the in-memory model, renderers, controls, and tests; on rollback, revert this change while retaining the drawing-core implementation.
