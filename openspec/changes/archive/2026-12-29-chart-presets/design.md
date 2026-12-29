# Design

## Context

The workspace currently keeps chart slots and indicators in React state, while drawings are held in an in-memory `DrawingWorkspace`. Dexie v1 stores category records. See proposal.md and the chart-presets delta for product behavior.

## Goals / Non-Goals

**Goals:** Persist validated workspace snapshots, named presets, and drawing collections; migrate existing category storage; restore sessions before autosave begins.

**Non-Goals:** Persist chart-library objects, candles, credentials, or provider responses. Backup file import/export is guide 15.

## Decisions

- Upgrade Dexie to version 2 with separate `categories`, `presets`, `workspace`, and `drawings` stores. Keep records versioned and validate snapshots at repository boundaries.
- Store one current session record under a stable key. Debounce workspace changes and gate writes until initial restoration finishes.
- Move indicator values into chart slots so snapshots capture them; leave indicator UI availability local to the chart component.
- Store drawing collections independently under stable market/scope/chart keys. Presets reference their collection identifiers; deleting a preset never deletes drawings.
- Opening a valid snapshot updates workspace state and resolves its MarketId through the currently available provider catalog, causing current market data to load.
- Use explicit UI actions for overwrite and deletion, with confirmation before destructive writes.

## Risks / Trade-offs

- [Legacy malformed or future records] → Validate before applying and retain the current workspace on failure.
- [Autosave races with startup] → Do not enable session writes until the initial read and restore have completed.
- [Drawing records can outlive presets] → Keep them independent; orphan cleanup is out of scope.

## Migration Plan

Dexie schema version 2 adds stores and leaves existing category rows intact. A database created at v1 upgrades through Dexie's normal IndexedDB migration. No rollback migration is needed; the prior app can ignore the added stores.
