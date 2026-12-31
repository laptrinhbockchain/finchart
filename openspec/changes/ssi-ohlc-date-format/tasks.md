# Tasks

## 1. Correct SSI Daily OHLC Range Requests

- [x] 1.1 Format SSI daily OHLC `from` as `YYYY/MM/DD 00:00:00` and `to` as `YYYY/MM/DD 23:59:59` using the existing Vietnam-calendar dates; add a deterministic provider regression test for both query values and successful candle normalization.
- [x] 1.2 Run `npm test --workspace=@finchart/api`, `npm run typecheck --workspace=@finchart/api`, and `npm run build --workspace=@finchart/api`; confirm SSI tests, TypeScript, and API build pass.
