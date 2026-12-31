# Proposal

## Why

History expansion at the chart boundary currently works only for Binance Spot, leaving OKX, Bybit, and SSI unable to explore beyond their initial window. A consistent boundary-driven loading contract lets users navigate older and newly available candles across every live source while preserving each provider's own pagination and history limits.

## What Changes

- Load and merge older candles when a live chart approaches its earliest loaded candle for Binance Spot, OKX Spot, Bybit Spot, and SSI EOD.
- Refresh the newer edge when the visible range approaches the newest loaded candle, using provider-supported ranges and avoiding fabricated future candles.
- Deduplicate and order merged candles, preserve synchronized visible ranges, and prevent duplicate or stale requests.
- Allow SSI history requests to extend the cached series farther back than the initial five-year window, down to the provider's available history.
- Keep deterministic sample data finite and unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `multi-timeframe-charts`: specify progressive history loading at both boundaries for live sources.
- `vietnam-equity-eod`: allow older SSI daily history to be fetched incrementally beyond the initial window.

## Impact

- Affected frontend chart range handling and history-loading utilities in `apps/web`.
- Affected SSI history range/cache behavior in `apps/api/src/providers/ssiEquity.ts`.
- Existing provider pagination and history-range contracts in the Binance, OKX, and Bybit adapters remain the source of truth.
- No new dependencies or public API routes are expected. Existing `from` and `to` history parameters will be reused.
- Validation will cover boundary paging, deduplication, request cancellation, synchronized charts, and SSI requests spanning multiple historical windows.
