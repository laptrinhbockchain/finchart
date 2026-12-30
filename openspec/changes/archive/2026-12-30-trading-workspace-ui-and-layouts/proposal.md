# Proposal

## Why

The chart workspace exposes management controls alongside everyday chart controls, making the chart area hard to use. The user wants a TradingView-inspired workspace with compact navigation, per-chart controls and explicitly saved, complete layouts.

## What Changes

- Keep category, symbol and Add chart in the main chart selection bar. Move source, category management, presets, backup and drawing-sharing controls to a separate management view.
- Use the selected source's catalog when no category is selected. Preserve venue identity for category members.
- Make the workspace use the available screen area. Provide per-chart indicator selection and settings popups, price display selection, and icon-based drawing tools.
- Support Candlestick, Line and Area independently per chart. Save named layouts explicitly, including chart settings, drawings and the visible time range.
- Keep the latest session autosave separate from named layouts. Preserve existing presets and backups through compatible loading.
- Treat the Binance blank-chart guard and browser candle cache as completed baseline work from commit e199b43.

## Capabilities

### New Capabilities
- `workspace-interface`: Compact workspace navigation, management view and responsive chart area.

### Modified Capabilities
- `multi-timeframe-charts`: Add independent price display types while preserving time synchronization.
- `chart-indicators`: Add per-chart selection and parameter editing popups.
- `chart-drawings`: Expose drawing tools through accessible icons.
- `chart-presets`: Save and restore complete named layout snapshots on explicit Save.
- `instrument-categories`: Select category and symbol from the compact workspace with a current-source fallback.

## Impact

React workspace and chart controls, chart series rendering and drawing integration, IndexedDB configuration and backup compatibility, and browser acceptance tests. No new market provider is required. Implementation remains pending review.
