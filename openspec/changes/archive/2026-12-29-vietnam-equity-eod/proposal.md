# Proposal

## Why

FinChart currently has crypto market sources and deterministic sample data, but no Vietnamese equity end-of-day source. This change adds a gated daily equity path so the workspace can support HOSE, HNX, and UPCoM after a real account verifies access, storage rights, and price adjustment behavior.

## What Changes

- Add SSI FastConnect as the first candidate for Vietnamese equity symbols and daily OHLC history, with credentials held by the local API service.
- Add 1D, 3D, 1W, and 1M equity chart support using the existing Asia/Ho_Chi_Minh aggregation calendar.
- Fetch missing daily sessions when the workspace opens, retain a process-local cache, and expose last update, stale, error, and verification-required states without a background scheduler.
- Keep live equity loading blocked until a real account has verified entitlement, covered boards, data usage rights, and the source's adjustment convention.

## Capabilities

### New Capabilities
- `vietnam-equity-eod`: Daily Vietnamese equity source qualification, guarded retrieval, cache, timeframe aggregation, and workspace status.

### Modified Capabilities

None.

## Impact

- Local API provider registry, HTTP history/market routes, environment configuration, and provider tests.
- React workspace source selection, equity timeframe choices, chart data status, and browser tests.
- Adds only the provider's native HTTP integration; no exchange streaming, durable price database, indicators, drawings, or authentication.
