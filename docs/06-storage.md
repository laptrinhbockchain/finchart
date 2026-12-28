# Storage and configurations

## Categories

Each category has an ID, a name, and an ordered list of MarketId values. An instrument can belong to multiple categories. Support creating, renaming, deleting, adding, removing, and reordering instruments.

## Chart configurations

Each configuration has an ID, name, data version, and update time. It contains the layout of one to four charts, instrument, per-chart timeframes, indicators and parameters, drawing synchronization state, and drawing references.

Allow saving as a new configuration, reopening, renaming, duplicating, deleting, and overwriting with confirmation. Autosave the latest session separately from named configurations. Opening a saved configuration restores its settings and reloads market data.

## Browser storage

Use IndexedDB through Dexie as the proposed store. Separate category, workspace, chart preset, and drawing tables. Version the schema and provide migrations when it changes. Export and import JSON backups after schema validation.

Keep API credentials in the local Node.js service. Exclude credentials from backups. Store price data only as permitted by the source.
