# Design

## Context

The current npm workspace contains only `apps/web`; chart candle and timeframe types live in frontend modules. The service is local and has no production provider, credentials, or persistence in this change. See `proposal.md` and `specs/market-data-service/spec.md` for motivation and observable behavior.

## Goals / Non-Goals

**Goals:** Establish one domain contract consumed by the API and web app; keep provider lifecycle testable; provide a local HTTP/WebSocket service with explicit validation, origin control, cancellation, and cleanup.

**Non-Goals:** Live venue adapters, market-data credentials, persistent storage, deployment, authentication, indicators, and chart UI integration.

## Decisions

- **Add `packages/domain` as the shared source of truth.** Move/re-export the existing `Candle` and `Timeframe` types there and keep frontend imports compatible through small re-exports. Include `MarketId` (`venue`, `marketType`, `symbol`), capability, history, stream, and error contracts. This avoids a second incompatible API model; copying chart types into the server was rejected.
- **Use Fastify with JSON-schema boundary validation and `@fastify/websocket`.** HTTP exposes instrument lookup and history; the WebSocket endpoint accepts JSON subscribe/unsubscribe commands and emits correlated acknowledgements, candle events, and structured errors. Validation remains at the transport edge so provider implementations receive typed requests.
- **Use an injected provider registry.** Providers declare their instruments/capabilities and implement history plus stream operations. A key composed from full market identity and timeframe owns one upstream subscription and a set of downstream listeners. Errors remain attached to the chosen provider. Rate-limit, reconnect, and backfill behavior are extension hooks only; this change does not create venue-specific retry policies.
- **Make cancellation part of provider calls.** HTTP request abort and WebSocket unsubscribe/disconnect propagate an `AbortSignal`; released subscription identities invalidate late callbacks. Closing Fastify closes the registry and drains shared subscriptions.
- **Keep the service local by default.** Host defaults to `127.0.0.1`; the configured browser-origin allowlist is checked for HTTP and WebSocket requests before routes execute. Requests without an Origin may be used by local CLI clients. Logs contain route/status and stable error codes only, never request tokens or raw provider error text.
- **Use an integration-only deterministic provider.** Fastify injection and a local WebSocket client exercise route validation, sharing, cancellation, provider failures, and shutdown without network access. No deterministic provider is registered in the production server entry point.
- **Keep one npm lockfile and build shared output first.** Add `packages/domain` and `apps/api` to root workspaces. The domain package compiles to `dist`; API build first builds domain, then type-checks/emits the service. API development uses `tsx`. Root build sequences domain, API, and web, while existing root web commands remain available. API run/configuration is documented separately.

## Risks / Trade-offs

- [WebSocket lifecycle races can leave an upstream subscription alive] → Make registration/removal idempotent, remove listeners before awaiting provider cleanup, and cover simultaneous subscribe/disconnect in tests.
- [Shared package output can be stale during local development] → Build domain before API production/type-check commands and use source-aware workspace tooling for API development; document the build order.
- [Origin allowlists can reject a legitimate local browser origin] → Provide explicit comma-separated configuration and document the Vite default origin; keep loopback binding independent from origin checks.
- [Provider implementations may have different candle closure and volume conventions] → Keep the normalized `Candle` contract and provider capability metadata explicit; defer venue normalization to separate adapter changes.

## Migration Plan

No data migration is required. Add the workspace package and API without removing existing frontend commands. Move the shared candle/timeframe type declarations and re-export them from the existing frontend modules. Build from the root and start the API with its workspace command. Rollback consists of reverting this feature commit; the existing web app remains independently buildable.
