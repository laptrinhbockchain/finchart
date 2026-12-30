# Design

## Context

The web workspace currently renders one category select containing source categories and user-created categories, a separate symbol select, and a separate search input. User categories are managed from the Management dialog. Each `ChartPanel` owns its drawing-tool state and renders a full vertical toolbar. The existing drawing model, storage records, chart synchronization, and provider selection do not need to change for UP01.

## Goals / Non-Goals

**Goals:**
- Make source selection and user Watchlists distinct workspace controls.
- Keep symbol lookup, Watchlist membership, and chart actions compact and reachable.
- Share only drawing-tool selection; preserve chart-local undo history and existing shared/local drawing collections.
- Use browser fullscreen behavior so Escape exits naturally.

**Non-Goals:**
- Change provider APIs, market data, drawing geometry, or stored category schemas.
- Add new drawing types or change which chart owns a drawing after placement.
- Add mobile-specific navigation beyond responsive placement and controls.

## Decisions

1. **Keep the source Category selector separate from Watchlists.** The compact Category control selects Binance Spot, OKX Spot, Bybit Spot, SSI equities, or sample data. User-created groups keep their stored IDs and membership data but are labeled Watchlists in the UI. The last valid source category remains persisted; Binance Spot is the fallback. The active Watchlist ID is stored separately so changing the source does not erase the selected list.

2. **Use a collapsible right sidebar for Watchlists.** The sidebar shows saved Watchlists and the selected list's ordered symbols. Selecting a member opens that MarketId; hiding the sidebar preserves its selected Watchlist. Existing CRUD and catalog-search operations remain in Management, with their visible terminology changed to Watchlist.

3. **Put search inside a symbol-picker popover.** Replace the separate search field plus native select with a button that opens a small searchable list. Filter by symbol, venue, and market type. Include source symbols without a category suffix and saved Watchlist members with the selected Watchlist name; de-duplicate by MarketId. Keep the empty-match state within the popover.

4. **Render one vertical drawing palette and share its active tool.** Move active drawing-tool selection to the workspace and pass it to each chart. Render one grouped icon toolbar as a vertical rail on the left side of the chart workspace, with Selection, Trendline, Shapes, Fibonacci, Position, and Measurements groups. Each chart keeps its existing pointer handlers, drawing collection, and undo history; choosing a tool makes it available on every chart.

5. **Use native fullscreen per chart.** Put a fullscreen button on each chart panel and request fullscreen on that panel. The browser handles Escape and fullscreen exit; listen for `fullscreenchange` only to keep the control label and icon in sync. Keep the existing remove-chart and responsive behavior.

6. **Keep visual changes local to the requested controls.** Reduce the price-display selector font and padding. Keep drawing undo available through Ctrl+Z or Command+Z on the focused chart without a per-chart Undo icon. No global typography change is needed.
7. **Keep workspace toggles and indicator actions compact.** Replace the Watchlist show/hide text with a recognizable side-panel icon at the right edge. Remove the per-indicator Settings, Hide, and Remove text row; show one shared Settings and Remove icon pair for the workspace on the left tool rail. Clicking an indicator pane selects that instance; the shared actions are dim and disabled until an indicator is selected, then target only the selected instance across all charts.
8. **Keep Lightweight Charts attribution while reducing chart clutter.** Disable the default attribution logo inside each chart and place a small accessible icon link in the workspace footer. Keep the attribution notice text from the library's NOTICE file and the TradingView destination available in the footer.
9. **Use the latest session as the only workspace save target.** Remove named preset controls, the manual Save button, and backup import/export controls; the existing debounced IndexedDB session save restores workspace state after reload.

## Risks / Trade-offs

- [A Watchlist and source can both contain the same MarketId] → De-duplicate picker options by MarketId and use a Watchlist suffix only for the saved-list entry.
- [A shared active drawing tool can surprise users when switching charts] → Keep the toolbar visible as a single workspace control, mark its active tool, and preserve Escape cancellation and chart-local undo.
- [Fullscreen can be unavailable in restricted browser contexts] → Keep the control disabled when the Fullscreen API is unavailable and verify standard browser Escape behavior in Playwright.
- [Changing visible terminology can invalidate existing UI selectors] → Preserve repository IDs and data, and update browser tests to use user-facing Watchlist terminology.
- [Indicator actions can target the wrong instance] → Keep one shared pair for the workspace and activate it only after the user selects an indicator pane.
- [Hiding the chart logo can remove required attribution] → Keep the NOTICE text and TradingView link in the workspace footer whenever the chart logo is disabled.

## Migration Plan

No storage migration is needed. Existing saved categories remain valid Watchlists. On load, restore the last source category and Watchlist selection when they still exist; otherwise use Binance Spot and the first available Watchlist. Rollback consists of reverting the UI code; persisted category data remains compatible.
