# Design

## Context

The local API currently registers only crypto providers; the web workspace assumes every live source supports streaming and crypto timeframes. The existing candle aggregator already accepts the Asia/Ho_Chi_Minh calendar. SSI documents daily OHLC, board-based symbol lists, and a free current service, but its public OHLC contract does not state adjustment behavior and its terms do not clearly establish durable storage rights.

## Goals / Non-Goals

**Goals:**

- Add an SSI daily-data adapter behind an explicit qualification gate.
- Use daily source candles to serve the supported equity timeframes and make source status visible.
- Avoid persistent price storage until the source's rights are confirmed.

**Non-Goals:**

- Live trading or intraday updates.
- Automatic adjustment inference or fabricated holiday data.
- Durable cache, scheduler, CSV import, or another provider integration.

## Decisions

- Use SSI FastConnect as the first candidate because its current documentation describes a no-fee service, daily OHLC from listing, and HOSE/HNX/UPCoM board lookup. DNSE remains a future fallback if SSI qualification fails.
- Require explicit qualification settings alongside the provider credentials. Missing credentials, entitlement, usage-right confirmation, board verification, or adjustment convention leaves the provider in a visible blocked state and prevents history calls.
- Keep credentials in the Node API environment and keep daily cache process-local. This supports frontend reopen reuse while avoiding durable writes until storage permission is verified.
- Fetch the provider's native 1D candles and use the existing shared aggregator for 3D, 1W, and 1M with the Vietnamese market calendar. No stream is opened for equity.
- Represent the verified adjustment basis as provider configuration and reject unknown or inconsistent basis. Do not infer it from corporate-action data.

## Risks / Trade-offs

- [No SSI account credentials are available in this environment] → Fixture checks can verify the adapter and the blocked state, while live account checks remain blocked.
- [Public SSI documents do not specify persistent storage rights or OHLC adjustment behavior] → Do not activate live retrieval until an authorized account and provider documentation or confirmation establish both.
- [Process-local cache is lost when the API process restarts] → Re-fetch historical data after restart; add durable storage only in a separately authorized change.

## Migration Plan

No data migration is required. Add environment placeholders to `.env.example`; existing sample and crypto sources retain their current behavior. Rollback removes the SSI provider registration and equity UI option.
