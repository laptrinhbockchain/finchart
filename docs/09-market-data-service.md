# Local market data service

The workspace uses Node.js 24 and one root npm lockfile. From the repository root:

```bash
source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
nvm use 24
npm install
```

## Start locally

Run the frontend with `npm run dev` and the API in a second terminal with:

```bash
npm run dev:api
```

The API listens on `127.0.0.1:3001` by default. `HOST` and `PORT` override the bind host and port. `FINCHART_ALLOWED_ORIGINS` is a comma-separated list of browser origins; the default is `http://localhost:5173,http://127.0.0.1:5173`. The service rejects other browser origins before routing the request. Local requests without an `Origin` header are accepted.

The API registers Binance Spot using public market-data endpoints; no API credentials or trading endpoints are used. If Binance's exchange-info request fails, the API still starts and `/api/status` reports the Binance source error. Instrument lookup remains empty until the catalog is reachable. Deterministic providers also exist in integration tests.

## HTTP API

- `GET /api/markets` supports optional `venue`, `marketType`, and `query` filters. Each result includes a full market identity and provider capabilities.
- `GET /api/status` reports each registered source's availability, degraded, or error state and a safe status message.
- `GET /api/history?venue=binance&marketType=spot&symbol=BTCUSDT&timeframe=15m&limit=500` returns normalized candles in ascending timestamp order. Optional `from` and `to` bounds are Unix seconds.
- Invalid request fields return a JSON object shaped like `{"error":{"code":"invalid_request","message":"Invalid market data request."}}`. Provider failures are sanitized; rate limits include `retryAfterMs` when the provider supplies it.

Binance instrument discovery uses `/api/v3/exchangeInfo`; history uses `/api/v3/klines` on `https://data-api.binance.vision` by default. Binance allows at most 1000 klines per request, so bounded ranges are paginated by open time and deduplicated. HTTP 403 is surfaced as a provider error; 418 and 429 preserve `Retry-After` as milliseconds in the service error. The adapter does not retry those responses or route them to another venue.

OKX Spot discovery uses `GET /api/v5/public/instruments?instType=SPOT`. History uses `GET /api/v5/market/history-candles` on `https://www.okx.com`; pages contain at most 300 candles and arrive newest first, with `after` requesting older timestamps. OKX's Spot `vol` is base-currency volume and `confirm` marks whether a candle is closed. Daily, 3D, weekly, and monthly requests use OKX's UTC bar variants. The adapter validates OKX's application response code as well as HTTP status; `50011`, 418, and 429 are exposed as rate limits, and `Retry-After` is preserved when supplied. The provider does not retry a rate-limit response or route it to another venue.

Bybit Spot discovery uses `GET /v5/market/instruments-info?category=spot` on `https://api.bybit.com` and keeps instruments whose status is `Trading`. History uses `GET /v5/market/kline` with `category=spot`; each page is limited to 1000 reverse-ordered rows and older pages move the `end` bound backward. Candle volume is in the base coin. Intervals map to `15`, `60`, `240`, `D`, `W`, and `M`; 3D is aggregated from daily candles using the shared UTC anchor. Bybit `retCode` 10006/10018 is exposed as a rate limit, using the reset timestamp header when provided. The Spot public WebSocket uses `wss://stream.bybit.com/v5/public/spot`, topics in the form `kline.{interval}.{symbol}`, and JSON ping/pong heartbeats. The adapter does not retry a rate-limit response or route it to another venue.

## History range expansion

For live sources, the browser requests bounded pages of up to 500 candles when a chart approaches either the oldest or newest loaded edge. It sends Unix-second `from` and `to` bounds through the existing history endpoint, merges candles by timestamp for the same market and timeframe, and keeps the resulting series in ascending order. Empty provider responses mark that edge exhausted. Sample data remains finite and does not trigger live requests. SSI daily OHLC queries format each Vietnam-calendar `from` date at `00:00:00` and each `to` date at `23:59:59`; older requested intervals extend the in-memory series beyond its initial window.

## WebSocket API

Connect to `ws://127.0.0.1:3001/api/stream` from an allowed origin. Send a subscribe message:

```json
{"type":"subscribe","subscriptionId":"chart-1","market":{"venue":"binance","marketType":"spot","symbol":"BTCUSDT"},"timeframe":"15m"}
```

The service replies with a `subscribed` acknowledgement and correlated `candle` or `error` messages. Send `{"type":"unsubscribe","subscriptionId":"chart-1"}` to release that subscription. Disconnecting also releases subscriptions. Clients using the same market and timeframe share one upstream provider stream.

In the workspace, use **Data source** to switch explicitly between Sample data, Binance Spot, OKX Spot, and Bybit Spot, then choose an instrument from that venue. Each active timeframe loads its own history and subscribes to its own updates. Loading, live connection, disconnection, and provider errors appear beside the source selector. A Binance, OKX, or Bybit history or stream failure stays on that venue and does not restore sample data or candles from another venue; sample candles return only after the user selects Sample data. The adapters reconnect with bounded backoff and attempt a REST backfill. OKX uses a text ping/pong heartbeat; Bybit uses a JSON ping/pong heartbeat. OKX native 3D bars and Bybit 3D bars are aggregated from 1D UTC candles to match the shared 2025-01-01 3D anchor. Availability still depends on public endpoint access and rate limits.

## Build and verification

```bash
npm run build
npm run typecheck
npm test
npm run test:e2e
```

If Playwright's Chromium browser is not installed yet, install it once with `npm exec --workspace=@finchart/web -- playwright install chromium`.

To build and run only the API:

```bash
npm run build --workspace=@finchart/api
npm run start --workspace=@finchart/api
```

The API process does not log request tokens or raw provider error messages. Keep credentials inside future server-side provider adapters; do not place them in the frontend or browser messages.

## Browser candle cache

Binance history is cached in the browser as described in [storage](06-storage.md). The local API still supplies the instrument catalog and refreshes recent history. Cache data is not included in configuration backups.
