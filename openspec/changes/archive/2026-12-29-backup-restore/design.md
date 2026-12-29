# Design

## Context

Dexie v2 stores categories, presets, the latest workspace session, and drawing collections separately. Preset and workspace configuration validation already exists; drawing validation is available in the drawing model.

## Goals / Non-Goals

**Goals:** Define a portable allowlisted envelope, validate the complete input before writes, and apply merge or replace within one Dexie transaction.

**Non-Goals:** Export market history, caches, browser state, or provider credentials. Supporting unknown backup schema versions is not required.

## Decisions

- Use a JSON envelope with a fixed format identifier, schema version 1, export timestamp, and four explicit data sections. The exporter builds only those sections from local tables.
- Reuse workspace and drawing validators and validate category identities, names, positions, and memberships before starting a transaction.
- Merge uses Dexie `put` semantics: matching record IDs are replaced. The latest session is replaced only when the backup includes one. Replace clears all four stores and writes the backup sections in one transaction.
- Stage the chosen file in the UI, show record counts, then apply the selected mode only after the user clicks Import. Cancel discards staged data.
- Unsupported versions and malformed records fail before any transaction, so existing data remains unchanged.

## Risks / Trade-offs

- [Future envelope changes] → Reject unknown versions with a clear error; add an explicit migration when a later schema is supported.
- [Merged records can replace same-ID user records] → Show merge semantics in the UI and documentation before import.
- [Large backup transaction] → Export only settings and drawings, not market history; IndexedDB transaction failure rolls back the operation.
