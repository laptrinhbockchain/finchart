# Tasks

## 1. Drawing model and geometry

- [x] 1.1 Add serializable drawing models and validation for the four line tools; verify anchor-count and finite-coordinate tests.
- [x] 1.2 Add pure projection, line/ray hit-testing, and immutable undo operations; verify geometry, lock behavior, and undo tests.

## 2. Chart rendering and interactions

- [x] 2.1 Add a chart series primitive that projects drawing anchors through the live chart scales and detaches on unmount; verify primitive rendering and lifecycle in browser tests.
- [x] 2.2 Add tool placement/cancel, selection, anchor dragging, color, lock, hide, delete, and undo controls; verify browser placement/editing and that panning remains available outside active edits.
- [x] 2.3 Document the implemented core tools and their in-memory scope in `docs/05-charts.md`; verify the description matches the UI and drawing model.

## 3. Integration verification

- [x] 3.1 Run `npm test`, `npm run typecheck`, `npm run build`, and relevant browser tests; verify existing chart interactions still pass.

## Workflow follow-up

- Archive the completed change and verify the synced chart-drawings spec.
- Commit only drawing-core code, docs, and OpenSpec artifacts as Codex with `feat: drawing-core`; do not push.
