# Proposal

## Why

Users need to organize instruments into ordered groups and return to them without losing membership when they switch markets. The workspace currently has a provider instrument selector but no saved local organization.

## What Changes

- Add persisted categories with create, rename, delete, and reorder operations.
- Add, remove, and reorder venue-specific instruments independently within each category; allow membership in multiple categories.
- Search the currently loaded provider catalog and open a selected category instrument in the chart workspace.
- Add the first versioned Dexie IndexedDB repository for local UI records.

## Capabilities

### New Capabilities

- `instrument-categories`: manage ordered categories and their ordered MarketId memberships.

### Modified Capabilities

None.

## Impact

Affected areas are the web workspace, local IndexedDB storage, category tests, and the chart and storage documentation. The change adds Dexie as a web dependency and does not add provider APIs.
