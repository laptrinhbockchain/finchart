import Fastify, { type FastifyInstance } from 'fastify'
import websocket from '@fastify/websocket'
import type { RawData } from 'ws'
import {
  isTimeframe,
  MarketDataError,
  type Candle,
  type HistoryRequest,
  type MarketId,
  type MarketDataErrorCode,
  type PublicMarketDataError,
} from '@finchart/domain'
import { ProviderRegistry, SubscriptionBroker, type MarketDataProvider } from './provider.js'

type ServerOptions = {
  registry: ProviderRegistry
  allowedOrigins?: string[]
}

type MarketQuery = { venue?: string; marketType?: MarketId['marketType']; query?: string }
type HistoryQuery = {
  venue: string
  marketType: MarketId['marketType']
  symbol: string
  timeframe: string
  from?: number
  to?: number
  limit?: number
}

const messageByCode: Record<MarketDataErrorCode, string> = {
  invalid_request: 'Invalid market data request.',
  market_not_found: 'Market was not found.',
  unsupported_timeframe: 'Timeframe is not supported by this provider.',
  provider_error: 'Market provider request failed.',
  rate_limited: 'Market provider rate limited this request.',
  internal_error: 'Internal server error.',
}

function safeError(error: unknown): { statusCode: number; payload: { error: PublicMarketDataError['error'] } } {
  const known = error instanceof MarketDataError
    ? error
    : new MarketDataError('provider_error', messageByCode.provider_error, 502)
  const code = known.code
  const errorBody: PublicMarketDataError['error'] = { code, message: messageByCode[code] }
  if (code === 'rate_limited' && known.retryAfterMs !== undefined) errorBody.retryAfterMs = known.retryAfterMs
  return { statusCode: known.statusCode, payload: { error: errorBody } }
}

function reportProviderRateLimit(provider: MarketDataProvider, market: MarketId, error: unknown): void {
  if (error instanceof MarketDataError && error.code === 'rate_limited') {
    provider.onRateLimit?.(market, error.retryAfterMs)
  }
}

function isCandle(value: unknown): value is Candle {
  if (!value || typeof value !== 'object') return false
  const candle = value as Record<string, unknown>
  const numbers = ['time', 'open', 'high', 'low', 'close', 'volume']
  if (!numbers.every((key) => typeof candle[key] === 'number' && Number.isFinite(candle[key]))) return false
  return (candle.time as number) >= 0
    && (candle.volume as number) >= 0
    && (candle.high as number) >= Math.max(candle.open as number, candle.close as number, candle.low as number)
    && (candle.low as number) <= Math.min(candle.open as number, candle.close as number)
    && typeof candle.isClosed === 'boolean'
}

function marketFrom(input: { venue: string; marketType: MarketId['marketType']; symbol: string }): MarketId {
  return { venue: input.venue, marketType: input.marketType, symbol: input.symbol }
}

