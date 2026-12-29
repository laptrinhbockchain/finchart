# Tasks

## 1. SSI equity API and qualification gate

- [x] 1.1 Add SSI provider configuration and credential-safe qualification status; verify missing or incomplete configuration blocks all live requests and `.env.example` contains placeholders only.
- [x] 1.2 Implement SSI board discovery and paginated daily OHLC normalization; verify fixtures cover HOSE, HNX, UPCoM, pagination, errors, timezone, and volume units.
- [x] 1.3 Add process-local incremental daily history reuse; verify opening with stale data requests only missing dates and reopening with current data makes no provider request.

## 2. Equity timeframes and workspace

- [x] 2.1 Serve 1D, 3D, 1W, and 1M from actual daily sessions with Asia/Ho_Chi_Minh boundaries; verify DATA-03 and aggregation fixture cases.
- [x] 2.2 Enforce a single verified price adjustment convention and expose verification-required status; verify DATA-05 fixtures reject unknown or mixed conventions.
- [x] 2.3 Add Vietnam equity source selection, venue and ticker selection, equity timeframe controls, no-stream behavior, and visible update/error state; verify component and browser checks.

## 3. Integration verification

- [x] 3.1 Verify API-05 and actionable credential errors without secret leakage using deterministic API tests.
- [x] 3.2 Run npm test, npm run typecheck, npm run build, relevant browser checks, and OpenSpec validation; record fixture and live checks separately.

## Verification notes

- Fixture checks cover DATA-03, DATA-05, and API-05. Live SSI access, account entitlement, actual board symbols, and provider adjustment behavior remain blocked until verified with an authorized real account. The default app state visibly blocks automatic equity updates.
