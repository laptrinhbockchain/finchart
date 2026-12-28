# Modules and technologies

These technologies are proposed for implementation. Pin exact versions after compatibility checks.

## Web interface

Use React, TypeScript, and Vite for chart layouts, instrument selection, categories, indicators, drawing tools, and configuration dialogs. Use CSS or CSS Modules for styling and Zustand for shared UI state. Keep chart instances outside reactive state to avoid recreating them on price updates.

## Domain model

Use TypeScript in packages/domain to define MarketId, Candle, Timeframe, ChartConfig, Drawing, and WorkspaceConfig. MarketId includes venue, market type, and native symbol. Candle contains the UTC opening time, open, high, low, close, volume, and closed status. Validate API boundaries with schemas, proposed with Zod.

## Data service

Use Node.js, TypeScript, Fastify, and WebSocket. Each provider implements instrument lookup, candle history, and streaming subscriptions where available. The service normalizes data, rate-limits requests, manages connections, and returns structured error codes.

## Chart manager

Use Lightweight Charts in packages/chart-core to create and dispose of charts and candlestick series, handle resizing, and attach indicators and drawings. The synchronization manager maps time between charts and prevents feedback loops. Charts do not call exchange APIs directly.

## Indicators

Use lightweight-charts-indicators in packages/indicators. The adapter maps candles to library inputs and manages parameters, rendering, and the lifecycle of each indicator. Load on demand, review community script licenses, and handle warm-up data.

## Drawing tools

Use Lightweight Charts series primitives and TypeScript in packages/drawings. Each tool has an anchor model, renderer, hit testing, and editing behavior. Share selection, locking, hiding, deletion, and undo logic.

## Storage

IndexedDB through Dexie is the proposed approach. Store categories, named configurations, the latest session, and drawings. Version the schema and migrate data when the application changes. Do not store API credentials in IndexedDB.

## Testing

Use Vitest for TypeScript logic, integration tests with mocked API responses, and Playwright for UI workflows where the environment permits. Test the UI in a browser using sample data and record the results.
