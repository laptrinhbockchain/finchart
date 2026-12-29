# Design

## Context

See proposal.md for motivation. The workspace loads a venue-specific market catalog and currently has no browser storage layer.

## Goals / Non-Goals

**Goals:**
- Add a small, versioned browser repository for category records.
- Keep category membership separate from provider instrument records.
- Allow existing workspace selection to open a saved MarketId without changing other memberships.

**Non-Goals:**
- Add named chart presets, session autosave, drawing persistence, or backup import/export; those are later changes.
- Store market data, provider credentials, or browser profile information.

## Decisions

- Use Dexie over raw IndexedDB for transaction and table management. Start the database at version 1 with only the categories table; later changes can add tables and migrations to the same database.
- Store each category as an ID, name, category position, ordered MarketId array, and update timestamp. Membership is nested in the category record so adding the same MarketId to two records is independent.
- Compare memberships with the domain `marketKey` helper, which includes venue, market type, and native symbol. Do not use display names as identity.
- Search the currently loaded provider catalog rather than adding a second catalog API. Opening an item requests its venue catalog when necessary, then selects the matching MarketId.
- Keep repository operations explicit and small: list/create/rename/delete/reorder categories and add/remove/reorder membership.

## Risks / Trade-offs

- [IndexedDB can be unavailable or blocked] → Surface storage failures in the category UI and leave existing data untouched.
- [The selected venue's catalog may not contain an older saved MarketId] → Keep the membership and show it as unavailable until its venue catalog can be loaded.

## Migration Plan

Version 1 creates the category table when the database is first opened. There are no earlier FinChart database records to migrate.
