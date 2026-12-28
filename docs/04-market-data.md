# Market data

## Crypto

Each venue has an adapter for Binance Spot, OKX Spot, or Bybit Spot. Use REST for history and WebSocket for updates. Paginate according to provider limits and normalize timestamps, volume units, and candle closure status.

BTC/USDT on Binance and on OKX are different instruments. The identifier contains the venue, market type, and native venue symbol. Display the base/quote name to the user.

Subscribe by instrument and timeframe, using reference counts to avoid duplicate subscriptions. After a disconnect, reconnect with backoff, backfill the missing interval, then resume streaming. Do not silently switch venues on 403 or 429 errors.

## Vietnamese equities

Evaluate SSI FastConnect first, with DNSE as a fallback. Verify data fees, usage rights, HOSE/HNX/UPCoM coverage, and history with a real account. When the app opens, check the latest session and fetch missing daily data. No background schedule runs while the app is closed.

Use available end-of-day data only. Show the last update date and status when newer data is unavailable. CSV is a fallback for importing authorized data. Without a free key, automated updates remain incomplete.

## Timeframes

Use native crypto timeframes when candle boundaries match. Aggregate from a smaller timeframe when needed. For equities, aggregate 3D, 1W, and 1M from 1D candles using the Vietnamese calendar and skipping non-trading days.

Use fixed three-calendar-day windows for 3D, Monday-start weeks for 1W, and calendar months for 1M. The shared 3D calendar-date anchor is 2025-01-01: interpret it as 2025-01-01 00:00 UTC for crypto (Unix timestamp 1735689600), and as 2025-01-01 00:00 Asia/Ho_Chi_Minh for Vietnamese equities (Unix timestamp 1735664400). Weekly and monthly boundaries use the same market calendar as the candle timestamps. Provider adapters must normalize daily candle open times to that calendar before aggregation.

When aggregating, open is the first open, high is the maximum high, low is the minimum low, close is the last close, and volume is the sum in consistent units. Do not create candles for holidays. Verify how providers handle splits and dividends.

## Source documentation

- [Binance Spot](https://github.com/binance/binance-spot-api-docs/blob/master/rest-api.md)
- [OKX API](https://www.okx.com/docs-v5/en/)
- [Bybit Kline](https://bybit-exchange.github.io/docs/v5/market/kline)
- [SSI OHLC](https://developers.ssi.com.vn/en/docs/api-reference/data-ohlc)
- [SSI FAQ](https://developers.ssi.com.vn/docs/faq/service-overview)
- [DNSE OHLC](https://developers.dnse.com.vn/docs/dnse/get-ohlc-history/)
