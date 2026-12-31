# Design

## Context

See `proposal.md` for the live failure and scope. The provider already calculates SSI query dates using its Vietnam-calendar formatter, but currently sends those dates without a time component. The live SSI endpoint rejected date-only values and accepted daily queries using date-time boundaries, despite the public endpoint reference documenting date-only values for daily requests.

## Goals / Non-Goals

**Goals:**

- Preserve the existing Vietnam-calendar date calculation and add explicit inclusive day boundaries to SSI's daily OHLC request.
- Keep the fix local to the SSI adapter and verify it with deterministic tests.

**Non-Goals:**

- Change SSI entitlement or usage-right qualification gates.
- Infer or change whether returned prices are raw or adjusted.
- Add intraday, streaming, or trading API behavior.

## Decisions

- Use `YYYY/MM/DD 00:00:00` for `from` and `YYYY/MM/DD 23:59:59` for `to`. This keeps the provider's current Vietnam-calendar date values and covers each requested daily session. The alternative, keeping date-only values as stated in the public reference, was rejected because the authorized live endpoint returned an invalid date-time format error for that form.
- Add regression assertions to the existing SSI provider test suite, checking both encoded query values and normalized candle results. Do not add a live network dependency to automated tests.
- Leave price adjustment qualification untouched. The date-format smoke test does not establish that convention.

## Risks / Trade-offs

- SSI may later align endpoint behavior with the published date-only format. Keep the request-format test explicit and revisit this choice if SSI changes the live contract.
- Inclusive end-of-day timestamps could be interpreted according to SSI's server timezone. The tested request returned daily candles, and the provider continues to derive the calendar date in Asia/Ho_Chi_Minh.

## Migration Plan

No data migration or public API change is required. Rollback consists of restoring the previous query formatter if SSI confirms date-only values are supported by the target production endpoint.
