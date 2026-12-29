# Release quality record

## Reproducible local setup

Use Node.js 24 and npm from the repository root. Install dependencies with `npm ci`, then install a Playwright browser once using `npx playwright install chromium`. Run the frontend with `npm run dev`; it listens on `http://localhost:5173`. Run `npm run dev:api` in a second terminal for market endpoints at `http://127.0.0.1:3001`.

The API reads SSI variables from its process environment. Copy `.env.example` to ignored `.env`, set values only after account qualification and usage rights are verified, then run `set -a; . ./.env; set +a; npm run dev:api`. No secret values belong in the repository. The UI stores no provider credentials and the backup exporter allowlists only local settings stores.

## Verification commands

```sh
nvm use 24
npm ci
npm test
npm run typecheck
npm run build
PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
npm run verify
```

`npm run verify` runs unit tests, TypeScript checks, a production build, and configured browser tests in sequence. The `PLAYWRIGHT_CHANNEL=chrome` setting uses the installed Google Chrome in this environment; without it Playwright uses its installed Chromium browser.

## Measured environment and performance

Recorded 2026-12-29 on Linux Ubuntu 22.04 host, Node.js 24.24.0, npm 11.21.3, Google Chrome 159.0.8154.112, 20 reported logical CPUs and 31 GiB RAM. One Playwright cold-page smoke measured 184 ms until four chart panels and the first chart canvas were visible. The deterministic fixture has 160 slots per timeframe with one intentional gap, so the four initial charts render 636 candles total (159 each). This is a single local measurement, not a cross-machine performance budget.

The production build succeeded. Vite reported a 634.11 kB minified main JavaScript chunk (201.47 kB gzip), above its 500 kB warning threshold. Indicator modules remain separate chunks. This is the known bundle-size limitation.

## Live smoke and limits

On 2026-12-29 the local API initialized public Binance, OKX, and Bybit Spot discovery as available. A real REST request for BTC/USDT daily history returned HTTP 200 and two ascending candles from each venue. This smoke did not test live WebSocket interruption/recovery.

SSI live equity access is blocked: no authorized account credentials, entitlement, usage-rights confirmation, verified board coverage, or confirmed adjustment convention were supplied. The provider remains fail-closed. Its fixture tests do not prove live HOSE, HNX, or UPCoM coverage.

All automatic checks use deterministic fixtures or controlled local services. Provider rate limits, network conditions, and data coverage can change after this dated smoke. See [the acceptance evidence map](07-testing.md#acceptance-evidence-map) for per-ID test coverage and limits.
