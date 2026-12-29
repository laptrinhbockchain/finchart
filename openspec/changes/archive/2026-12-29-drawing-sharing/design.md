# Design

## Context

See proposal.md for motivation. ChartPanel currently owns a DrawingHistory instance, so drawings cannot reach sibling charts. Market identity is represented by venue, market type, and symbol.

## Goals / Non-Goals

**Goals:**
- Keep shared and chart-local drawing histories independent for each MarketId.
- Notify only charts that currently display the changed collection.
- Preserve chart-local drawings when a chart switches market and returns later.

**Non-Goals:**
- Persist drawings across reloads or add named chart configurations.
- Share drawings between different venues or market types.

## Decisions

- Add a workspace-scoped drawing manager that owns separate shared histories keyed by MarketId and local histories keyed by MarketId plus stable chart ID. The manager selects an active history from a per-market sharing setting that defaults to enabled.
- Keep the toggle at workspace level because all four charts show one selected market. A transition changes only which existing history a chart reads; it never copies or clears data.
- Use DrawingHistory for each collection so create, edit, delete, and undo retain the existing behavior. Subscribers are notified for the active shared history across the matching market, or only for the affected chart in local mode.
- Use the complete venue, market type, and symbol identity rather than display names, which can match across providers.

## Risks / Trade-offs

- [In-memory collections disappear on reload] → Persistence is explicitly out of scope; keep this manager scoped to the current workspace session.
- [Undo is collection-scoped] → An undo action affects the active shared history for all charts or the active local history for one chart, matching the visible mode.

## Migration Plan

No data migration is required. The workspace initializes sharing as enabled and retains independent in-memory histories while the workspace is mounted.
