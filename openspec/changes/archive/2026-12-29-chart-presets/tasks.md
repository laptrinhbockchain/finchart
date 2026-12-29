# Tasks

## 1. Versioned persistence

- [x] 1.1 Upgrade the Dexie schema with preset, session, and drawing stores while retaining categories; verify repository migration tests preserve existing categories
- [x] 1.2 Implement validated versioned preset and latest-session repository operations; verify CRUD, duplicate, overwrite, and invalid-record unit tests
- [x] 1.3 Persist drawing collections by stable market and scope keys and restore histories; verify collection round-trip and isolation tests

## 2. Workspace integration

- [x] 2.1 Move indicator configuration into chart workspace state and verify chart indicator tests and typecheck
- [x] 2.2 Restore and debounce autosave of the latest session, including instrument and drawing state; verify reload and validation tests
- [x] 2.3 Add the named preset manager with explicit overwrite/delete confirmation; verify preset UI browser flows
- [x] 2.4 Update storage documentation to describe the v2 records and verify documented storage behavior matches implementation

## 3. Integration verification

- [x] 3.1 Run npm test, npm run typecheck, npm run build, configured browser tests, and strict OpenSpec validation; resolve scoped failures
