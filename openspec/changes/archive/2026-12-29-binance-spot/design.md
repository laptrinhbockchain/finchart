# Design

## Context

The local API already has a synchronous provider registry, typed `MarketDataProvider`, REST history route, WebSocket broker, and deterministic integration tests. The web workspace renders four sample-backed charts. See `proposal.md` and the spec delta for expected behavior.

## Goals / Non-Goals

**Goals:** Register Binance Spot public markets on API startup; map native Binance payloads to shared contracts; paginate bounded history, recover stream gaps, expose source status, and allow explicit UI source selection.

**Non-Goals:** Binance trading/account endpoints, API credentials, other live venues, persisted source settings, and silently using sample data after a Binance failure.

## Decisions

- **Use Binance public market-data hosts.** REST defaults to `https://data-api.binance.vision`; WebSocket defaults to `wss://stream.binance.com:9443/ws`. No API keys are needed. REST URL, WebSocket URL, Fetch, and WebSocket construction are injectable for tests and local endpoint overrides.
- **Load exchange information before registration, but keep the API available after discovery failure.** The provider stores a safe status and an empty market list if its public catalog cannot load. `/api/status` lets the browser distinguish unavailable Binance from an empty result. Register the provider even on discovery failure so status remains visible.
- **Use native Binance intervals after boundary verification.** Map `15m`, `1h`, `4h`, `1D`, `3D`, `1W`, and `1M` to Binance's case-sensitive kline intervals. Binance kline open times are UTC by default. A live 3D public response was checked against the shared 2025-01-01 UTC anchor; a regression fixture will keep that boundary explicit. If a future required timeframe does not match, aggregate from a matching smaller interval with the existing shared aggregation rules.
- **Paginate by inclusive open time and deduplicate by timestamp.** Request up to 1000 klines per REST call. For a bounded range, continue from the previous page's final open time plus one millisecond until the end is reached or the provider returns no more data. Keep the shared candle's time in seconds and use Binance base-asset volume. Derive historical closure from the kline close time and the evaluation clock.
- **Make WebSocket recovery part of the provider subscription.** Open the symbol/timeframe kline stream. On unexpected close, reconnect with capped exponential backoff, buffer live events while history backfill runs, merge by open time, then release sorted candles and buffered updates. Abort cancels timers, sockets, and backfill. The service broker continues to share a single provider subscription for matching consumers.
- **Expose safe source state, not raw provider messages.** Add a typed status response keyed by venue and market type. Surface 403, 418, 429, malformed payload, and connection failures through stable codes and retry metadata. Never route a Binance request to another provider.
- **Keep sample charts as an explicit source choice.** The web workspace starts on its existing sample source. Selecting Binance loads the market list, histories for active chart timeframes, and local-service subscriptions. Store loaded candles by timeframe and pass them to chart panels. A request error clears or leaves the Binance view in an error state; it does not reuse sample candles. Selecting Sample explicitly releases the WebSocket and restores deterministic fixtures.
- **Test transport behavior with small deterministic fixtures.** Inject Fetch and a fake WebSocket in adapter tests to cover pagination overlap, 403/429, malformed rows, native interval mapping, reconnect, backfill, and cancellation. Browser checks cover source selection and error visibility; they do not claim live endpoint access.

## Risks / Trade-offs

- [Exchange info can be regionally blocked or temporarily unavailable] → Keep the API process up, return an explicit Binance source error, and record public smoke results separately.
- [Binance 3D or weekly boundaries could change] → Test fixture open times against the shared UTC boundary functions and keep the live smoke check separate.
- [History pagination and stream updates can race during recovery] → Buffer reconnect events and resolve each open time once before emitting backfill followed by newer buffered updates.
- [The public API rate limits by client IP] → Honor `Retry-After`, avoid retry loops for 403/418/429, and use bounded reconnect delays.
- [The UI's sample-first default can hide Binance availability] → Keep a visible source selector and fetch/display Binance status when the Binance source is selected.

## Migration Plan

No stored data changes. Register Binance at API startup and add a source/status route. Keep the existing sample source and chart defaults. Add the `ws` runtime dependency and keep the single npm lockfile. Rollback by reverting the feature commit; sample-only chart behavior remains available.
