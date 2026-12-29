import { ProviderRegistry } from './provider.js'
import { startServer } from './server.js'
import { BinanceSpotProvider } from './providers/binanceSpot.js'
import { OkxSpotProvider } from './providers/okxSpot.js'
import { BybitSpotProvider } from './providers/bybitSpot.js'
import { SsiEquityProvider } from './providers/ssiEquity.js'

const registry = new ProviderRegistry()
const binance = new BinanceSpotProvider()
await binance.initialize()
registry.register(binance)
const okx = new OkxSpotProvider()
await okx.initialize()
registry.register(okx)
const bybit = new BybitSpotProvider()
await bybit.initialize()
registry.register(bybit)
const ssi = new SsiEquityProvider({
  apiKey: process.env.SSI_API_KEY,
  apiSecret: process.env.SSI_API_SECRET,
  entitlementVerified: process.env.SSI_EQUITY_ENTITLEMENT_VERIFIED === 'true',
  usageRightsVerified: process.env.SSI_EQUITY_USAGE_RIGHTS_VERIFIED === 'true',
  verifiedBoards: process.env.SSI_EQUITY_VERIFIED_BOARDS?.split(',').map((board) => board.trim()).filter(Boolean),
  adjustmentConvention: process.env.SSI_EQUITY_ADJUSTMENT_CONVENTION === 'raw' || process.env.SSI_EQUITY_ADJUSTMENT_CONVENTION === 'adjusted'
    ? process.env.SSI_EQUITY_ADJUSTMENT_CONVENTION
    : undefined,
})
await ssi.initialize()
registry.register(ssi)
const app = await startServer(registry)

const shutdown = async () => {
  await app.close()
  process.exit(0)
}

process.once('SIGINT', () => { void shutdown() })
process.once('SIGTERM', () => { void shutdown() })
