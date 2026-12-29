# Proposal

## Why

FinChart already supports Binance Spot, while OKX Spot remains unavailable from the workspace. Adding OKX gives users a second distinct crypto venue with its own native instrument IDs and public market data.

## What Changes

- Add an OKX Spot provider for public instrument discovery, paginated candle history, and live candle updates.
- Normalize OKX timestamps, OHLCV, Spot base-currency volume, and confirmation state into the shared contract.
- Use OKX UTC candle variants where required to preserve FinChart's shared timeframe boundaries.
- Expose OKX status and errors through the local API and workspace without falling back to Binance or sample data.
- Add deterministic fixtures and adapter/browser tests for pagination, interval boundaries, stream recovery, and venue selection.

## Capabilities

### New Capabilities

- `okx-spot-provider`: OKX Spot discovery, history, streams, recovery, and source status.

### Modified Capabilities

- `multi-timeframe-charts`: allow explicit OKX Spot selection and display its instrument and source state alongside Sample and Binance.

## Impact

Extends `apps/api` with an OKX adapter and `apps/web` with OKX source selection. Uses OKX public market-data REST and WebSocket endpoints without credentials or trading requests. Reuses the shared provider contract, timeframe utilities, local service, and chart panels.
