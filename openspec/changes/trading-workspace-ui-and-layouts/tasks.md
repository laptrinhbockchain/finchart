# Tasks

## 1. Workspace navigation and sizing

- [ ] 1.1 Separate management from the chart selection bar; verify category, symbol and Add chart remain accessible and existing management actions work.
- [ ] 1.2 Resize charts to available viewport space; verify wide and narrow browser layouts and keyboard navigation.
- [ ] 1.3 Connect category selection to ordered MarketIds and current-source fallback; test empty categories and duplicate symbols across venues.

## 2. Chart controls

- [ ] 2.1 Add per-chart Candlestick, Line and Area selection; test price rendering, time synchronization, drawings and indicator overlays after switching.
- [ ] 2.2 Replace inline indicator addition with a per-chart popup; test adding different indicators to different charts.
- [ ] 2.3 Move indicator parameter and color editing into a settings popup; test validation, recalculation, visibility and removal.
- [ ] 2.4 Provide icon drawing tools with tooltips and accessible names; test placement, editing, undo and shared versus local drawings.

## 3. Named layouts and compatibility

- [ ] 3.1 Extend the versioned configuration to capture chart types, synchronized time range and drawing snapshots; test serialization and validation.
- [ ] 3.2 Add explicit Save and open behavior for named layouts; test two independent snapshots and ensure unsaved edits never overwrite them.
- [ ] 3.3 Restore ranges after data loads and guard empty series; test switching sources, layouts and timeframes without chart errors.
- [ ] 3.4 Support valid older presets and backups with defaults; test import, export, reload and autosave without modifying named snapshots.

## 4. Integrated verification

- [ ] 4.1 Update user documentation and acceptance evidence for the delivered controls and layout workflow.
- [ ] 4.2 Run unit tests, type checks, build and browser tests; verify Binance cache and source switching remain functional.
- [ ] 4.3 Record live provider access results separately from fixture tests and report blocked checks.
