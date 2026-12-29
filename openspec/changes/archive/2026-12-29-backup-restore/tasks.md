# Tasks

## 1. Backup contract and service

- [x] 1.1 Define and validate the versioned allowlisted backup envelope; verify valid, corrupt, and unsupported-version unit cases
- [x] 1.2 Implement export plus atomic merge and replace imports with documented ID collision behavior; verify round-trip and rollback tests

## 2. User workflow

- [x] 2.1 Add backup export, file preview, explicit import mode, apply, and cancel UI; verify browser flow and cancel leaves storage unchanged
- [x] 2.2 Document backup contents, exclusions, and merge/replace behavior; verify docs match the implementation

## 3. Integration verification

- [x] 3.1 Run npm test, npm run typecheck, npm run build, configured browser tests, and strict OpenSpec validation; resolve scoped failures
