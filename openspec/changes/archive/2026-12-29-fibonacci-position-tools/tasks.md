# Tasks

## 1. Financial drawing calculations

- [x] 1.1 Add Fibonacci level, position risk/reward, and price/time measurement helpers; add unit tests for known values, reversed anchors, and finite-result handling.
- [x] 1.2 Extend drawing model validation for level lists, position ordering, and zero-risk cases; add unit tests for invalid parameters and drawing-history edits.

## 2. Rendering and chart controls

- [x] 2.1 Render Fibonacci levels, position regions, and measurement labels through the drawing primitive; verify expected prices and units in browser tests.
- [x] 2.2 Add tool placement and editable level controls while reusing shared anchor editing, lock, hide, delete, and undo; verify browser creation, edits, and timeframe stability.
- [x] 2.3 Document formulas, defaults, and displayed units in `docs/05-charts.md`; verify each documented formula against unit tests.

## 3. Integration verification

- [x] 3.1 Run unit tests, browser tests, typecheck, build, and strict OpenSpec validation; verify existing drawing and chart workflows still pass.

## Workflow follow-up

- Archive the completed change and verify the synced `chart-drawings` spec.
- Review and commit only fibonacci-position-tools code, docs, and OpenSpec artifacts as Codex with `feat: fibonacci-position-tools`; do not push.
