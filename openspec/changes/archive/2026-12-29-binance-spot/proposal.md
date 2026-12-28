# Proposal

## Why

FinChart's local market-data service has typed provider contracts but no live venue implementation. Binance Spot's public endpoints can supply instrument discovery, history, and candle updates so users can move from sample charts to a real source while seeing source failures clearly.

## What Changes

- Add a Binance Spot provider using public exchange information, kline history, and kline WebSocket streams.
- Normalize provider payloads into shared market IDs and OHLCV candles; paginate, deduplicate, and recover missing intervals after reconnects.
- Expose Binance source status and errors through the local API and let the chart workspace explicitly select Sample data or Binance Spot and a Binance instrument.
- Keep selected venue identity explicit and never switch to another source after a Binance error.
- Add deterministic provider fixtures, adapter tests, and a live public-endpoint smoke check when network access permits.

## Capabilities

### New Capabilities

- `binance-spot-provider`: Binance Spot discovery, history, streams, recovery, and source status.

### Modified Capabilities

- `multi-timeframe-charts`: explicit sample/Binance source and instrument selection with visible source state in the chart workspace.

## Impact

Extends `apps/api` with a Binance Spot adapter and status reporting; updates `apps/web` for venue and instrument selection; adds public HTTP/WebSocket provider dependencies and deterministic fixtures. No credentials, trading endpoints, or other venue adapters are added.
