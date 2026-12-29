# Tasks

## 1. Reproducible workflow and smoke coverage

- [x] 1.1 Add the root verify command and fresh setup instructions including separate frontend/API terminals; verify the documented commands and npm install under Node 24
- [x] 1.2 Add browser smoke checks for keyboard focus, narrow layout, invalid backup errors, chart cleanup, and fixture startup; verify the configured Playwright suite

## 2. Acceptance and release evidence

- [x] 2.1 Map SYNC, DATA, API, IND, DRAW, and STORE acceptance IDs to test evidence or a specific blocked check in docs/07-testing.md
- [x] 2.2 Record environment, fixture performance, live provider status, bundle size warning, secret/artifact scan, and unresolved limits; verify evidence against command output

## 3. Integration verification

- [x] 3.1 Run npm ci, npm run verify, configured live Spot smoke, and strict OpenSpec validation; resolve scoped failures and mark unavailable credentialed checks blocked
