# Tasks

## 1. Drawing collection manager

- [x] 1.1 Add shared and chart-local drawing histories keyed by full MarketId and stable chart ID; verify collection selection, defaults, and notification isolation with unit tests.
- [x] 1.2 Cover shared edits, local edits, undo, and repeated toggle transitions without collection merging or duplication; verify with unit tests.

## 2. Workspace integration

- [x] 2.1 Connect the workspace toggle and route each chart's drawing operations through the manager; verify timeframe changes preserve drawing anchors and the UI renders active collection changes.
- [x] 2.2 Add a mocked Binance versus OKX BTC/USDT browser test for DRAW-02 and verify venue isolation.
- [x] 2.3 Document sharing defaults and local mode in the chart guide and verify it matches the implemented behavior.

## 3. Integration verification

- [x] 3.1 Run unit tests, TypeScript typecheck, production build, and the relevant browser suite; verify all complete successfully.
