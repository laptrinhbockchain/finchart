import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getBucketStart, MarketDataError, type Candle, type HistoryRequest, type MarketId } from '@finchart/domain'
import { WebSocketServer, type WebSocket } from 'ws'
import {
  BinanceSpotProvider,
  BINANCE_INTERVALS,
  normalizeBinanceRestKline,
  normalizeBinanceStreamKline,
} from './binanceSpot.js'

const market: MarketId = { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' }
const ANCHOR_MS = 1_735_689_600_000
const INTERVAL_MS = 15 * 60 * 1000
const TIME = ANCHOR_MS / 1000
const historyRequest: HistoryRequest = { market, timeframe: '15m' }
const fixtureDirectory = new URL('./fixtures/', import.meta.url)
const servers: WebSocketServer[] = []

async function readFixture(name: string): Promise<unknown> {
  return JSON.parse(await readFile(new URL(name, fixtureDirectory), 'utf8')) as unknown
}

function kline(timeMs: number, closed = true): unknown[] {
  return [timeMs, '100', '110', '90', '105', '12.5', timeMs + INTERVAL_MS - 1, '1312', 12, '6', '600', '0']
}

function socketKline(timeMs: number, close: string, closed: boolean): object {
  return {
    e: 'kline',
    s: 'BTCUSDT',
    k: { t: timeMs, o: '100', h: '110', l: '90', c: close, v: '12.5', x: closed },
  }
}

async function startServer(onConnection: (socket: WebSocket, index: number) => void): Promise<{ url: string; server: WebSocketServer }> {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 })
  servers.push(server)
  await once(server, 'listening')
  let connection = 0
  server.on('connection', (socket) => onConnection(socket, ++connection))
  const address = server.address() as AddressInfo
  return { url: `ws://127.0.0.1:${address.port}/ws`, server }
}

async function waitFor(predicate: () => boolean, timeoutMs = 5000): Promise<void> {
  const endAt = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() > endAt) throw new Error('Timed out waiting for Binance stream fixture.')
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => {
    for (const client of server.clients) client.terminate()
    server.close(() => resolve())
  })))
})

describe('Binance Spot instrument and candle normalization', () => {
  it('registers only active Spot instruments with native Binance identity', async () => {
    const exchangeInfo = await readFixture('exchangeInfo.json')
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(exchangeInfo), { status: 200 }))
    const provider = new BinanceSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()

    expect(provider.listMarkets().map(({ id, displayName }) => [id.venue, id.marketType, id.symbol, displayName])).toEqual([
      ['binance', 'spot', 'BTCUSDT', 'BTC/USDT'],
      ['binance', 'spot', 'ETHUSDT', 'ETH/USDT'],
    ])
    expect(provider.getStatus().status).toBe('available')
  })

  it('keeps source discovery errors visible while leaving the API provider registerable', async () => {
    const provider = new BinanceSpotProvider({ fetchImpl: vi.fn(async () => new Response('', { status: 403 })) as typeof fetch })
    await provider.initialize()
    expect(provider.listMarkets()).toEqual([])
    expect(provider.getStatus()).toMatchObject({ venue: 'binance', status: 'error' })
  })

  it('normalizes OHLCV, volume, close state, and the shared UTC 3D anchor', async () => {
    const raw = await readFixture('kline-3d-anchor.json')
    const candle = normalizeBinanceRestKline(raw, 1_735_948_800_000)
    expect(candle).toEqual({ time: TIME, open: 100, high: 112, low: 98, close: 109, volume: 42.5, isClosed: true })
    expect(getBucketStart('3D', candle.time)).toBe(candle.time)
    expect(getBucketStart('3D', candle.time + 3 * 86_400)).toBe(candle.time + 3 * 86_400)
    expect(BINANCE_INTERVALS).toEqual({ '15m': '15m', '1h': '1h', '4h': '4h', '1D': '1d', '3D': '3d', '1W': '1w', '1M': '1M' })
  })

  it('rejects malformed REST and streaming candles', () => {
    expect(() => normalizeBinanceRestKline([ANCHOR_MS, 'bad', '110', '90', '105', '2', ANCHOR_MS + 1])).toThrow(MarketDataError)
    expect(() => normalizeBinanceRestKline(kline(ANCHOR_MS).slice(0, 5))).toThrow(MarketDataError)
    expect(() => normalizeBinanceStreamKline(socketKline(ANCHOR_MS, '105', false), 'ETHUSDT')).toThrow(MarketDataError)
    expect(() => normalizeBinanceStreamKline({ ...socketKline(ANCHOR_MS, '105', false), k: { x: 'false' } }, 'BTCUSDT')).toThrow(MarketDataError)
  })

  it('normalizes open and closed updates for one candle timestamp', () => {
    const open = normalizeBinanceStreamKline(socketKline(ANCHOR_MS, '105', false), 'BTCUSDT')
    const closed = normalizeBinanceStreamKline(socketKline(ANCHOR_MS, '107', true), 'BTCUSDT')
    expect(open).toMatchObject({ time: TIME, close: 105, isClosed: false })
    expect(closed).toMatchObject({ time: TIME, close: 107, isClosed: true })
  })
})

