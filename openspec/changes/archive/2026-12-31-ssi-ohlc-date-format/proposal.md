# Proposal

## Why

Live testing confirmed that SSI authentication and security discovery work, but SSI rejects the date-only `from` and `to` values currently sent by the provider when requesting daily OHLC. A small, verified request-format correction is needed so authorized daily history can load through FinChart.

## What Changes

- Format SSI daily OHLC range boundaries as `YYYY/MM/DD HH:mm:ss`, using start-of-day for `from` and end-of-day for `to` in the existing Vietnam-calendar date calculation.
- Add a deterministic provider regression test that checks both query boundaries and confirms the returned daily candles are normalized as before.
- Keep SSI qualification gates and the unresolved raw-versus-adjusted price convention unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `vietnam-equity-eod`: Specify the verified SSI daily OHLC request date-time format and boundary semantics.

## Impact

- Affected code: `apps/api/src/providers/ssiEquity.ts` and `apps/api/src/providers/ssiEquity.test.ts`.
- Affected specification: `openspec/specs/vietnam-equity-eod/spec.md` through a change delta.
- No public FinChart API shape, dependencies, credential handling, trading calls, or price-adjustment behavior changes.
- Live observation: SSI's documented OHLC reference says daily values may use `YYYY/MM/DD`, while the authorized live endpoint rejected that form and accepted date-time values. Automated tests will encode the observed accepted request form without requiring live credentials.
