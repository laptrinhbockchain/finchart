# Design

## Context

The workspace currently puts source, preset, backup and drawing-sharing controls beside chart selection. Each chart exposes indicator parameters and drawing controls inline. Existing presets store chart configuration and drawing references; they do not freeze drawings or the visible time range. The price series is currently candlestick-only.

The Binance cache and empty time-scale synchronization guard are already implemented in e199b43. Preserve both when changing chart lifecycle code.

## Goals / Non-Goals

**Goals**

- Allocate the available viewport to charts and make everyday actions easy to reach.
- Restore complete, independently saved layouts on explicit Save.
- Keep per-chart indicators and price displays independent while retaining shared-symbol time synchronization.

**Non-Goals**

- Browser fullscreen mode, new providers, new indicator formulas and new drawing types are outside this change.
- The workspace continues to use one shared instrument across charts.

## Decisions

### Workspace and management

Keep category, symbol and Add chart in the selection bar. Provide a separate management view reachable from application navigation for source selection, category editing, presets, backup and drawing sharing. Layout Save and selection belong in application navigation outside the selection bar. Preserve chart state when navigating. On narrow screens, allow controls to wrap or collapse while charts resize to the available viewport.

Use the selected category's ordered MarketIds for the symbol selector. With no category selected, use the selected source catalog. An empty selected category shows an empty state and a path to management. Display venue identity for ambiguous symbols.

### Chart controls

Each chart owns its Add Indicator popup, price display selector and indicator settings popup. Use the existing indicator definitions and defaults, validate inputs before applying, and recalculate only the edited instance. Reuse existing hide and remove actions. Use closing prices for Line and Area.

Use a compact vertical drawing toolbar with recognizable icons, tooltips and accessible names. Route its actions to the target chart and indicate the active tool. Preserve the existing drawing model, editing and sharing rules. Price-series changes must retain drawing projection and indicator rendering.

### Layout snapshots

Extend the versioned workspace configuration with per-chart price display and the synchronized absolute visible time range. Capture copies of the relevant shared or chart-local drawings with the named layout on Save. Restoring a layout must use its saved drawing state without overwriting other named layouts. Keep the latest session autosave separate from named snapshots.

Restore ranges after series data becomes available and map them to available history. Retain the empty time-scale guard and avoid synchronization feedback during restoration. Legacy presets default to Candlestick and the existing initial range. Extend validation and backup import/export to preserve new fields while accepting valid older records.

## Risks / Trade-offs

- Drawing references currently point to mutable market collections. Capture snapshot data rather than reusing references alone, and test isolation between layouts.
- The chart and indicator adapters currently assume a Candlestick series. Test price-coordinate projection, overlays and series disposal when switching types.
- Charts share absolute time ranges but may have different history coverage. Clamp to available candles and show the existing history limit.
- Browser storage may be unavailable or full. Surface save failures and keep the current workspace usable.

## Migration Plan

Read valid version 1 records with compatible defaults. Write the new version on explicit save and keep old backups importable. Verify both versions with fixtures before release. Rollback can retain old records; export a backup before using new-version layouts with an older application.