export function createServer({ registry, allowedOrigins }: ServerOptions): FastifyInstance {
  const app = Fastify({ logger: false })
  const broker = new SubscriptionBroker(registry)
  const origins = new Set(allowedOrigins ?? ['http://localhost:5173', 'http://127.0.0.1:5173'])

  app.setErrorHandler((error, _request, reply) => {
    const hasValidation = typeof error === 'object' && error !== null
      && 'validation' in error && Array.isArray(error.validation)
    const normalized = hasValidation
      ? new MarketDataError('invalid_request', '', 400)
      : error
    const { statusCode, payload } = safeError(normalized)
    return reply.code(statusCode).send(payload)
  })

  app.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin
    if (!origin) return
    if (!origins.has(origin)) {
      const { statusCode, payload } = safeError(new MarketDataError('invalid_request', '', 403))
      return reply.code(statusCode).send(payload)
    }
    reply.header('access-control-allow-origin', origin)
    reply.header('vary', 'Origin')
  })

  app.register(websocket)

  app.get<{ Querystring: MarketQuery }>('/api/markets', {
    schema: {
      querystring: {
        type: 'object',
        additionalProperties: false,
        properties: {
          venue: { type: 'string', minLength: 1 },
          marketType: { type: 'string', enum: ['spot', 'equity'] },
          query: { type: 'string' },
        },
      },
    },
  }, async (request) => registry.listMarkets(request.query))

  app.get('/api/status', async () => registry.listSources())

  app.get<{ Querystring: HistoryQuery }>('/api/history', {
    schema: {
      querystring: {
        type: 'object',
        required: ['venue', 'marketType', 'symbol', 'timeframe'],
        additionalProperties: false,
        properties: {
          venue: { type: 'string', minLength: 1 },
          marketType: { type: 'string', enum: ['spot', 'equity'] },
          symbol: { type: 'string', minLength: 1 },
          timeframe: { type: 'string', enum: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'] },
          from: { type: 'integer', minimum: 0 },
          to: { type: 'integer', minimum: 0 },
          limit: { type: 'integer', minimum: 1, maximum: 1000 },
        },
      },
    },
  }, async (request, reply) => {
    const query = request.query
    if (query.from !== undefined && query.to !== undefined && query.from > query.to) {
      const { statusCode, payload } = safeError(new MarketDataError('invalid_request', '', 400))
      return reply.code(statusCode).send(payload)
    }
    const market = marketFrom(query)
    const timeframe = query.timeframe
    if (!isTimeframe(timeframe)) {
      const { statusCode, payload } = safeError(new MarketDataError('unsupported_timeframe', '', 400))
      return reply.code(statusCode).send(payload)
    }
    let registered: ReturnType<ProviderRegistry['resolve']>
    try {
      registered = registry.resolve(market, timeframe, 'history')
    } catch (error) {
      const { statusCode, payload } = safeError(error)
      return reply.code(statusCode).send(payload)
    }

    const controller = new AbortController()
    request.raw.once('aborted', () => controller.abort())
    reply.raw.once('close', () => {
      if (!reply.raw.writableFinished) controller.abort()
    })
    const historyRequest: HistoryRequest = { market, timeframe, from: query.from, to: query.to, limit: query.limit }
    try {
      const candles = await registered.provider.getHistory(historyRequest, controller.signal)
      if (controller.signal.aborted || reply.raw.destroyed) return
      if (!Array.isArray(candles) || !candles.every(isCandle)) {
        throw new MarketDataError('provider_error', '', 502)
      }
      return [...candles].sort((left, right) => left.time - right.time)
    } catch (error) {
      reportProviderRateLimit(registered.provider, market, error)
      if (controller.signal.aborted || reply.raw.destroyed) return
      const { statusCode, payload } = safeError(error)
      return reply.code(statusCode).send(payload)
    }
  })

  let clientId = 0
  app.register(async (websocketApp) => {
    websocketApp.get('/api/stream', { websocket: true }, (socket) => {
      const clientPrefix = `client-${++clientId}`
      const active = new Map<string, { stop?: () => Promise<void>; cancelled: boolean }>()
      let closed = false

      const send = (message: unknown) => {
        if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message))
      }
      const sendError = (error: unknown, subscriptionId?: string) => {
        const { payload } = safeError(error)
        send({ type: 'error', ...(subscriptionId ? { subscriptionId } : {}), error: payload.error })
      }
      const unsubscribe = async (subscriptionId: string) => {
        const state = active.get(subscriptionId)
        if (!state) return false
        state.cancelled = true
        active.delete(subscriptionId)
        await state.stop?.()
        return true
      }
      const cleanup = async () => {
        if (closed) return
        closed = true
        await Promise.all([...active.keys()].map((subscriptionId) => unsubscribe(subscriptionId)))
      }

      socket.on('message', (raw: RawData) => {
        void (async () => {
          let message: unknown
          try {
            message = JSON.parse(raw.toString())
          } catch {
            sendError(new MarketDataError('invalid_request', '', 400))
            return
          }
          if (!message || typeof message !== 'object') {
            sendError(new MarketDataError('invalid_request', '', 400))
            return
          }
          const input = message as Record<string, unknown>
          if (typeof input.subscriptionId !== 'string' || input.subscriptionId.length < 1 || input.subscriptionId.length > 100) {
            sendError(new MarketDataError('invalid_request', '', 400))
            return
          }
          const subscriptionId = input.subscriptionId
          if (input.type === 'unsubscribe') {
            if (await unsubscribe(subscriptionId)) send({ type: 'unsubscribed', subscriptionId })
            else sendError(new MarketDataError('invalid_request', '', 400), subscriptionId)
            return
          }
          if (input.type !== 'subscribe' || active.has(subscriptionId)) {
            sendError(new MarketDataError('invalid_request', '', 400), subscriptionId)
            return
          }
          const market = input.market as Partial<MarketId> | null
          if (!market || typeof market.venue !== 'string' || market.venue.length < 1
            || typeof market.symbol !== 'string' || market.symbol.length < 1
            || (market.marketType !== 'spot' && market.marketType !== 'equity') || !isTimeframe(input.timeframe)) {
            sendError(new MarketDataError('invalid_request', '', 400), subscriptionId)
            return
          }
          const state = { cancelled: false as boolean, stop: undefined as (() => Promise<void>) | undefined }
          active.set(subscriptionId, state)
          try {
            const stop = await broker.subscribe(`${clientPrefix}:${subscriptionId}`, {
              market: market as MarketId,
              timeframe: input.timeframe,
            }, (candle) => {
              if (!state.cancelled) send({ type: 'candle', subscriptionId, market, timeframe: input.timeframe, candle })
            }, (error) => {
              if (!state.cancelled) {
                reportProviderRateLimit(registry.resolve(market as MarketId, input.timeframe as HistoryRequest['timeframe'], 'streaming').provider, market as MarketId, error)
                sendError(error, subscriptionId)
              }
            })
            if (state.cancelled || closed || socket.readyState !== socket.OPEN) await stop()
            else {
              state.stop = stop
              send({ type: 'subscribed', subscriptionId })
            }
          } catch (error) {
            active.delete(subscriptionId)
            if (!state.cancelled) sendError(error, subscriptionId)
          }
        })()
      })
      socket.once('close', () => { void cleanup() })
      socket.once('error', () => { void cleanup() })
    })
  })

  app.addHook('onClose', async () => {
    await broker.close()
    await registry.close()
  })
  return app
}

export async function startServer(registry: ProviderRegistry): Promise<FastifyInstance> {
  const allowedOrigins = process.env.FINCHART_ALLOWED_ORIGINS
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  const app = createServer({ registry, allowedOrigins })
  await app.listen({ host: process.env.HOST || '127.0.0.1', port: Number(process.env.PORT || 3001) })
  return app
}
