import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getBucketStart, MarketDataError, type Candle, type HistoryRequest, type MarketId } from '@finchart/domain'
import { WebSocketServer, type WebSocket } from 'ws'
import { BYBIT_BARS, BybitSpotProvider, normalizeBybitCandle } from './bybitSpot.js'

const market: MarketId = { venue: 'bybit', marketType: 'spot', symbol: 'BTCUSDT' }
const JAN_1_MS = 1_735_689_600_000
const historyRequest: HistoryRequest = { market, timeframe: '15m' }
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000
const fixtureDirectory = new URL('./fixtures/', import.meta.url)
const servers: WebSocketServer[] = []

async function readFixture(name: string): Promise<unknown> {
  return JSON.parse(await readFile(new URL(name, fixtureDirectory), 'utf8')) as unknown
}

function bybitCandle(timeMs: number, close = '105', confirm = true): unknown {
  return { start: timeMs, open: '100', high: '110', low: '90', close, volume: '12.5', turnover: '1312', confirm }
}

function bybitRow(timeMs: number, close = '105'): string[] {
  return [String(timeMs), '100', '110', '90', close, '12.5', '1312']
}

function jsonResponse(payload: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), { status, headers })
}

async function startServer(onConnection: (socket: WebSocket, index: number) => void): Promise<{ url: string }> {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 })
  servers.push(server)
  await once(server, 'listening')
  let connection = 0
  server.on('connection', (socket) => onConnection(socket, ++connection))
  const address = server.address() as AddressInfo
  return { url: `ws://127.0.0.1:${address.port}/ws` }
}

async function waitFor(predicate: () => boolean, timeoutMs = 5000): Promise<void> {
  const endAt = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() > endAt) throw new Error('Timed out waiting for Bybit stream fixture.')
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => {
    for (const client of server.clients) client.terminate()
    server.close(() => resolve())
  })))
})

describe('Bybit Spot discovery and candle normalization', () => {
  it('registers only Trading Spot instruments with native Bybit identity', async () => {
    const fixture = await readFixture('bybit-instruments.json')
    const fetchImpl = vi.fn(async () => jsonResponse(fixture))
    const provider = new BybitSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()

    expect(provider.listMarkets().map(({ id, displayName }) => [id.venue, id.marketType, id.symbol, displayName])).toEqual([
      ['bybit', 'spot', 'BTCUSDT', 'BTC/USDT'],
      ['bybit', 'spot', 'ETHUSDT', 'ETH/USDT'],
    ])
    expect(provider.getStatus().status).toBe('available')
    const url = new URL(String(fetchImpl.mock.calls[0]?.[0]))
    expect(url.pathname).toBe('/v5/market/instruments-info')
    expect(url.searchParams.get('category')).toBe('spot')
  })

  it('keeps discovery errors visible while leaving the provider registerable', async () => {
    const provider = new BybitSpotProvider({ fetchImpl: vi.fn(async () => jsonResponse({}, 403)) as typeof fetch })
    await provider.initialize()
    expect(provider.listMarkets()).toEqual([])
    expect(provider.getStatus()).toMatchObject({ venue: 'bybit', marketType: 'spot', status: 'error' })
  })

  it('maps shared timeframes to Bybit intervals', () => {
    expect(BYBIT_BARS).toEqual({ '15m': '15', '1h': '60', '4h': '240', '1D': 'D', '3D': 'D', '1W': 'W', '1M': 'M' })
  })

  it('normalizes base volume, UTC timestamps, and WebSocket confirmation flags', () => {
    expect(normalizeBybitCandle(bybitCandle(JAN_1_MS, '105', false))).toEqual({
      time: JAN_1_MS / 1000, open: 100, high: 110, low: 90, close: 105, volume: 12.5, isClosed: false,
    })
    expect(normalizeBybitCandle(bybitCandle(JAN_1_MS, '107', true))).toMatchObject({
      time: JAN_1_MS / 1000, close: 107, volume: 12.5, isClosed: true,
    })
    expect(getBucketStart('3D', JAN_1_MS / 1000)).toBe(JAN_1_MS / 1000)
  })

  it('rejects malformed candle values and invalid bounds', () => {
    expect(() => normalizeBybitCandle({ ...bybitCandle(JAN_1_MS), confirm: 'true' })).toThrow(MarketDataError)
    expect(() => normalizeBybitCandle(['bad', '100', '110', '90', '105', '1', '1'])).toThrow(MarketDataError)
    expect(() => normalizeBybitCandle({ ...bybitCandle(JAN_1_MS), high: '99' })).toThrow(MarketDataError)
  })

  it('aggregates daily history into the shared 3D anchor', async () => {
    const fixture = await readFixture('bybit-candles.json')
    const fetchImpl = vi.fn(async () => jsonResponse(fixture))
    const provider = new BybitSpotProvider({ fetchImpl: fetchImpl as typeof fetch, now: () => JAN_1_MS + 4 * 86_400_000 })
    const candles = await provider.getHistory({
      market, timeframe: '3D', from: JAN_1_MS / 1000, to: JAN_1_MS / 1000 + 2 * 86_400, limit: 5,
    }, new AbortController().signal)

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const url = new URL(String(fetchImpl.mock.calls[0]?.[0]))
    expect(url.searchParams.get('category')).toBe('spot')
    expect(url.searchParams.get('interval')).toBe('D')
    expect(candles).toEqual([{ time: JAN_1_MS / 1000, open: 92, high: 110, low: 90, close: 103, volume: 90, isClosed: true }])
  })
})

