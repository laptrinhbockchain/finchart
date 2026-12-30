# Tasks

## 1. Separate market categories and Watchlists

- [x] 1.1 Replace the mixed category selector with source-only Category choices, persist the last valid source, and keep Binance Spot as fallback; verify source selection and restore behavior in Playwright.
- [x] 1.2 Rename user-created categories to Watchlists in management UI and add a collapsible right-side Watchlist panel that lists and opens saved instruments; verify create, select, hide/show, and reload behavior in Playwright.
- [x] 1.3 Reduce price-display selector sizing and cover the compact chart action layout at desktop and mobile widths in Playwright.

## 2. Integrate symbol search

- [x] 2.1 Replace the separate search field and native symbol select with an accessible searchable symbol picker that filters by symbol, venue, and market type; verify matches, empty results, and keyboard selection in Playwright.
- [x] 2.2 Include Watchlist instruments in the picker, deduplicate by MarketId, and add the Watchlist name only to Watchlist entries; verify source and Watchlist labels in Playwright.

## 3. Share and group drawing controls

- [x] 3.1 Move active drawing-tool selection to the workspace and render one toolbar grouped by Selection, Trendline, Shapes, Fibonacci, Position, and Measurements; verify each group activates tools on multiple charts.
- [x] 3.2 Keep undo chart-local and functional without a per-chart icon control.

## 4. Add per-chart fullscreen and verify integration

- [x] 4.1 Add a fullscreen control to each chart and exit with Escape; verify only the selected chart enters fullscreen and layout is restored afterward.
- [x] 4.2 Run the relevant unit tests, the full Playwright suite, TypeScript typecheck, and production build; verify each command succeeds.

## 5. Refine workspace control placement

- [x] 5.1 Move the shared drawing toolbar to a vertical rail on the left and render tools as accessible icons; verify grouping and activation across charts.
- [x] 5.2 Replace the Watchlist show/hide text with an accessible icon at the right edge; verify panel toggling at supported viewport sizes.
- [x] 5.3 Replace each indicator's Settings, Hide, and Remove button row with Settings and Remove icons inside that indicator's rendered pane; verify configuration and removal remain instance-specific.
- [x] 5.4 Update Playwright coverage for the left drawing rail, right Watchlist toggle, and in-pane indicator actions, then rerun relevant unit tests, full E2E, typecheck, and build.
- [x] 5.5 Replace the Watchlist toggle glyph with a clear side-panel icon that reflects the open/closed state; verify its accessible name and panel behavior.
- [x] 5.6 Move each indicator pane's Settings and Remove icons to its left side; verify no price labels or controls are obscured.
- [x] 5.7 Hide each chart's default TradingView attribution logo and show the required NOTICE text plus TradingView link as a compact footer attribution icon/link.
- [x] 5.8 Add E2E coverage for the updated icon positions and attribution, then rerun unit tests, typecheck, build, and full E2E.
- [x] 5.9 Remove the per-chart Undo icon and add focused-chart Ctrl+Z/Command+Z handling; verify undo remains chart-local and does not intercept typing in input controls.
- [x] 5.10 Replace per-indicator Settings and Remove icons with one shared workspace pair on the left tool rail; select the target by clicking its pane, keep actions dim and disabled until selection, and verify configuration and removal target only that instance.
- [x] 5.11 Remove named preset and manual Save controls, remove backup export while retaining import, and verify autosave restores workspace, drawings, indicators, and visible range after reload.
- [x] 5.12 Darken the Watchlists toggle background and remove backup import/export UI and implementation; verify its appearance and that Workspace management has no backup controls.
