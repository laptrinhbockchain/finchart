import { ProviderRegistry } from './provider.js'
import { startServer } from './server.js'
import { BinanceSpotProvider } from './providers/binanceSpot.js'
import { OkxSpotProvider } from './providers/okxSpot.js'

const registry = new ProviderRegistry()
const binance = new BinanceSpotProvider()
await binance.initialize()
registry.register(binance)
const okx = new OkxSpotProvider()
await okx.initialize()
registry.register(okx)
const app = await startServer(registry)

const shutdown = async () => {
  await app.close()
  process.exit(0)
}

process.once('SIGINT', () => { void shutdown() })
process.once('SIGTERM', () => { void shutdown() })