describe('Bybit Spot REST history', () => {
  it('paginates reverse-ordered 1000-row pages, removes overlaps, and returns bounded ascending candles', async () => {
    const firstPage = Array.from({ length: 1000 }, (_, index) => bybitRow(JAN_1_MS + (999 - index) * FIFTEEN_MINUTES_MS))
    const secondPage = [bybitRow(JAN_1_MS), bybitRow(JAN_1_MS - FIFTEEN_MINUTES_MS), bybitRow(JAN_1_MS - 2 * FIFTEEN_MINUTES_MS)]
    let page = 0
    const fetchImpl = vi.fn(async () => jsonResponse({ retCode: 0, retMsg: 'OK', result: { list: page++ === 0 ? firstPage : secondPage } }))
    const provider = new BybitSpotProvider({ fetchImpl: fetchImpl as typeof fetch, now: () => JAN_1_MS + 1001 * FIFTEEN_MINUTES_MS })
    const from = (JAN_1_MS - 2 * FIFTEEN_MINUTES_MS) / 1000
    const to = (JAN_1_MS + 999 * FIFTEEN_MINUTES_MS) / 1000
    const candles = await provider.getHistory({ ...historyRequest, from, to, limit: 1100 }, new AbortController().signal)

    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(candles).toHaveLength(1002)
    expect(candles[0]?.time).toBe(from)
    expect(candles.at(-1)?.time).toBe(to)
    expect(candles.every((candle, index) => index === 0 || candles[index - 1]!.time < candle.time)).toBe(true)
    for (const [input, init] of fetchImpl.mock.calls) {
      const url = new URL(String(input))
      expect(url.pathname).toBe('/v5/market/kline')
      expect(url.searchParams.get('category')).toBe('spot')
      expect(url.searchParams.get('limit')).toBe('1000')
      expect(init?.signal).toBeDefined()
    }
    expect(Number(new URL(String(fetchImpl.mock.calls[1]?.[0])).searchParams.get('end'))).toBeLessThan(JAN_1_MS)
  })

  it.each([
    [403, undefined, 'provider_error'],
    [429, undefined, 'rate_limited'],
  ] as const)('surfaces HTTP %s without retrying or changing venue', async (status, _header, code) => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, status))
    const provider = new BybitSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    await expect(provider.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('surfaces Bybit rate limit code with its reset delay', async () => {
    const now = JAN_1_MS
    const fetchImpl = vi.fn(async () => jsonResponse(
      { retCode: 10006, retMsg: 'Too many visits', result: {} }, 200,
      { 'x-bapi-limit-reset-timestamp': String(now + 2500) },
    ))
    const provider = new BybitSpotProvider({ fetchImpl: fetchImpl as typeof fetch, now: () => now })
    await expect(provider.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: 2500 })
  })

  it('rejects malformed JSON and candle responses as provider errors', async () => {
    const malformedJson = new BybitSpotProvider({ fetchImpl: vi.fn(async () => new Response('not-json')) as typeof fetch })
    await expect(malformedJson.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code: 'provider_error' })
    const malformedRows = new BybitSpotProvider({
      fetchImpl: vi.fn(async () => jsonResponse({ retCode: 0, retMsg: 'OK', result: { list: [['bad']] } })) as typeof fetch,
    })
    await expect(malformedRows.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code: 'provider_error' })
  })

  it('passes caller cancellation to REST requests', async () => {
    let fetchSignal: AbortSignal | null | undefined
    const fetchImpl = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      fetchSignal = init?.signal
      return new Promise<Response>(() => {})
    })
    const provider = new BybitSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    const controller = new AbortController()
    void provider.getHistory(historyRequest, controller.signal).catch(() => {})
    controller.abort()
    expect(fetchSignal).toBe(controller.signal)
  })
})

