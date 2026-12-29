# Tasks

## 1. Indicator adapter and calculations

- [x] 1.1 Pin compatible indicator runtime dependencies and implement an adapter for the allowlisted calculations; verify dependency installation and focused fixed-reference calculation tests.
- [x] 1.2 Add deterministic tests for three-period SMA warm-up and values, supported kinds and parameter defaults, missing candles, and open-candle update plus closed-candle append within the documented tolerance.

## 2. Chart-local controls and lifecycle

- [x] 2.1 Add chart-local add, edit, color, show/hide, and remove controls for all seven initial indicators; verify settings isolation between two charts in browser tests.
- [x] 2.2 Connect indicator output to candle/timeframe updates and clean renderer series, panes, and subscriptions on hide, remove, and unmount; verify no stale output remains in lifecycle tests.
- [x] 2.3 Add browser coverage for two differently configured charts and verify both calculations, an edit, visibility toggling, and removal in the running UI.

## 3. Integration verification

- [x] 3.1 Run relevant unit and browser tests, `npm run typecheck`, and `npm run build`; verify all pass and inspect the final diff for scope and dependency license notes.

## Workflow follow-up

- Archive the completed change and verify the new main spec after syncing.
- Commit only indicator feature code and its OpenSpec artifacts with author Codex using `feat: indicator-integration`; do not push.
