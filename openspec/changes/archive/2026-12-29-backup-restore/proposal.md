# Proposal

## Why

FinChart settings currently live only in browser storage, so users cannot move or restore their categories, chart presets, current session, and drawings. A validated portable backup provides recovery while keeping credentials and provider data out of the file.

## What Changes

- Export a versioned JSON envelope containing categories, named presets, the latest session, and drawing collections.
- Preview validated backup contents and explicitly choose merge or replace before import.
- Apply imports atomically; define same-ID merge behavior and reject unsupported or corrupt files without changing current data.

## Capabilities

### New Capabilities
- `local-backups`: export, preview, validate, and import portable local settings backups.

### Modified Capabilities
None.

## Impact

Affected areas are the local Dexie repositories, storage UI, backup validation and transaction tests, browser tests, and storage documentation. No provider APIs or credential storage changes are required.
