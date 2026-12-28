import WebSocket from 'ws'
import {
  MarketDataError,
  getBucketEnd,
  getBucketStart,
  type Candle,
  type HistoryRequest,
  type MarketId,
  type MarketInstrument,
  type MarketSourceStatus,
  type Timeframe,
} from '@finchart/domain'
import type { MarketDataProvider } from '../provider.js'

const BINANCE_INTERVALS: Record<Timeframe, string> = {
  '15m': '15m',
  '1h': '1h',
  '4h': '4h',
  '1D': '1d',
  '3D': '3d',
  '1W': '1w',
  '1M': '1M',
}

const SUPPORTED_TIMEFRAMES = Object.keys(BINANCE_INTERVALS) as Timeframe[]
const PAGE_LIMIT = 1000
const DEFAULT_LIMIT = 500

type ExchangeSymbol = {
  symbol: string
  status: string
  baseAsset: string
  quoteAsset: string
  isSpotTradingAllowed: boolean
}

type ExchangeInfo = { symbols: ExchangeSymbol[] }
type BinanceSpotOptions = {
  restBaseUrl?: string
  websocketBaseUrl?: string
  fetchImpl?: typeof fetch
  now?: () => number
}

function providerError(message = 'Binance public market data request failed.'): MarketDataError {
  return new MarketDataError('provider_error', message, 502)
}

