# Proposal

## Why

FinChart has chart and aggregation behavior but no shared service boundary for instrument history or live updates. A local typed API with explicit provider contracts gives the web application a stable integration point and lets future venue adapters add data without coupling provider details to charts.

## What Changes

- Add a shared domain package for instrument identifiers, candles, timeframes, provider capabilities, history requests, stream events, and structured errors.
- Add a Node.js 24 Fastify service with validated instrument lookup and history endpoints and a WebSocket subscription protocol.
- Add provider registration, reference-counted subscriptions, cancellation, shutdown cleanup, and extension interfaces for rate limits, reconnects, and backfills.
- Add deterministic mock-provider integration coverage and local service startup/configuration documentation.

## Capabilities

### New Capabilities

- `market-data-service`: typed local history and streaming service contracts, validation, provider lifecycle, and transport behavior.

### Modified Capabilities

None.

## Impact

Adds `packages/domain` and `apps/api` to the existing npm workspace and updates the root package lockfile and commands. No live venue adapters, credentials, or external market data access are included.
