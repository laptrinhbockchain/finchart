import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getBucketStart, MarketDataError, type Candle, type HistoryRequest, type MarketId } from '@finchart/domain'
import { WebSocketServer, type WebSocket } from 'ws'
import { OKX_BARS, OkxSpotProvider, normalizeOkxCandle } from './okxSpot.js'

const market: MarketId = { venue: 'okx', marketType: 'spot', symbol: 'BTC-USDT' }
const JAN_1_MS = 1_735_689_600_000
const historyRequest: HistoryRequest = { market, timeframe: '15m' }
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000
const fixtureDirectory = new URL('./fixtures/', import.meta.url)
const servers: WebSocketServer[] = []

async function readFixture(name: string): Promise<unknown> {
  return JSON.parse(await readFile(new URL(name, fixtureDirectory), 'utf8')) as unknown
}

function okxCandle(timeMs: number, close = '105', confirm = '1'): unknown[] {
  return [String(timeMs), '100', '110', '90', close, '12.5', '1312', '1300', confirm]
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
    if (Date.now() > endAt) throw new Error('Timed out waiting for OKX stream fixture.')
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => {
    for (const client of server.clients) client.terminate()
    server.close(() => resolve())
  })))
})

describe('OKX Spot discovery and candle normalization', () => {
  it('registers only live Spot instruments with native OKX identity', async () => {
    const fixture = await readFixture('okx-instruments.json')
    const fetchImpl = vi.fn(async () => jsonResponse(fixture))
    const provider = new OkxSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()

    expect(provider.listMarkets().map(({ id, displayName }) => [id.venue, id.marketType, id.symbol, displayName])).toEqual([
      ['okx', 'spot', 'BTC-USDT', 'BTC/USDT'],
      ['okx', 'spot', 'ETH-USDT', 'ETH/USDT'],
    ])
    expect(provider.getStatus().status).toBe('available')
    expect(String(fetchImpl.mock.calls[0]?.[0])).toContain('/api/v5/public/instruments?instType=SPOT')
  })

  it('keeps discovery errors visible while leaving the provider registerable', async () => {
    const provider = new OkxSpotProvider({ fetchImpl: vi.fn(async () => jsonResponse({}, 403)) as typeof fetch })
    await provider.initialize()
    expect(provider.listMarkets()).toEqual([])
    expect(provider.getStatus()).toMatchObject({ venue: 'okx', marketType: 'spot', status: 'error' })
  })

  it('maps supported timeframes to OKX UTC bars where provided', () => {
    expect(OKX_BARS).toEqual({ '15m': '15m', '1h': '1H', '4h': '4H', '1D': '1Dutc', '3D': '3Dutc', '1W': '1Wutc', '1M': '1Mutc' })
  })

  it('normalizes base-currency volume, confirm state, and UTC timestamp', () => {
    const open = normalizeOkxCandle(okxCandle(JAN_1_MS, '105', '0'))
    const closed = normalizeOkxCandle(okxCandle(JAN_1_MS, '107', '1'))
    expect(open).toEqual({ time: JAN_1_MS / 1000, open: 100, high: 110, low: 90, close: 105, volume: 12.5, isClosed: false })
    expect(closed).toMatchObject({ time: JAN_1_MS / 1000, close: 107, volume: 12.5, isClosed: true })
    expect(getBucketStart('3D', JAN_1_MS / 1000)).toBe(JAN_1_MS / 1000)
  })

  it('rejects malformed confirmation, values, and invalid candle bounds', () => {
    expect(() => normalizeOkxCandle(okxCandle(JAN_1_MS, '105', '2'))).toThrow(MarketDataError)
    expect(() => normalizeOkxCandle(['bad', '100', '110', '90', '105', '1', '1', '1', '1'])).toThrow(MarketDataError)
    expect(() => normalizeOkxCandle(['1735689600000', '100', '99', '90', '105', '1', '1', '1', '1'])).toThrow(MarketDataError)
  })

  it('aggregates OKX native 3D rows when they miss the shared January 1 anchor', async () => {
    const dailyFixture = await readFixture('okx-candles.json') as { data: unknown[] }
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.searchParams.get('bar') === '3Dutc') return jsonResponse({ code: '0', msg: '', data: [okxCandle(JAN_1_MS + 86_400_000, '100')] })
      return jsonResponse(dailyFixture)
    })
    const provider = new OkxSpotProvider({ fetchImpl: fetchImpl as typeof fetch, now: () => JAN_1_MS + 3 * 86_400_000 })
    const candles = await provider.getHistory({ market, timeframe: '3D', from: JAN_1_MS / 1000, to: JAN_1_MS / 1000 + 2 * 86_400, limit: 5 }, new AbortController().signal)

    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(candles).toEqual([{ time: JAN_1_MS / 1000, open: 92, high: 112, low: 90, close: 109, volume: 111.5, isClosed: true }])
  })
})

