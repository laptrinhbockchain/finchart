# Tasks

## 1. Shape models and geometry

- [x] 1.1 Extend drawing types, anchor validation, text content, and channel anchor edits; add unit tests for valid/degenerate shapes and channel offset preservation.
- [x] 1.2 Add rectangle, ellipse, arrow, polyline, text, and channel geometry plus hit-testing; add unit tests for boundaries, handles, and projected shapes.

## 2. Primitive rendering and interactions

- [x] 2.1 Render all six tools in the drawing primitive and verify their visible geometry with browser tests.
- [x] 2.2 Add channel, shape, text, and variable-length polyline placement/edit controls, including Enter/Escape; verify representative creation, editing, cancellation, and timeframe stability in browser tests.
- [x] 2.3 Document the new shape tools and their interaction gestures in `docs/05-charts.md`; verify the text matches the delivered controls.

## 3. Integration verification

- [x] 3.1 Run unit tests, browser tests, typecheck, build, and strict OpenSpec validation; verify existing chart and drawing-core interactions still pass.

## Workflow follow-up

- Archive the completed change and verify the synced `chart-drawings` spec.
- Review and commit only drawing-shapes code, docs, and OpenSpec artifacts as Codex with `feat: drawing-shapes`; do not push.
