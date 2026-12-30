# Storage and configurations

## Categories

Each category has an ID, a name, a category position, an update time, and an ordered list of MarketId values. Instrument identity is the venue, market type, and native symbol, not its display name. An instrument can belong to multiple categories; changing or deleting one membership does not affect other categories. Support creating, renaming, deleting, and reordering categories and adding, removing, and reordering instruments. Dexie IndexedDB schema version 2 preserves category records and adds preset, latest workspace session, and drawing collection tables. After reload, select the first category in the saved category order.

## Chart configurations

The latest workspace session contains the layout of one to four charts, instrument, per-chart timeframes, indicators and parameters, drawing synchronization state, and drawing references. Version 2 sessions also capture price displays, the visible time range and drawing snapshots. Version 1 sessions remain readable with default displays and range. The app automatically saves this session locally and restores it after reload. Drawing collections use stable market and scope keys.

The workspace has no named configuration or manual Save flow. Changes update the latest session automatically.

## Browser storage

Use IndexedDB through Dexie as the proposed store. Separate category, workspace, legacy chart preset, and drawing tables. Version the schema and provide migrations when it changes. Workspace state stays in local browser storage; the UI does not offer backup import or export.

Keep API credentials in the local Node.js service. Store price data only as permitted by the source.

## Binance candle cache

The separate `finchart-binance-candles` IndexedDB database stores closed Binance candles by market and timeframe. The workspace displays cached candles while refreshing from the last closed candle. Cache failures fall back to network requests. The cache is separate from workspace session storage and is removed when browser site data is cleared.

See the [workspace and layout guide](12-workspace-ui-and-layout-plan.md) for the automatic session restore workflow.
