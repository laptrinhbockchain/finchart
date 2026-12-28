# FinChart

## Financial charting project plan

A personal web application for analyzing crypto and Vietnamese equities, with up to four time-synchronized charts, indicators, drawing tools, and saved configurations.

The initial React and TypeScript frontend lives in [`apps/web`](apps/web) and is served and built with Vite.

## Development

Use Node.js 24 and npm from the repository root.

```sh
npm install
npm run dev
npm run build
npm test
npm run test:e2e
npm run typecheck
```

The development command starts the frontend locally. Install the Chromium browser used by Playwright with `npx playwright install chromium`. The build, unit test, browser test, and TypeScript check commands verify the web workspace.

## Reading order

1. [Scope](docs/01-scope.md)
2. [Architecture and Git structure](docs/02-architecture.md)
3. [Modules and technologies](docs/03-modules.md)
4. [Market data](docs/04-market-data.md)
5. [Charts, synchronization, and drawings](docs/05-charts.md)
6. [Storage and configurations](docs/06-storage.md)
7. [Testing](docs/07-testing.md)
8. [Implementation roadmap](docs/08-roadmap.md)
9. [Vibe coding guide](docs/09-vibe-coding.md)
10. [Decisions and risks](docs/10-decisions-and-risks.md)

Read [AGENTS.md](AGENTS.md) before each working session. The [master plan](docs/00-master-plan.md) provides the full overview.
