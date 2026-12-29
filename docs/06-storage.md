# Storage and configurations

## Categories

Each category has an ID, a name, a category position, an update time, and an ordered list of MarketId values. Instrument identity is the venue, market type, and native symbol, not its display name. An instrument can belong to multiple categories; changing or deleting one membership does not affect other categories. Support creating, renaming, deleting, and reordering categories and adding, removing, and reordering instruments. Dexie IndexedDB schema version 2 preserves category records and adds preset, latest workspace session, and drawing collection tables. After reload, select the first category in the saved category order.

## Chart configurations

Each configuration has an ID, name, schema version, and update time. It contains the layout of one to four charts, instrument, per-chart timeframes, indicators and parameters, drawing synchronization state, and drawing references. The latest session is stored separately. Drawing collections use stable market and scope keys and are independent from preset deletion.

Allow saving as a new configuration, reopening, renaming, duplicating, deleting, and overwriting with confirmation. Autosave the latest session separately from named configurations. Opening a saved configuration restores its settings and reloads market data.

## Browser storage

Use IndexedDB through Dexie as the proposed store. Separate category, workspace, chart preset, and drawing tables. Version the schema and provide migrations when it changes. Export and import JSON backups after schema validation.

Keep API credentials in the local Node.js service. Exclude credentials from backups. Store price data only as permitted by the source.
