# Design

## Context

The API has a provider registry, shared candle and source-status contracts, a Binance Spot adapter, a WebSocket subscription broker, and common UTC bucket utilities. The workspace already selects Sample or Binance and loads history and streams by active timeframe. See `proposal.md` and the spec deltas for behavior.

## Goals / Non-Goals

**Goals:** Add an OKX Spot adapter that uses native `instId`, explicit UTC bars, bounded history paging, confirmed candle state, recoverable live subscriptions, and source status; extend source selection without changing Binance behavior.

**Non-Goals:** OKX account or trading APIs, private credentials, derivatives, saved venue settings, and automatic venue fallback.

## Decisions

- **Use public OKX endpoints.** Fetch instruments from `/api/v5/public/instruments?instType=SPOT`, use the public candle endpoints, and connect to `wss://ws.okx.com/ws/v5/business`. Keep URL, Fetch, WebSocket construction, and clock injectable for deterministic tests. Public market-data calls do not require API credentials.
- **Keep only live Spot instruments.** Filter the exchange catalog to `instType=SPOT` and state `live`, identify each instrument with native IDs such as `BTC-USDT`, and display `baseCcy/quoteCcy`.
- **Normalize the provider envelope and row explicitly.** Require OKX response `code` to be `0`; parse `data` as candle rows; use timestamp, OHLC, base-currency `vol`, and `confirm`. Treat `confirm` values `0` and `1` as open and closed respectively. Convert timestamps from milliseconds to seconds and reject malformed rows or invalid OHLC bounds.
- **Request UTC-aligned bars.** Map 15m, 1h, and 4h to the documented native intraday bars; map daily, 3D, weekly, and monthly to `1Dutc`, `3Dutc`, `1Wutc`, and `1Mutc`. Validate returned timestamps with the shared bucket functions. If an OKX UTC bar does not match a shared boundary, aggregate 1D UTC candles using the existing domain aggregation rules. Keep the 3D 2025-01-01 UTC anchor as an explicit fixture and live smoke check.
- **Page history backward in bounded chunks.** Use `GET /api/v5/market/history-candles` for historical requests with at most 300 rows per page. OKX returns newest-first rows and `after` requests rows earlier than the supplied timestamp. Start at the requested upper bound or latest data, move the cursor to one millisecond before the oldest row, deduplicate by open time, filter the requested bounds, and sort the final output ascending. Stop when the page is empty, the lower bound is passed, or the requested limit is reached. Preserve errors for HTTP failure and non-zero OKX response codes; classify rate-limit responses without retry loops.
- **Use OKX business candle streams with application heartbeat.** Subscribe to one `candle<bar>` channel and native instrument per provider subscription. Respond to the OKX string `ping` with `pong`; if a quiet subscription receives no data within the documented connection window, send a ping and require a pong. On disconnect, reconnect with capped exponential backoff, resubscribe, buffer events during REST backfill, merge by timestamp, and then emit sorted updates. Abort closes the socket, heartbeat timers, reconnect timers, and in-flight backfill.
- **Extend the existing selector by venue.** Preserve Sample and Binance flows. Add OKX Spot, query `/api/markets` and `/api/status` for the selected venue, display native symbol and status, and use existing chart panels with that venue's history and stream. History or stream errors remain tied to the selected venue and never restore sample candles.
- **Test without live dependencies.** Inject Fetch and fake WebSockets; fixtures cover discovery, candle fields and confirmation, 300-row pagination, rate limits and malformed envelopes, UTC interval mapping, ping/pong, open/closed updates, reconnect/backfill, and cancellation. Browser tests cover OKX selection and no fallback. Run separate public REST and WebSocket smoke checks where network access permits.

## Risks / Trade-offs

- [OKX market-data services can return non-zero application codes with HTTP 200] → Validate both HTTP status and response `code`, map rate limits and provider failures to stable safe errors, and avoid fallback.
- [History pages arrive newest-first and can overlap] → Move the `after` cursor strictly earlier than the oldest received timestamp, deduplicate timestamps, and test page boundaries.
- [OKX offers UTC+8 and UTC+0 bars] → Request UTC-suffixed bars and verify boundaries against shared utilities; aggregate UTC daily bars when a native boundary does not match.
- [Business WebSocket closes idle connections] → Implement the documented text ping/pong heartbeat and test a silent socket.
- [Provider access can vary by region] → Keep deterministic tests independent from the live smoke check and report regional access separately.

## Migration Plan

No stored data changes. Register OKX beside Binance during API startup and add OKX as a selectable live source. Existing Sample and Binance selections remain available. Roll back by reverting the feature commit.