describe('Binance Spot REST history', () => {
  it('paginates a bounded range and deduplicates an overlapping open time', async () => {
    const firstPage = Array.from({ length: 1000 }, (_, index) => kline(ANCHOR_MS + index * INTERVAL_MS))
    const secondPage = [firstPage.at(-1), kline(ANCHOR_MS + 1000 * INTERVAL_MS), kline(ANCHOR_MS + 1001 * INTERVAL_MS)]
    let page = 0
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(page++ === 0 ? firstPage : secondPage), { status: 200 }))
    const provider = new BinanceSpotProvider({ fetchImpl: fetchImpl as typeof fetch, now: () => ANCHOR_MS + 2000 * INTERVAL_MS })
    const candles = await provider.getHistory({
      ...historyRequest,
      from: TIME,
      to: TIME + 1001 * 900,
    }, new AbortController().signal)

    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(candles).toHaveLength(1002)
    expect(candles[0]?.time).toBe(TIME)
    expect(candles.at(-1)?.time).toBe(TIME + 1001 * 900)
    expect(new Set(candles.map(({ time }) => time)).size).toBe(candles.length)
  })

  it.each([
    [403, undefined, 'provider_error'],
    [418, '10', 'rate_limited'],
    [429, '2', 'rate_limited'],
  ] as const)('surfaces Binance HTTP %s without retrying or changing venue', async (status, retryAfter, code) => {
    const headers = retryAfter ? { 'retry-after': retryAfter } : undefined
    const fetchImpl = vi.fn(async () => new Response('{}', { status, headers }))
    const provider = new BinanceSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    await expect(provider.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    if (retryAfter) {
      try {
        await provider.getHistory(historyRequest, new AbortController().signal)
      } catch (error) {
        expect(error).toMatchObject({ retryAfterMs: Number(retryAfter) * 1000 })
      }
    }
  })

  it('surfaces malformed JSON and malformed kline arrays as provider errors', async () => {
    const fetchImpl = vi.fn(async () => new Response('not-json', { status: 200 }))
    const provider = new BinanceSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    await expect(provider.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code: 'provider_error' })

    const malformed = new BinanceSpotProvider({
      fetchImpl: vi.fn(async () => new Response(JSON.stringify([[ANCHOR_MS, 'oops']]), { status: 200 })) as typeof fetch,
    })
    await expect(malformed.getHistory(historyRequest, new AbortController().signal)).rejects.toMatchObject({ code: 'provider_error' })
  })

  it('passes caller cancellation to the public REST request', async () => {
    let fetchSignal: AbortSignal | null | undefined
    const fetchImpl = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      fetchSignal = init?.signal
      return new Promise<Response>(() => {})
    })
    const provider = new BinanceSpotProvider({ fetchImpl: fetchImpl as typeof fetch })
    const controller = new AbortController()
    void provider.getHistory(historyRequest, controller.signal).catch(() => {})
    controller.abort()
    expect(fetchSignal).toBe(controller.signal)
    expect(controller.signal.aborted).toBe(true)
  })
})

describe('Binance Spot WebSocket recovery', () => {
  it('streams open and closed candle updates from one kline stream', async () => {
    const { url } = await startServer((socket) => {
      socket.send(JSON.stringify(socketKline(ANCHOR_MS, '105', false)))
      setTimeout(() => socket.send(JSON.stringify(socketKline(ANCHOR_MS, '107', true))), 10)
    })
    const provider = new BinanceSpotProvider({ websocketBaseUrl: url })
    const candles: Candle[] = []
    const controller = new AbortController()
    const stop = await provider.subscribe(historyRequest, (candle) => candles.push(candle), () => {}, controller.signal)
    await waitFor(() => candles.length >= 2)

    expect(candles.map(({ time, close, isClosed }) => ({ time, close, isClosed }))).toEqual([
      { time: TIME, close: 105, isClosed: false },
      { time: TIME, close: 107, isClosed: true },
    ])
    await stop()
  })

  it('reconnects, backfills a missing candle, buffers live updates, and cancels recovery', async () => {
    const missing = TIME + 900
    const latest = TIME + 1800
    const { url } = await startServer((socket, index) => {
      if (index === 1) {
        socket.send(JSON.stringify(socketKline(ANCHOR_MS, '105', true)))
        setTimeout(() => socket.close(), 10)
      } else {
        setTimeout(() => socket.send(JSON.stringify(socketKline(latest * 1000, '108', true))), 5)
      }
    })
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify([kline(ANCHOR_MS + INTERVAL_MS), kline(ANCHOR_MS + INTERVAL_MS * 2)]), { status: 200 }))
    const provider = new BinanceSpotProvider({
      websocketBaseUrl: url,
      fetchImpl: fetchImpl as typeof fetch,
      now: () => ANCHOR_MS + 4 * INTERVAL_MS,
    })
    const candles: Candle[] = []
    const controller = new AbortController()
    const stop = await provider.subscribe(historyRequest, (candle) => candles.push(candle), () => {}, controller.signal)
    await waitFor(() => candles.some((candle) => candle.time === latest))

    const byTime = [...new Map(candles.map((candle) => [candle.time, candle])).values()].sort((left, right) => left.time - right.time)
    expect(byTime.map(({ time }) => time)).toEqual([TIME, missing, latest])
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(provider.getStatus().status).toBe('available')
    await stop()
  })

  it('does not reconnect after a subscription is released', async () => {
    let connections = 0
    const { url } = await startServer(() => { connections += 1 })
    const provider = new BinanceSpotProvider({ websocketBaseUrl: url })
    const controller = new AbortController()
    const stop = await provider.subscribe(historyRequest, () => {}, () => {}, controller.signal)
    await waitFor(() => connections === 1)
    const client = [...servers.at(-1)!.clients][0]
    client?.close()
    await waitFor(() => provider.getStatus().status === 'degraded')
    await stop()
    await new Promise((resolve) => setTimeout(resolve, 550))
    expect(connections).toBe(1)
  })
})
