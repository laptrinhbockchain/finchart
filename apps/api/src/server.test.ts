import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import {
  MarketDataError,
  type Candle,
  type MarketId,
  type MarketInstrument,
  type Timeframe,
} from '@finchart/domain'
import { ProviderRegistry, type MarketDataProvider } from './provider.js'
import { createServer } from './server.js'

const btc: MarketId = { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' }
const okxBtc: MarketId = { venue: 'okx', marketType: 'spot', symbol: 'BTC-USDT' }
const bybitBtc: MarketId = { venue: 'bybit', marketType: 'spot', symbol: 'BTCUSDT' }
const candle: Candle = {
  time: 1_735_689_600,
  open: 100,
  high: 110,
  low: 90,
  close: 105,
  volume: 12,
  isClosed: true,
}

function instrument(id: MarketId): MarketInstrument {
  return {
    id,
    displayName: 'Bitcoin / Tether',
    capabilities: { timeframes: ['15m', '1h', '1D'], history: true, streaming: true },
  }
}

function mockProvider(overrides: Partial<MarketDataProvider> = {}, id = btc): MarketDataProvider & {
  emit: (value: Candle) => void
  emitError: (value: unknown) => void
  streamStarts: () => number
  streamStops: () => number
  historyCalls: () => number
} {
  let candleListener: (value: Candle) => void = () => {}
  let errorListener: (value: unknown) => void = () => {}
  let starts = 0
  let stops = 0
  let histories = 0
  return {
    id: id.venue,
    listMarkets: () => [instrument(id)],
    getHistory: async () => { histories += 1; return [candle] },
    subscribe: async (_request, onCandle, onError) => {
      starts += 1
      candleListener = onCandle
      errorListener = onError
      return () => { stops += 1 }
    },
    emit: (value) => candleListener(value),
    emitError: (value) => errorListener(value),
    streamStarts: () => starts,
    streamStops: () => stops,
    historyCalls: () => histories,
    ...overrides,
  }
}

const runningApps: ReturnType<typeof createServer>[] = []
const openSockets: WebSocket[] = []

async function listen(registry: ProviderRegistry): Promise<{ app: ReturnType<typeof createServer>; url: string }> {
  const app = createServer({ registry })
  runningApps.push(app)
  await app.listen({ host: '127.0.0.1', port: 0 })
  const address = app.server.address() as AddressInfo
  return { app, url: `ws://127.0.0.1:${address.port}/api/stream` }
}

async function connect(url: string): Promise<WebSocket> {
  const socket = new WebSocket(url)
  openSockets.push(socket)
  await once(socket, 'open')
  return socket
}

async function receive(socket: WebSocket): Promise<Record<string, unknown>> {
  const [data] = await once(socket, 'message')
  return JSON.parse(data.toString()) as Record<string, unknown>
}

async function receiveUntil(socket: WebSocket, type: string, subscriptionId: string): Promise<Record<string, unknown>> {
  while (true) {
    const message = await receive(socket)
    if (message.type === type && message.subscriptionId === subscriptionId) return message
  }
}

afterEach(async () => {
  for (const socket of openSockets.splice(0)) {
    if (socket.readyState === WebSocket.OPEN) socket.close()
  }
  await Promise.all(runningApps.splice(0).map((app) => app.close()))
})

describe('market data HTTP API', () => {
  it('exposes registered provider status without hiding discovery failures', async () => {
    const registry = new ProviderRegistry()
    registry.register(mockProvider({
      listMarkets: () => [],
      getStatus: () => ({ venue: 'binance', marketType: 'spot', status: 'error', message: 'Catalog unavailable.' }),
    }))
    const app = createServer({ registry })
    runningApps.push(app)

    const status = await app.inject('/api/status')
    expect(status.statusCode).toBe(200)
    expect(status.json()).toEqual([{ venue: 'binance', marketType: 'spot', status: 'error', message: 'Catalog unavailable.' }])
    expect((await app.inject('/api/markets?venue=binance')).json()).toEqual([])
  })

  it('returns provider markets with distinct venue identity and sorted history', async () => {
    const registry = new ProviderRegistry()
    registry.register(mockProvider({ getHistory: async () => [candle, { ...candle, time: candle.time - 60 }] }))
    registry.register(mockProvider({}, okxBtc))
    const app = createServer({ registry })
    runningApps.push(app)

    const markets = await app.inject('/api/markets')
    expect(markets.statusCode).toBe(200)
    expect(markets.json().map((market: MarketInstrument) => market.id.venue)).toEqual(['binance', 'okx'])

    const history = await app.inject(`/api/history?venue=binance&marketType=spot&symbol=BTCUSDT&timeframe=15m`)
    expect(history.statusCode).toBe(200)
    expect(history.json().map((item: Candle) => item.time)).toEqual([candle.time - 60, candle.time])
  })

  it('returns structured 4xx errors for invalid input and unknown instruments', async () => {
    const registry = new ProviderRegistry()
    registry.register(mockProvider())
    const app = createServer({ registry })
    runningApps.push(app)

    const invalidTimeframe = await app.inject('/api/history?venue=binance&marketType=spot&symbol=BTCUSDT&timeframe=2m')
    expect(invalidTimeframe.statusCode).toBe(400)
    expect(invalidTimeframe.json().error.code).toBe('invalid_request')

    const unknownMarket = await app.inject('/api/history?venue=okx&marketType=spot&symbol=BTC-USDT&timeframe=15m')
    expect(unknownMarket.statusCode).toBe(404)
    expect(unknownMarket.json().error.code).toBe('market_not_found')
  })

  it('keeps provider failures on the selected venue and sanitizes provider details', async () => {
    let selectedCalls = 0
    const selected = mockProvider({ getHistory: async () => { selectedCalls += 1; throw new Error('private token SECRET') } })
    const fallback = mockProvider({}, okxBtc)
    const registry = new ProviderRegistry()
    registry.register(selected)
    registry.register(fallback)
    const app = createServer({ registry })
    runningApps.push(app)

    const response = await app.inject('/api/history?venue=binance&marketType=spot&symbol=BTCUSDT&timeframe=15m')
    expect(response.statusCode).toBe(502)
    expect(response.json()).toEqual({ error: { code: 'provider_error', message: 'Market provider request failed.' } })
    expect(response.body).not.toContain('SECRET')
    expect(selectedCalls).toBe(1)
    expect(fallback.historyCalls()).toBe(0)
  })

  it('exposes OKX status and never routes an OKX history failure to Binance', async () => {
    let okxCalls = 0
    const selected = mockProvider({
      getHistory: async () => { okxCalls += 1; throw new MarketDataError('rate_limited', 'OKX detail', 429, 2000) },
      getStatus: () => ({ venue: 'okx', marketType: 'spot', status: 'available' }),
    }, okxBtc)
    const fallback = mockProvider({}, btc)
    const registry = new ProviderRegistry()
    registry.register(selected)
    registry.register(fallback)
    const app = createServer({ registry })
    runningApps.push(app)

    expect((await app.inject('/api/status')).json()).toEqual([
      { venue: 'okx', marketType: 'spot', status: 'available' },
      { venue: 'binance', marketType: 'spot', status: 'available' },
    ])
    const response = await app.inject('/api/history?venue=okx&marketType=spot&symbol=BTC-USDT&timeframe=15m')
    expect(response.statusCode).toBe(429)
    expect(response.json().error).toMatchObject({ code: 'rate_limited', retryAfterMs: 2000 })
    expect(okxCalls).toBe(1)
    expect(fallback.historyCalls()).toBe(0)
  })

  it('exposes Bybit status and never routes a Bybit history failure to Binance', async () => {
    let bybitCalls = 0
    const selected = mockProvider({
      getHistory: async () => { bybitCalls += 1; throw new MarketDataError('rate_limited', 'Bybit detail', 429) },
      getStatus: () => ({ venue: 'bybit', marketType: 'spot', status: 'available' }),
    }, bybitBtc)
    const fallback = mockProvider({}, btc)
    const registry = new ProviderRegistry()
    registry.register(selected)
    registry.register(fallback)
    const app = createServer({ registry })
    runningApps.push(app)

    expect((await app.inject('/api/status')).json()).toEqual([
      { venue: 'bybit', marketType: 'spot', status: 'available' },
      { venue: 'binance', marketType: 'spot', status: 'available' },
    ])
    const response = await app.inject('/api/history?venue=bybit&marketType=spot&symbol=BTCUSDT&timeframe=15m')
    expect(response.statusCode).toBe(429)
    expect(response.json().error.code).toBe('rate_limited')
    expect(bybitCalls).toBe(1)
    expect(fallback.historyCalls()).toBe(0)
  })

  it('aborts an in-flight provider request when the HTTP client disconnects', async () => {
    let started = () => {}
    let aborted = () => {}
    const didStart = new Promise<void>((resolve) => { started = resolve })
    const didAbort = new Promise<void>((resolve) => { aborted = resolve })
    const provider = mockProvider({
      getHistory: async (_request, signal) => {
        signal.addEventListener('abort', () => aborted(), { once: true })
        started()
        return await new Promise<Candle[]>(() => {})
      },
    })
    const registry = new ProviderRegistry()
    registry.register(provider)
    const app = createServer({ registry })
    runningApps.push(app)
    await app.listen({ host: '127.0.0.1', port: 0 })
    const address = app.server.address() as AddressInfo
    const controller = new AbortController()
    const response = fetch(`http://127.0.0.1:${address.port}/api/history?venue=binance&marketType=spot&symbol=BTCUSDT&timeframe=15m`, { signal: controller.signal }).catch(() => {})
    await didStart
    controller.abort()
    await didAbort
    await response
  })

  it('preserves rate-limit metadata and rejects disallowed browser origins', async () => {
    let rateLimitHookCalls = 0
    const provider = mockProvider({
      getHistory: async () => { throw new MarketDataError('rate_limited', 'token SECRET', 429, 5000) },
      onRateLimit: (_market, retryAfterMs) => { if (retryAfterMs === 5000) rateLimitHookCalls += 1 },
    })
    const registry = new ProviderRegistry()
    registry.register(provider)
    const app = createServer({ registry, allowedOrigins: ['http://localhost:5173'] })
    runningApps.push(app)

    const rateLimited = await app.inject('/api/history?venue=binance&marketType=spot&symbol=BTCUSDT&timeframe=15m')
    expect(rateLimited.statusCode).toBe(429)
    expect(rateLimited.json().error).toEqual({ code: 'rate_limited', message: 'Market provider rate limited this request.', retryAfterMs: 5000 })
    expect(rateLimitHookCalls).toBe(1)

    const forbidden = await app.inject({ method: 'GET', url: '/api/markets', headers: { origin: 'https://evil.example' } })
    expect(forbidden.statusCode).toBe(403)
    expect(forbidden.json().error.code).toBe('invalid_request')
  })
})

describe('market data WebSocket subscriptions', () => {
  it('shares one upstream stream, delivers to both clients, and releases after the last unsubscribe', async () => {
    const provider = mockProvider()
    const registry = new ProviderRegistry()
    registry.register(provider)
    const { url } = await listen(registry)
    const first = await connect(url)
    const second = await connect(url)
    const subscribe = (subscriptionId: string) => JSON.stringify({
      type: 'subscribe',
      subscriptionId,
      market: btc,
      timeframe: '15m' satisfies Timeframe,
    })
    first.send(subscribe('first'))
    second.send(subscribe('second'))
    await Promise.all([receiveUntil(first, 'subscribed', 'first'), receiveUntil(second, 'subscribed', 'second')])
    expect(provider.streamStarts()).toBe(1)

    provider.emit(candle)
    expect((await receiveUntil(first, 'candle', 'first')).candle).toEqual(candle)
    expect((await receiveUntil(second, 'candle', 'second')).candle).toEqual(candle)

    first.send(JSON.stringify({ type: 'unsubscribe', subscriptionId: 'first' }))
    await receiveUntil(first, 'unsubscribed', 'first')
    expect(provider.streamStops()).toBe(0)
    second.send(JSON.stringify({ type: 'unsubscribe', subscriptionId: 'second' }))
    await receiveUntil(second, 'unsubscribed', 'second')
    expect(provider.streamStops()).toBe(1)
  })

  it('discards late provider events after unsubscribe and rejects invalid subscriptions', async () => {
    const provider = mockProvider()
    const registry = new ProviderRegistry()
    registry.register(provider)
    const { url } = await listen(registry)
    const socket = await connect(url)
    socket.send(JSON.stringify({ type: 'subscribe', subscriptionId: 'one', market: btc, timeframe: '15m' }))
    await receiveUntil(socket, 'subscribed', 'one')
    socket.send(JSON.stringify({ type: 'unsubscribe', subscriptionId: 'one' }))
    await receiveUntil(socket, 'unsubscribed', 'one')
    provider.emit(candle)
    const noLateEvent = new Promise<boolean>((resolve) => {
      const listener = () => { resolve(false) }
      socket.once('message', listener)
      setTimeout(() => {
        socket.off('message', listener)
        resolve(true)
      }, 40)
    })
    expect(await noLateEvent).toBe(true)

    socket.send(JSON.stringify({ type: 'subscribe', subscriptionId: 'bad', market: okxBtc, timeframe: '15m' }))
    expect((await receiveUntil(socket, 'error', 'bad')).error).toMatchObject({ code: 'market_not_found' })
  })

  it('cancels a pending upstream start when the WebSocket disconnects', async () => {
    let started = () => {}
    let finishStart = () => {}
    let released = () => {}
    let wasAborted = false
    const didStart = new Promise<void>((resolve) => { started = resolve })
    const allowStartToFinish = new Promise<void>((resolve) => { finishStart = resolve })
    const didRelease = new Promise<void>((resolve) => { released = resolve })
    const provider = mockProvider({
      subscribe: async (_request, _onCandle, _onError, signal) => {
        signal.addEventListener('abort', () => { wasAborted = true }, { once: true })
        started()
        await allowStartToFinish
        return () => released()
      },
    })
    const registry = new ProviderRegistry()
    registry.register(provider)
    const { url } = await listen(registry)
    const socket = await connect(url)
    socket.send(JSON.stringify({ type: 'subscribe', subscriptionId: 'pending', market: btc, timeframe: '15m' }))
    await didStart
    socket.close()
    await once(socket, 'close')
    finishStart()
    await didRelease
    expect(wasAborted).toBe(true)
  })
})