function parseNumber(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  if (typeof value === 'string' && value.trim() === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function validateCandle(candle: Candle): void {
  if (candle.time < 0 || candle.volume < 0
    || candle.high < Math.max(candle.open, candle.close, candle.low)
    || candle.low > Math.min(candle.open, candle.close)) {
    throw providerError('Binance returned an invalid candle.')
  }
}

export function normalizeBinanceRestKline(raw: unknown, nowMs = Date.now()): Candle {
  if (!Array.isArray(raw) || raw.length < 7) throw providerError('Binance returned a malformed kline.')
  const [openTime, rawOpen, rawHigh, rawLow, rawClose, rawVolume, closeTime] = raw as unknown[]
  const timeMs = parseNumber(openTime)
  const endMs = parseNumber(closeTime)
  const open = parseNumber(rawOpen)
  const high = parseNumber(rawHigh)
  const low = parseNumber(rawLow)
  const close = parseNumber(rawClose)
  const volume = parseNumber(rawVolume)
  if (timeMs === undefined || endMs === undefined || open === undefined || high === undefined
    || low === undefined || close === undefined || volume === undefined) {
    throw providerError('Binance returned a malformed kline.')
  }
  const candle: Candle = {
    time: Math.floor(timeMs / 1000),
    open,
    high,
    low,
    close,
    volume,
    isClosed: endMs < nowMs,
  }
  validateCandle(candle)
  return candle
}

export function normalizeBinanceStreamKline(raw: unknown, expectedSymbol: string): Candle {
  if (!raw || typeof raw !== 'object') throw providerError('Binance sent a malformed stream event.')
  const message = raw as Record<string, unknown>
  const kline = message.k
  if (message.e !== 'kline' || message.s !== expectedSymbol || !kline || typeof kline !== 'object') {
    throw providerError('Binance sent an unexpected stream event.')
  }
  const value = kline as Record<string, unknown>
  if (typeof value.x !== 'boolean') throw providerError('Binance sent a malformed stream event.')
  const timeMs = parseNumber(value.t)
  const open = parseNumber(value.o)
  const high = parseNumber(value.h)
  const low = parseNumber(value.l)
  const close = parseNumber(value.c)
  const volume = parseNumber(value.v)
  if (timeMs === undefined || open === undefined || high === undefined || low === undefined
    || close === undefined || volume === undefined) {
    throw providerError('Binance sent a malformed stream event.')
  }
  const candle: Candle = {
    time: Math.floor(timeMs / 1000),
    open,
    high,
    low,
    close,
    volume,
    isClosed: value.x,
  }
  validateCandle(candle)
  return candle
}

export class BinanceSpotProvider implements MarketDataProvider {
  readonly id = 'binance'
  private readonly restBaseUrl: string
  private readonly websocketBaseUrl: string
  private readonly fetchImpl: typeof fetch
  private readonly now: () => number
  private markets: MarketInstrument[] = []
  private sourceStatus: MarketSourceStatus = {
    venue: 'binance',
    marketType: 'spot',
    status: 'connecting',
    message: 'Loading Binance Spot instruments.',
  }

  constructor(options: BinanceSpotOptions = {}) {
    this.restBaseUrl = (options.restBaseUrl ?? 'https://data-api.binance.vision').replace(/\/$/, '')
    this.websocketBaseUrl = (options.websocketBaseUrl ?? 'wss://stream.binance.com:9443/ws').replace(/\/$/, '')
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch
    this.now = options.now ?? Date.now
  }

  async initialize(): Promise<void> {
    this.setStatus('connecting', 'Loading Binance Spot instruments.')
    try {
      const response = await this.fetchImpl(`${this.restBaseUrl}/api/v3/exchangeInfo?permissions=SPOT`)
      const payload = await this.readResponse(response)
      if (!payload || typeof payload !== 'object' || !Array.isArray((payload as ExchangeInfo).symbols)) {
        throw providerError('Binance returned malformed exchange information.')
      }
      this.markets = ((payload as ExchangeInfo).symbols).flatMap((symbol) => {
        if (!symbol || symbol.status !== 'TRADING' || symbol.isSpotTradingAllowed !== true
          || typeof symbol.symbol !== 'string' || typeof symbol.baseAsset !== 'string' || typeof symbol.quoteAsset !== 'string') return []
        return [{
          id: { venue: 'binance', marketType: 'spot', symbol: symbol.symbol },
          displayName: `${symbol.baseAsset}/${symbol.quoteAsset}`,
          capabilities: { timeframes: SUPPORTED_TIMEFRAMES, history: true, streaming: true, maxHistoryLimit: 100_000 },
        }]
      })
      this.setStatus('available')
    } catch {
      this.markets = []
      this.setStatus('error', 'Binance Spot instruments are unavailable. Check public endpoint access.')
    }
  }

  listMarkets(): MarketInstrument[] {
    return this.markets
  }

  getStatus(): MarketSourceStatus {
    return { ...this.sourceStatus }
  }

  async getHistory(request: HistoryRequest, signal: AbortSignal): Promise<Candle[]> {
    const limit = request.limit ?? (request.from !== undefined && request.to !== undefined ? Number.POSITIVE_INFINITY : DEFAULT_LIMIT)
    const candles = new Map<number, Candle>()
    let cursor = request.from === undefined ? undefined : request.from * 1000

    try {
      while (candles.size < limit) {
        const pageLimit = Math.min(PAGE_LIMIT, limit - candles.size)
        const url = new URL(`${this.restBaseUrl}/api/v3/klines`)
        url.searchParams.set('symbol', request.market.symbol)
        url.searchParams.set('interval', BINANCE_INTERVALS[request.timeframe])
        url.searchParams.set('limit', String(pageLimit))
        if (cursor !== undefined) url.searchParams.set('startTime', String(cursor))
        if (request.to !== undefined) url.searchParams.set('endTime', String(request.to * 1000))
        const payload = await this.readResponse(await this.fetchImpl(url, { signal }))
        if (!Array.isArray(payload)) throw providerError('Binance returned malformed kline history.')
        const rows = payload as unknown[]
        if (rows.length === 0) break
        for (const row of rows) {
          const candle = normalizeBinanceRestKline(row, this.now())
          if ((request.from === undefined || candle.time >= request.from)
            && (request.to === undefined || candle.time <= request.to)) candles.set(candle.time, candle)
          if (candles.size >= limit) break
        }
        if (cursor === undefined || rows.length < pageLimit || candles.size >= limit) break
        const lastRow = rows.at(-1)
        const lastOpenTime = Array.isArray(lastRow) ? parseNumber(lastRow[0]) : undefined
        if (lastOpenTime === undefined || lastOpenTime < cursor) throw providerError('Binance returned a non-advancing history page.')
        const nextCursor = lastOpenTime + 1
        if (nextCursor <= cursor || (request.to !== undefined && nextCursor > request.to * 1000)) break
        cursor = nextCursor
      }
      const ordered = [...candles.values()].sort((left, right) => left.time - right.time)
      if (ordered.some((candle) => getBucketStart(request.timeframe, candle.time) !== candle.time)) {
        if (request.timeframe !== '3D' && request.timeframe !== '1W' && request.timeframe !== '1M') {
          throw providerError('Binance candle boundaries do not match the shared timeframe rules.')
        }
        const daily = await this.getHistory({ ...request, timeframe: '1D' }, signal)
        const buckets = new Map<number, Candle[]>()
        for (const candle of daily) {
          const bucket = getBucketStart(request.timeframe, candle.time)
          const items = buckets.get(bucket)
          if (items) items.push(candle)
          else buckets.set(bucket, [candle])
        }
        const asOf = Math.floor(this.now() / 1000)
        return [...buckets.entries()].map(([time, items]) => ({
          time,
          open: items[0]!.open,
          high: Math.max(...items.map((item) => item.high)),
          low: Math.min(...items.map((item) => item.low)),
          close: items.at(-1)!.close,
          volume: items.reduce((total, item) => total + item.volume, 0),
          isClosed: getBucketEnd(request.timeframe, time) <= asOf && items.every((item) => item.isClosed),
        }))
      }
      this.setStatus('available')
      return ordered
    } catch (error) {
      if (!signal.aborted) this.setStatus(error instanceof MarketDataError && error.code === 'rate_limited' ? 'degraded' : 'error', 'Binance Spot history is unavailable.')
      throw error
    }
  }

  async backfill(request: HistoryRequest, from: number, to: number, signal: AbortSignal): Promise<Candle[]> {
    return this.getHistory({ ...request, from, to, limit: undefined }, signal)
  }

  async subscribe(
    request: HistoryRequest,
    onCandle: (candle: Candle) => void,
    onError: (error: unknown) => void,
    signal: AbortSignal,
  ): Promise<() => void> {
    const streamName = `${request.market.symbol.toLowerCase()}@kline_${BINANCE_INTERVALS[request.timeframe]}`
    const socketUrl = `${this.websocketBaseUrl}/${streamName}`
    return new Promise((resolve, reject) => {
      let socket: WebSocket | undefined
      let stopped = signal.aborted
      let initiallyOpened = false
      let reconnectAttempt = 0
      let reconnectTimer: ReturnType<typeof setTimeout> | undefined
      let connectionGeneration = 0
      let lastSeenTime: number | undefined
      let lastClosedTime: number | undefined

      const cancel = () => {
        if (stopped) return
        stopped = true
        if (reconnectTimer) clearTimeout(reconnectTimer)
        signal.removeEventListener('abort', onAbort)
        if (socket && socket.readyState < WebSocket.CLOSING) socket.close()
      }
      const onAbort = () => {
        cancel()
        if (!initiallyOpened) reject(new DOMException('Subscription cancelled.', 'AbortError'))
      }
      if (stopped) {
        reject(new DOMException('Subscription cancelled.', 'AbortError'))
        return
      }
      signal.addEventListener('abort', onAbort, { once: true })

      const emit = (candle: Candle) => {
        if (stopped) return
        lastSeenTime = candle.time
        if (candle.isClosed) lastClosedTime = candle.time
        onCandle(candle)
      }

      const scheduleReconnect = () => {
        if (stopped || reconnectTimer) return
        this.setStatus('degraded', 'Binance Spot stream disconnected; reconnecting.')
        const delay = Math.min(30_000, 500 * 2 ** Math.min(reconnectAttempt, 6))
        reconnectAttempt += 1
        reconnectTimer = setTimeout(() => {
          reconnectTimer = undefined
          connect(true)
        }, delay)
      }

      const recover = async (
        currentSocket: WebSocket,
        generation: number,
        buffered: Map<number, Candle>,
        finishBuffering: () => void,
      ) => {
        try {
          await this.onReconnect(request.market, request.timeframe)
          const backfillFrom = lastClosedTime === undefined ? lastSeenTime : lastClosedTime + 1
          const missing = backfillFrom === undefined
            ? []
            : await this.backfill(request, backfillFrom, Math.floor(this.now() / 1000), signal)
          if (stopped || signal.aborted || generation !== connectionGeneration || currentSocket.readyState !== WebSocket.OPEN) return
          const merged = new Map<number, Candle>()
          for (const candle of missing) merged.set(candle.time, candle)
          for (const candle of buffered.values()) merged.set(candle.time, candle)
          for (const candle of [...merged.values()].sort((left, right) => left.time - right.time)) emit(candle)
          reconnectAttempt = 0
          this.setStatus('available')
          finishBuffering()
        } catch (error) {
          if (stopped || signal.aborted || generation !== connectionGeneration) return
          onError(error)
          for (const candle of [...buffered.values()].sort((left, right) => left.time - right.time)) emit(candle)
          this.setStatus('degraded', 'Binance Spot backfill failed; live stream is active.')
          finishBuffering()
        }
      }

      const connect = (recovering: boolean) => {
        if (stopped || signal.aborted) return
        const generation = ++connectionGeneration
        const buffered = new Map<number, Candle>()
        let buffering = recovering
        try {
          const currentSocket = new WebSocket(socketUrl)
          socket = currentSocket
          currentSocket.on('open', () => {
            if (stopped || generation !== connectionGeneration) return
            if (!initiallyOpened) {
              initiallyOpened = true
              this.setStatus('available')
              resolve(cancel)
            }
            if (recovering) void recover(currentSocket, generation, buffered, () => { buffering = false })
            else this.setStatus('available')
          })
          currentSocket.on('message', (data) => {
            if (stopped || generation !== connectionGeneration) return
            try {
              const message: unknown = JSON.parse(data.toString())
              if (message && typeof message === 'object' && (message as Record<string, unknown>).e === 'serverShutdown') {
                currentSocket.close()
                return
              }
              const candle = normalizeBinanceStreamKline(message, request.market.symbol)
              if (buffering) buffered.set(candle.time, candle)
              else emit(candle)
            } catch (error) {
              onError(error)
            }
          })
          currentSocket.on('error', () => {
            if (stopped || generation !== connectionGeneration) return
            const error = providerError('Binance Spot stream connection failed.')
            if (!initiallyOpened) reject(error)
            else {
              onError(error)
              this.setStatus('degraded', error.message)
              currentSocket.close()
            }
          })
          currentSocket.on('close', () => {
            if (stopped || generation !== connectionGeneration) return
            if (!initiallyOpened) reject(providerError('Binance Spot stream connection failed.'))
            else scheduleReconnect()
          })
        } catch {
          if (!initiallyOpened) reject(providerError('Binance Spot stream connection failed.'))
          else scheduleReconnect()
        }
      }

      signal.addEventListener('abort', onAbort, { once: true })
      connect(false)
    })
  }

  async close(): Promise<void> {
    this.setStatus('degraded', 'Binance Spot provider is stopped.')
  }

  onRateLimit(_market: MarketId, retryAfterMs?: number): void {
    this.setStatus('degraded', retryAfterMs === undefined
      ? 'Binance Spot rate limit reached.'
      : `Binance Spot rate limit reached; retry after ${Math.ceil(retryAfterMs / 1000)} seconds.`)
  }

  async onReconnect(_market: MarketId, _timeframe: Timeframe): Promise<void> {
    this.setStatus('connecting', 'Reconnecting to Binance Spot.')
  }

  private async readResponse(response: Response): Promise<unknown> {
    if (response.status === 403) throw providerError('Binance denied the public market data request.')
    if (response.status === 418 || response.status === 429) {
      const header = response.headers.get('retry-after')
      const seconds = header === null ? undefined : Number(header)
      const retryAfterMs = seconds !== undefined && Number.isFinite(seconds) ? seconds * 1000 : undefined
      this.onRateLimit({ venue: 'binance', marketType: 'spot', symbol: '' }, retryAfterMs)
      throw new MarketDataError('rate_limited', 'Binance rate limit reached.', 429, retryAfterMs)
    }
    if (!response.ok) throw providerError()
    try {
      return await response.json()
    } catch {
      throw providerError('Binance returned malformed JSON.')
    }
  }

  private setStatus(status: MarketSourceStatus['status'], message?: string): void {
    this.sourceStatus = {
      venue: 'binance',
      marketType: 'spot',
      status,
      ...(message ? { message } : {}),
      updatedAt: this.now(),
    }
  }
}

export { BINANCE_INTERVALS }
