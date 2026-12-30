# Proposal

## Why

UP01 review found that the workspace mixes built-in market categories with user-saved lists, spreads symbol search across controls, and repeats drawing controls in every chart. A compact workspace with clear Watchlists, grouped shared drawing tools, and per-chart fullscreen will make common chart actions easier to find while preserving existing market and drawing behavior.

## What Changes

- Distinguish built-in market Category choices from user-created Watchlists.
- Show a collapsible Watchlist sidebar on the right and make saved symbols searchable within the symbol picker.
- Show a custom Watchlist name beside its saved symbols while omitting that suffix for built-in market symbols.
- Reduce the chart price-display control size and provide drawing Undo through a keyboard shortcut without a per-chart Undo icon.
- Add a per-chart fullscreen control that exits with Escape.
- Replace repeated per-chart drawing toolbars with one shared, grouped drawing toolbar for all charts.
- Use a compact side-panel icon for Watchlists, provide one shared indicator action pair on the left tool rail for the selected indicator, and move Lightweight Charts attribution to a compact footer link.
- Remove named preset controls and manual Save controls; automatically persist and restore the latest workspace session.
- Remove backup import and export controls; rely on the latest locally saved workspace session.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workspace-interface`: distinguish market Category selection from Watchlists, add a collapsible right-side Watchlist panel, compact controls, and per-chart fullscreen.
- `instrument-categories`: present user-created categories as Watchlists and integrate symbol search and category labels into the symbol picker.
- `chart-drawings`: provide one shared grouped drawing toolbar and keyboard-based drawing Undo.
- `local-backups`: retire backup import/export from the application.

## Impact

- Affects the React workspace, chart panels, category management UI, drawing toolbar, and web styles.
- Updates Playwright coverage for workspace navigation, symbol selection, fullscreen, drawing tools, and automatic session restore.
- No API, storage schema, dependency, or provider behavior changes are expected; existing saved category records remain compatible.
