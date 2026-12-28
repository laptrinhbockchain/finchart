# Decisions and risks

## Agreed decisions

- A personal application with up to four charts for the same instrument.
- Crosshair and time-range synchronization, with optional drawing sharing.
- Binance, OKX, and Bybit Spot for crypto.
- Vietnamese equities update at the end of the day when the app opens, prioritizing a free API.
- Support 3D, 1W, 1M, and multiple saved chart configurations.

## Technical proposals to validate

- React, TypeScript, Vite, Node.js, Fastify, pnpm workspaces, and IndexedDB through Dexie.
- Fixed three-calendar-day windows, Monday-start weeks, and calendar months.
- Pin both chart library versions after compatibility testing.

## Risks

- OKX returned HTTP 403 from the research environment. Check the target environment and comply with access conditions.
- SSI or DNSE may require an account, data entitlement, or separate fees. Verify before considering automated updates complete.
- Manual drawing tools require additional development. Review licenses for each community indicator script.
- Time synchronization has library limits where candles are missing. Test loading additional data and displaying status.
