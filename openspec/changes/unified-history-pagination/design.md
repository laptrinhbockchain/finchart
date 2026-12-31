# Design

## Context

The chart currently calls a Binance-specific older-history helper from its range handler. OKX and Bybit can already fetch bounded provider history, while SSI caches only its initial window and daily refresh. The history endpoint already accepts `from`, `to`, and `limit`. See `proposal.md` and the spec deltas for the behavior contract.

## Goals / Non-Goals

**Goals:**

- Reuse one frontend boundary-loading flow for all live venues and chart timeframes.
- Request a bounded older or newer interval and merge it into only the matching market/timeframe series.
- Preserve chart synchronization, avoid duplicate in-flight edge requests, and stop after an empty provider response.
- Extend SSI's in-memory daily history cache when an older range is requested.

**Non-Goals:**

- Persisting complete history in browser storage for every venue.
- Changing provider availability, timeframes, price conventions, or sample data.
- Fetching candles beyond the provider's actual available history or inventing future candles.

## Decisions

1. **Use time-bounded requests in both directions.** The frontend will derive a finite page around the current loaded edge and pass both bounds to the existing history endpoint. This makes direction explicit and avoids relying on each provider's default ordering. A venue-specific branch would repeat the same workspace behavior and remain prone to future omissions.

2. **Keep provider pagination inside provider adapters.** Binance, OKX, and Bybit retain their native page traversal and range filtering. SSI will extend its cached series by fetching only the missing older daily interval, then merge by trading-date timestamp. A new generic API cursor or route is unnecessary because `from` and `to` already express a bounded range.

3. **Track edge exhaustion and in-flight work per market, timeframe, direction, and boundary.** Requests that reach an empty page will not repeat until the source identity changes. Boundary keys prevent charts sharing a timeframe from starting identical work while allowing independent timeframes to page separately.

4. **Merge by candle timestamp and restore ascending order.** Incoming candles replace matching timestamps and add new timestamps. Results from an old selection are discarded using the current market key, and abort signals are passed through to the API request.

5. **Refresh the right edge only through the current time.** A newer page is bounded by the current time. Crypto streams remain responsible for subsequent live updates. SSI remains end-of-day and will return only provider-confirmed sessions.

## Risks / Trade-offs

- **Provider page sizes and boundary semantics differ** → request small bounded windows, retain adapter-specific pagination, and add fixture tests for each venue and timeframe.
- **Synchronized charts can emit several near-edge range events** → deduplicate by edge key and mark empty ranges exhausted.
- **SSI's older history may contain many pages** → load incrementally on navigation and preserve the provider's rate-limit errors and source status.
- **A chart can move while a page is in flight** → apply results only when market and timeframe still match, then preserve the current synchronized absolute range.

## Migration Plan

No data migration or new route is required. Replace the frontend Binance-only edge hook with the shared flow and extend SSI request/cache handling. Rollback can revert the frontend loader and SSI provider change independently without changing persisted workspace data.
