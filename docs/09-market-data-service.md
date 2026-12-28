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

No live provider or credentials are configured in this change. Consequently instrument lookup is empty until a provider is registered by a future integration, and history/subscription requests for unregistered instruments return a structured `market_not_found` error. Deterministic providers exist only in integration tests.

## HTTP API

- `GET /api/markets` supports optional `venue`, `marketType`, and `query` filters. Each result includes a full market identity and provider capabilities.
- `GET /api/history?venue=binance&marketType=spot&symbol=BTCUSDT&timeframe=15m&limit=500` returns normalized candles in ascending timestamp order. Optional `from` and `to` bounds are Unix seconds.
- Invalid request fields return a JSON object shaped like `{"error":{"code":"invalid_request","message":"Invalid market data request."}}`. Provider failures are sanitized; rate limits include `retryAfterMs` when the provider supplies it.

## WebSocket API

Connect to `ws://127.0.0.1:3001/api/stream` from an allowed origin. Send a subscribe message:

```json
{"type":"subscribe","subscriptionId":"chart-1","market":{"venue":"binance","marketType":"spot","symbol":"BTCUSDT"},"timeframe":"15m"}
```

The service replies with a `subscribed` acknowledgement and correlated `candle` or `error` messages. Send `{"type":"unsubscribe","subscriptionId":"chart-1"}` to release that subscription. Disconnecting also releases subscriptions. Clients using the same market and timeframe share one upstream provider stream.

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