describe('Bybit Spot WebSocket streams and recovery', () => {
  it('sends JSON heartbeats and normalizes open and confirmed updates', async () => {
    let clientPingReplied = false
    const { url } = await startServer((socket) => {
      socket.on('message', (data) => {
        const message = JSON.parse(data.toString()) as Record<string, unknown>
        if (message.op === 'ping') {
          clientPingReplied = true
          socket.send(JSON.stringify({ success: true, ret_msg: 'pong', op: 'ping' }))
        }
      })
      setTimeout(() => socket.send(JSON.stringify({ topic: 'kline.15.BTCUSDT', data: [bybitCandle(JAN_1_MS, '105', false)] })), 5)
      setTimeout(() => socket.send(JSON.stringify({ topic: 'kline.15.BTCUSDT', data: [bybitCandle(JAN_1_MS, '107', true)] })), 15)
    })
    const provider = new BybitSpotProvider({ websocketUrl: url, heartbeatIntervalMs: 25, heartbeatTimeoutMs: 80 })
    const candles: Candle[] = []
    const controller = new AbortController()
    const stop = await provider.subscribe(historyRequest, (candle) => candles.push(candle), () => {}, controller.signal)
    await waitFor(() => candles.length === 2 && clientPingReplied)

    expect(candles.map(({ time, close, isClosed }) => ({ time, close, isClosed }))).toEqual([
      { time: JAN_1_MS / 1000, close: 105, isClosed: false },
      { time: JAN_1_MS / 1000, close: 107, isClosed: true },
    ])
    await stop()
  })

  it('aggregates daily stream updates into shared 3D candles', async () => {
    const fixture = await readFixture('bybit-candles.json')
    const fetchImpl = vi.fn(async () => jsonResponse(fixture))
    const { url } = await startServer((socket) => {
      setTimeout(() => socket.send(JSON.stringify({
        topic: 'kline.D.BTCUSDT', data: [bybitCandle(JAN_1_MS + 2 * 86_400_000, '103', true)],
      })), 5)
    })
    const provider = new BybitSpotProvider({
      websocketUrl: url, fetchImpl: fetchImpl as typeof fetch, now: () => JAN_1_MS + 2 * 86_400_000 + 43_200_000,
      heartbeatIntervalMs: 5000,
    })
    const candles: Candle[] = []
    const stop = await provider.subscribe({ market, timeframe: '3D' }, (candle) => candles.push(candle), () => {}, new AbortController().signal)
    await waitFor(() => candles.length === 1)

    expect(new URL(String(fetchImpl.mock.calls[0]?.[0])).searchParams.get('interval')).toBe('D')
    expect(candles[0]).toEqual({ time: JAN_1_MS / 1000, open: 92, high: 110, low: 90, close: 103, volume: 67.5, isClosed: false })
    await stop()
  })

  it('resubscribes, backfills, buffers updates, and merges duplicate timestamps after reconnect', async () => {
    const missingTime = JAN_1_MS / 1000 + 900
    const latestTime = JAN_1_MS / 1000 + 1800
    const { url } = await startServer((socket, index) => {
      if (index === 1) {
        socket.send(JSON.stringify({ topic: 'kline.15.BTCUSDT', data: [bybitCandle(JAN_1_MS, '105', true)] }))
        setTimeout(() => socket.close(), 10)
      } else {
        setTimeout(() => socket.send(JSON.stringify({ topic: 'kline.15.BTCUSDT', data: [bybitCandle(latestTime * 1000, '108', true)] })), 5)
      }
    })
    const fetchImpl = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
      return jsonResponse({ retCode: 0, retMsg: 'OK', result: { list: [bybitRow(latestTime * 1000, '108'), bybitRow(missingTime * 1000, '107')] } })
    })
    const provider = new BybitSpotProvider({
      websocketUrl: url, fetchImpl: fetchImpl as typeof fetch,
      now: () => JAN_1_MS + 4 * FIFTEEN_MINUTES_MS, heartbeatIntervalMs: 5000,
    })
    const candles: Candle[] = []
    const controller = new AbortController()
    const stop = await provider.subscribe(historyRequest, (candle) => candles.push(candle), () => {}, controller.signal)
    await waitFor(() => candles.some((candle) => candle.time === latestTime))
    const byTime = [...new Map(candles.map((candle) => [candle.time, candle])).values()].sort((left, right) => left.time - right.time)

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(byTime.map(({ time }) => time)).toEqual([JAN_1_MS / 1000, missingTime, latestTime])
    expect(provider.getStatus().status).toBe('available')
    await stop()
  })

  it('does not reconnect after a subscription is released', async () => {
    let connections = 0
    const { url } = await startServer(() => { connections += 1 })
    const provider = new BybitSpotProvider({ websocketUrl: url, heartbeatIntervalMs: 5000 })
    const controller = new AbortController()
    const stop = await provider.subscribe(historyRequest, () => {}, () => {}, controller.signal)
    await waitFor(() => connections === 1)
    const socket = [...servers.at(-1)!.clients][0]
    socket?.close()
    await waitFor(() => provider.getStatus().status === 'degraded')
    await stop()
    await new Promise((resolve) => setTimeout(resolve, 550))
    expect(connections).toBe(1)
  })
})
