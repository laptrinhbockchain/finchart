# Design

## Context

The API already registers independent market data providers and the web workspace selects a venue explicitly. See the proposal and specs for the user-visible behavior. Bybit Spot uses `category=spot`, returns REST klines newest first, exposes `confirm` on WebSocket updates, and has no native 3D interval.

## Goals / Non-Goals

**Goals:** Keep Bybit's native symbol and source identity, match shared timeframe boundaries, and recover the public stream with bounded work.

**Non-Goals:** Derivatives, private APIs, order placement, saved settings, and changing existing providers.

## Decisions

- Add a provider using the existing `MarketDataProvider` contract and `ws` dependency. Keep the public REST and Spot WebSocket base URLs overridable in constructor options for deterministic tests.
- Fetch instrument data with `/v5/market/instruments-info?category=spot`; expose only `Trading` rows. Spot has no instrument pagination according to Bybit.
- Map `15m`, `1h`, `4h`, `1D`, `1W`, and `1M` to `15`, `60`, `240`, `D`, `W`, and `M`. Aggregate daily rows into 3D using the domain bucket helpers because Bybit has no 3D interval.
- Fetch `/v5/market/kline` with explicit `category=spot`, a maximum of 1000 rows, and a moving `end` bound to page toward older data. Deduplicate by open time, validate response codes, and return ascending candles.
- Subscribe to `kline.{interval}.{symbol}` on the Bybit Spot public endpoint. Use JSON application pings, buffer updates while reconnect backfill runs, and close stale generations after cancellation.
- Treat HTTP 403 and Bybit `retCode` 10006 as surfaced access/rate-limit failures. Preserve a reset delay from Bybit headers when available; do not retry or route to another venue.
- Add Bybit beside the existing source options and use venue-specific instrument labels while keeping Binance and OKX behavior intact.

## Risks / Trade-offs

- **Native 1D history may be incomplete around the current 3D bucket** → Seed the current aggregate from daily REST rows and keep it open until its complete boundary passes.
- **Regional Bybit hosts or access policy may differ** → Keep endpoint configuration injectable and record live smoke results separately from fixture checks.
- **Reconnect backfill may overlap buffered updates** → Merge by candle open time, with buffered stream data taking precedence.

## Migration Plan

No persisted data migration is needed. Register the provider at API startup; unavailable public discovery must leave the rest of the API usable. Rollback removes the provider registration and source option.
