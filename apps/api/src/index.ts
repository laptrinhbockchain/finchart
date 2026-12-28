import { ProviderRegistry } from './provider.js'
import { startServer } from './server.js'

const registry = new ProviderRegistry()
const app = await startServer(registry)

const shutdown = async () => {
  await app.close()
  process.exit(0)
}

process.once('SIGINT', () => { void shutdown() })
process.once('SIGTERM', () => { void shutdown() })
