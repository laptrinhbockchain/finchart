# Tasks

## 1. Shared domain package

- [x] 1.1 Add `packages/domain` to the npm workspace and define exported market identity, candle, timeframe, capability, history, stream, and structured error contracts; verify package typecheck/build succeeds.
- [x] 1.2 Move/re-export web candle and timeframe type declarations from the shared package without changing chart behavior; verify existing chart unit tests and web typecheck pass.

## 2. API and provider contracts

- [x] 2.1 Add the Fastify service workspace, configuration, loopback default, origin allowlist, structured error handling, and validated lookup/history routes; verify route integration tests cover invalid inputs and provider errors.
- [x] 2.2 Implement provider registration, capability lookup, history cancellation, and provider selection without fallback; verify integration tests distinguish venues and propagate cancellation/errors.
- [x] 2.3 Implement correlated WebSocket subscribe/unsubscribe handling, shared upstream reference counting, late-event suppression, and shutdown cleanup; verify integration tests cover sharing, final unsubscribe, disconnect, and delayed callbacks.
- [x] 2.4 Add rate-limit, reconnect, and backfill extension interfaces and safe service logging; verify tests preserve rate-limit metadata and no test output exposes secret fixtures.

## 3. Workspace usage and verification

- [x] 3.1 Add API development, build, typecheck, and test scripts while preserving current root web commands; verify `npm install` and documented API startup command work with Node 24.
- [x] 3.2 Document local service startup, host/origin configuration, HTTP and WebSocket usage, and the lack of live adapters; verify every documented command matches the workspace scripts.
- [x] 3.3 Run the full unit/integration suite, browser suite, TypeScript checks, and production build; verify all configured checks pass without provider credentials.

## Workflow follow-up

- Archive the verified change and confirm the main spec is synced.
- Commit only market-data-service implementation and OpenSpec files with `feat: market-data-service`; do not push.