describe('OKX Spot REST history', () => {
  it('paginates newest-first 300-row pages, deduplicates overlap, and returns bounded ascending candles', async () => {
    const firstPage = Array.from({ length: 300 }, (_, index) => okxCandle(JAN_1_MS + (299 - index) * FIFTEEN_MINUTES_MS))
    const secondPage = [okxCandle(JAN_1_MS), okxCandle(JAN_1_MS - FIFTEEN_MINUTES_MS), okxCandle(JAN_1_MS - 2 * FIFTEEN_MINUTES_MS)]
    let page = 0
    const fetchImpl = vi.fn(async () => jsonResponse({ code: '0', msg: '', data: page++ === 0 ? firstPage : secondPage }))
    const provider = new OkxSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    const from = (JAN_1_MS - 2 * FIFTEEN_MINUTES_MS) / 1000
    const to = (JAN_1_MS + 299 * FIFTEEN_MINUTES_MS) / 1000
    const candles = await provider.getHistory({ ...historyRequest, from, to, limit: 1000 }, new AbortController().signal)

    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(candles).toHaveLength(302)
    expect(candles[0]?.time).toBe(from)
    expect(candles.at(-1)?.time).toBe(to)
    expect(candles.every((candle, index) => index === 0 || candles[index - 1]!.time < candle.time)).toBe(true)
    for (const [input, init] of fetchImpl.mock.calls) {
      const url = new URL(String(input))
      expect(url.pathname).toBe('/api/v5/market/history-candles')
      expect(url.searchParams.get('limit')).toBe('300')
      expect(init?.signal).toBeDefined()
    }
    expect(Number(new URL(String(fetchImpl.mock.calls[1]?.[0])).searchParams.get('after'))).toBeLessThan(JAN_1_MS)
  })

  it.each([
    [403, undefined, 'provider_error'],
    [418, '8', 'rate_limited'],
    [429, '2', 'rate_limited'],
  ] as const)('surfaces HTTP %s without retrying or changing venue', async (status, retryAfter, code) => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, status, retryAfter ? { 'retry-after': retryAfter } : undefined))
    const provider = new OkxSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    await expect(provider.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    if (retryAfter) {
      await expect(provider.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ retryAfterMs: Number(retryAfter) * 1000 })
    }
  })

  it.each(['50011', '50001'])('surfaces OKX application error code %s safely', async (code) => {
    const fetchImpl = vi.fn(async () => jsonResponse({ code, msg: 'private provider detail', data: [] }))
    const provider = new OkxSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    await expect(provider.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({
      code: code === '50011' ? 'rate_limited' : 'provider_error',
    })
  })

  it('rejects malformed JSON and candle rows as provider errors', async () => {
    const malformedJson = new OkxSpotProvider({ fetchImpl: vi.fn(async () => new Response('not-json')) as typeof fetch })
    await expect(malformedJson.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code: 'provider_error' })
    const malformedRows = new OkxSpotProvider({
      fetchImpl: vi.fn(async () => jsonResponse({ code: '0', msg: '', data: [['bad']] })) as typeof fetch,
    })
    await expect(malformedRows.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code: 'provider_error' })
  })

  it('passes caller cancellation to REST requests', async () => {
    let fetchSignal: AbortSignal | null | undefined
    const fetchImpl = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      fetchSignal = init?.signal
      return new Promise<Response>(() => {})
    })
    const provider = new OkxSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    const controller = new AbortController()
    void provider.getHistory(historyRequest, controller.signal).catch(() => {})
    controller.abort()
    expect(fetchSignal).toBe(controller.signal)
  })
})

describe('OKX Spot WebSocket streams and recovery', () => {
  it('responds to server ping, sends a heartbeat during silence, and normalizes open and confirmed updates', async () => {
    let serverPingReplied = false
    let clientPingReplied = false
    const { url } = await startServer((socket) => {
      socket.on('message', (data) => {
        const message = data.toString()
        if (message === 'ping') {
          clientPingReplied = true
          socket.send('pong')
        }
        if (message === 'pong') serverPingReplied = true
      })
      socket.send('ping')
      setTimeout(() => socket.send(JSON.stringify({ arg: { channel: 'candle15m', instId: 'BTC-USDT' }, data: [okxCandle(JAN_1_MS, '105', '0')] })), 5)
      setTimeout(() => socket.send(JSON.stringify({ arg: { channel: 'candle15m', instId: 'BTC-USDT' }, data: [okxCandle(JAN_1_MS, '107', '1')] })), 15)
    })
    const provider = new OkxSpotProvider({ websocketUrl: url, heartbeatIntervalMs: 25, heartbeatTimeoutMs: 80 })
    const candles: Candle[] = []
    const controller = new AbortController()
    const stop = await provider.subscribe(historyRequest, (candle) => candles.push(candle), () => {}, controller.signal)
    await waitFor(() => candles.length === 2 && clientPingReplied && serverPingReplied)

    expect(candles.map(({ time, close, isClosed }) => ({ time, close, isClosed }))).toEqual([
      { time: JAN_1_MS / 1000, close: 105, isClosed: false },
      { time: JAN_1_MS / 1000, close: 107, isClosed: true },
    ])
    await stop()
  })

  it('reconnects, backfills missing candles, buffers live updates, and merges duplicate timestamps', async () => {
    const missingTime = JAN_1_MS / 1000 + 900
    const latestTime = JAN_1_MS / 1000 + 1800
    const { url } = await startServer((socket, index) => {
      if (index === 1) {
        socket.send(JSON.stringify({ arg: { channel: 'candle15m', instId: 'BTC-USDT' }, data: [okxCandle(JAN_1_MS, '105', '1')] }))
        setTimeout(() => socket.close(), 10)
      } else {
        setTimeout(() => socket.send(JSON.stringify({ arg: { channel: 'candle15m', instId: 'BTC-USDT' }, data: [okxCandle(latestTime * 1000, '108', '1')] })), 5)
      }
    })
    const fetchImpl = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
      return jsonResponse({ code: '0', msg: '', data: [okxCandle(latestTime * 1000, '108', '1'), okxCandle(missingTime * 1000, '107', '1')] })
    })
    const provider = new OkxSpotProvider({
      websocketUrl: url,
      fetchImpl: fetchImpl as typeof fetch,
      now: () => JAN_1_MS + 4 * FIFTEEN_MINUTES_MS,
      heartbeatIntervalMs: 5000,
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
    const provider = new OkxSpotProvider({ websocketUrl: url, heartbeatIntervalMs: 5000 })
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
