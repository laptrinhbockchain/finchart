# Tasks

## 1. Local category storage

- [x] 1.1 Add Dexie and the version 1 category database/repository; verify CRUD, ordering, duplicate membership, MarketId identity, and multiple-category membership with unit tests.
- [x] 1.2 Document the category record and versioned IndexedDB boundary; verify the documentation matches the repository schema.

## 2. Category workspace UI

- [x] 2.1 Add category create, rename, delete, and reorder controls with empty and storage-error states; verify the corresponding browser interactions.
- [x] 2.2 Add catalog search, category membership add/remove/reorder, and instrument opening; verify venue identity and independent memberships in browser tests.
- [x] 2.3 Verify categories and ordering survive page reload, then run root tests, typecheck, and build.

## 3. Integration verification

- [x] 3.1 Run the full configured browser suite and strict OpenSpec validation; verify all applicable checks pass.
