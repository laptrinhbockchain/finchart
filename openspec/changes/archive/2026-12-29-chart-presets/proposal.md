# Proposal

## Why

Users need to save several chart setups and return to each one without changing a named preset during ordinary analysis. The workspace also needs a separate latest-session record so a reload restores current work.

## What Changes

- Save, open, rename, duplicate, delete, and explicitly overwrite named chart presets.
- Persist chart layout, MarketId, timeframes, indicators, drawing collection references, and sharing state in a versioned format.
- Autosave and restore the latest workspace session separately from named presets.
- Extend the existing Dexie database to store presets, the latest session, and drawing collections while keeping library instances and credentials out of records.

## Capabilities

### New Capabilities

- `chart-presets`: manage versioned named presets and the independently autosaved workspace session.

### Modified Capabilities

None.

## Impact

Affected areas are the workspace state model, chart indicator ownership, drawing storage, preset UI, Dexie schema and migrations, browser/unit tests, and storage documentation. No market provider API changes are required.
