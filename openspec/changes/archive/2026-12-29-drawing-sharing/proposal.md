# Proposal

## Why

Drawings currently live only inside the chart that created them, which prevents users from comparing the same market across timeframes. The chart workspace needs shared drawings by default while preserving a safe, isolated mode for chart-specific annotations.

## What Changes

- Share drawings across charts for the same venue, market type, and symbol by default.
- Add a workspace toggle to select shared or chart-local drawings while preserving both collections.
- Keep drawings isolated between venues even when their displayed pair names match.
- Route edits, deletes, and undo to the visible collection and refresh affected charts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chart-drawings`: define shared-by-market and isolated chart-local drawing behavior.

## Impact

Affected areas are the React chart workspace, drawing state management, drawing unit tests, browser tests, and the existing chart-drawings specification. No provider API or persistent storage is added.
