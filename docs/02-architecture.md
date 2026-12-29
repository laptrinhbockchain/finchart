# Architecture and Git structure

## Proposed approach

Use one Git repository with an npm workspace. The React web app communicates with a local Node.js service over HTTP and WebSocket. The service connects with public exchange APIs, normalizes candles, and keeps any authorized equity credentials. The web app manages charts, indicators, drawings, and user state.

### Data flow

1. The user selects an instrument and layout.
2. The web app requests history over HTTP, then subscribes to updates over the local WebSocket.
3. The service calls the appropriate adapter and returns normalized candles.
4. Charts receive candles, calculate indicators, and share the visible time range.
5. The web app stores configurations in IndexedDB. On reopening, it restores the configuration and loads market data.

## Proposed directory tree

~~~text
finchart/
  README.md
  AGENTS.md
  package.json
  pnpm-workspace.yaml
  pnpm-lock.yaml
  .gitignore
  .env.example
  apps/
    web/
      src/
        app/                 # Initialization and routing
        features/            # Workspace, categories, configurations
        components/          # Shared UI components
        services/            # HTTP and WebSocket clients
        main.tsx
      tests/
      vite.config.ts
    api/
      src/
        routes/              # HTTP and WebSocket
        providers/           # Binance, OKX, Bybit, SSI, DNSE
        services/           # History, streams, trading calendars
        config/             # Local configuration and credentials
        server.ts
      tests/
  packages/
    domain/
      src/                   # Shared types and rules
    chart-core/
      src/                   # Chart lifecycle and synchronization
    indicators/
      src/                   # Indicator library adapter
    drawings/
      src/                   # Drawings, hit testing, and interactions
    storage/
      src/                   # IndexedDB and schema migrations
  docs/                      # Plans and decisions
  tests/
    fixtures/                # Small, authorized sample datasets
    e2e/                     # UI test workflows
  .github/workflows/
    ci.yml                   # Checks on pushes and pull requests
~~~

Each package has a package.json, TypeScript configuration, and tests where needed. Browser packages must not import credential-bearing code or Node.js-only dependencies.

## Git conventions

Track plans, source code, lockfiles, and small authorized fixtures. Ignore .env files, node_modules, builds, logs, caches, and bulk price data. Keep browser profiles out of the repository.

Use a short branch per task, such as feat/chart-sync. Commit independently testable changes. Creating a remote or pushing requires an explicit user request.
