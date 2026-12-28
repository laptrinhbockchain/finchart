# Proposal

## Why

FinChart has project documentation and npm metadata but no runnable frontend foundation. Establishing a small application now gives later chart and market features a consistent, type-checked place to grow from.

## What Changes

- Add a React and TypeScript frontend under `apps/web`, built with Vite and targeting Node.js 24.
- Show a simple FinChart home page with no market data or chart functionality.
- Configure Vitest and provide root npm commands to run, build, test, and type-check the frontend using the existing npm package files.

## Capabilities

### New Capabilities
- `web-application`: The initial FinChart web application, its home page, and local development and verification commands.

### Modified Capabilities

## Impact

- Affects root npm scripts and dependencies, the `apps/web` frontend, and its Vite, TypeScript, and Vitest configuration.
- No market data APIs, chart synchronization, indicators, drawing tools, authentication, or database are included.
