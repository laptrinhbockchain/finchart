# FinChart

## Financial charting project plan

A personal web application for analyzing crypto and Vietnamese equities, with up to four time-synchronized charts, indicators, drawing tools, and saved configurations.

The initial React and TypeScript frontend lives in [`apps/web`](apps/web) and is served and built with Vite.

## Development

Use Node.js 24 and npm from the repository root.

```sh
nvm use 24
npm install
npm run dev
npm run dev:api
npm run build
npm test
npm run test:e2e
npm run typecheck
npm run verify
```

`npm run dev` starts the frontend at `http://localhost:5173`. In a second terminal, `npm run dev:api` starts the local market service at `http://127.0.0.1:3001`. The API uses public Spot endpoints for Binance, OKX, and Bybit. SSI equity access remains blocked until the configured account entitlement, usage rights, board coverage, and price adjustment convention are verified.

For local SSI configuration, copy `.env.example` to the ignored `.env` file, edit it with authorized credentials and verified qualification values, then load those variables in the API terminal before starting it:

```sh
set -a
. ./.env
set +a
npm run dev:api
```

Never commit `.env`. The web app does not store or export provider credentials. Install a Playwright browser once with `npx playwright install chromium`; CI/browser checks in this workspace can also use the installed Chrome channel with `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e`. `npm run verify` runs unit, type, build, and browser checks in order.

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
