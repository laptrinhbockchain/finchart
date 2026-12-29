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

export const OKX_BARS: Record<Timeframe, string> = {
  '15m': '15m',
  '1h': '1H',
  '4h': '4H',
  '1D': '1Dutc',
  '3D': '3Dutc',
  '1W': '1Wutc',
  '1M': '1Mutc',
}

const SUPPORTED_TIMEFRAMES = Object.keys(OKX_BARS) as Timeframe[]
const PAGE_LIMIT = 300
const DEFAULT_LIMIT = 500
const DAY_SECONDS = 86_400

type OkxInstrument = {
  instType: string
  instId: string
  baseCcy: string
  quoteCcy: string
  state: string
}

type OkxEnvelope = { code: string; msg: string; data: unknown[] }
type OkxSpotOptions = {
  restBaseUrl?: string
  websocketUrl?: string
  fetchImpl?: typeof fetch
  webSocketFactory?: (url: string) => WebSocket
  now?: () => number
  heartbeatIntervalMs?: number
  heartbeatTimeoutMs?: number
}

function providerError(message = 'OKX public market data request failed.'): MarketDataError {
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
    throw providerError('OKX returned an invalid candle.')
  }
}

export function normalizeOkxCandle(raw: unknown): Candle {
  if (!Array.isArray(raw) || raw.length < 9) throw providerError('OKX returned a malformed candle.')
  const timeMs = parseNumber(raw[0])
  const open = parseNumber(raw[1])
  const high = parseNumber(raw[2])
  const low = parseNumber(raw[3])
  const close = parseNumber(raw[4])
  const volume = parseNumber(raw[5])
  const confirmation = raw[8]
  if (timeMs === undefined || timeMs <= 0 || open === undefined || high === undefined
    || low === undefined || close === undefined || volume === undefined
    || (confirmation !== '0' && confirmation !== '1')) {
    throw providerError('OKX returned a malformed candle.')
  }
  const candle: Candle = {
    time: Math.floor(timeMs / 1000),
    open,
    high,
    low,
    close,
    volume,
    isClosed: confirmation === '1',
  }
  validateCandle(candle)
  return candle
}

function aggregateThreeDayCandles(candles: Candle[], nowSeconds: number): Candle[] {
  const buckets = new Map<number, Candle[]>()
  for (const candle of candles) {
    const bucketTime = getBucketStart('3D', candle.time)
    const bucket = buckets.get(bucketTime)
    if (bucket) bucket.push(candle)
    else buckets.set(bucketTime, [candle])
  }
  return [...buckets.entries()].map(([time, bucket]) => {
    const sorted = bucket.sort((left, right) => left.time - right.time)
    return {
      time,
      open: sorted[0]!.open,
      high: Math.max(...sorted.map((candle) => candle.high)),
      low: Math.min(...sorted.map((candle) => candle.low)),
      close: sorted.at(-1)!.close,
      volume: sorted.reduce((total, candle) => total + candle.volume, 0),
      isClosed: getBucketEnd('3D', time) <= nowSeconds && sorted.length === 3 && sorted.every((candle) => candle.isClosed),
    }
  }).sort((left, right) => left.time - right.time)
}

export class OkxSpotProvider implements MarketDataProvider {
  readonly id = 'okx'
  private readonly restBaseUrl: string
  private readonly websocketUrl: string
  private readonly fetchImpl: typeof fetch
  private readonly webSocketFactory: (url: string) => WebSocket
  private readonly now: () => number
  private readonly heartbeatIntervalMs: number
  private readonly heartbeatTimeoutMs: number
  private markets: MarketInstrument[] = []
  private sourceStatus: MarketSourceStatus = {
    venue: 'okx',
    marketType: 'spot',
    status: 'connecting',
    message: 'Loading OKX Spot instruments.',
  }

  constructor(options: OkxSpotOptions = {}) {
    this.restBaseUrl = (options.restBaseUrl ?? 'https://www.okx.com').replace(/\/$/, '')
    this.websocketUrl = options.websocketUrl ?? 'wss://ws.okx.com/ws/v5/business'
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch
    this.webSocketFactory = options.webSocketFactory ?? ((url) => new WebSocket(url))
    this.now = options.now ?? Date.now
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? 25_000
    this.heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? 10_000
  }

  async initialize(): Promise<void> {
    this.setStatus('connecting', 'Loading OKX Spot instruments.')
    try {
      const data = await this.request('/api/v5/public/instruments', { instType: 'SPOT' })
      this.markets = data.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const instrument = item as Partial<OkxInstrument>
        if (instrument.instType !== 'SPOT' || instrument.state !== 'live'
          || typeof instrument.instId !== 'string' || typeof instrument.baseCcy !== 'string'
          || typeof instrument.quoteCcy !== 'string') return []
        return [{
          id: { venue: 'okx', marketType: 'spot', symbol: instrument.instId },
          displayName: `${instrument.baseCcy}/${instrument.quoteCcy}`,
          capabilities: { timeframes: SUPPORTED_TIMEFRAMES, history: true, streaming: true },
        }]
      })
      this.setStatus('available')
    } catch {
      this.markets = []
      this.setStatus('error', 'OKX Spot instruments are unavailable. Check public endpoint access.')
    }
  }

  listMarkets(): MarketInstrument[] {
    return this.markets
  }

  getStatus(): MarketSourceStatus {
    return { ...this.sourceStatus }
  }

  async getHistory(request: HistoryRequest, signal: AbortSignal): Promise<Candle[]> {
    try {
      const native = await this.fetchHistory(request, signal)
      const mismatched = native.some((candle) => getBucketStart(request.timeframe, candle.time) !== candle.time)
      if (!mismatched) {
        this.setStatus('available')
        return native
      }
      if (request.timeframe !== '3D') throw providerError('OKX candle boundaries do not match the shared UTC timeframe rules.')
      const dailyLimit = request.limit === undefined ? undefined : request.limit * 3
      const daily = await this.fetchHistory({ ...request, timeframe: '1D', limit: dailyLimit }, signal)
      const candles = aggregateThreeDayCandles(daily, Math.floor(this.now() / 1000))
      this.setStatus('available')
      return request.limit === undefined ? candles : candles.slice(-request.limit)
    } catch (error) {
      if (!signal.aborted) {
        this.setStatus(error instanceof MarketDataError && error.code === 'rate_limited' ? 'degraded' : 'error', 'OKX Spot history is unavailable.')
      }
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
    const streamTimeframe: Timeframe = request.timeframe === '3D' ? '1D' : request.timeframe
    const streamArg = { channel: `candle${OKX_BARS[streamTimeframe]}`, instId: request.market.symbol }
    const dailyCandles = new Map<number, Candle>()
    if (request.timeframe === '3D') await this.seedCurrentThreeDayBucket(request, dailyCandles, signal)

    return new Promise((resolve, reject) => {
      let socket: WebSocket | undefined
      let stopped = signal.aborted
      let initiallyOpened = false
      let reconnectAttempt = 0
      let reconnectTimer: ReturnType<typeof setTimeout> | undefined
      let heartbeatTimer: ReturnType<typeof setTimeout> | undefined
      let pongTimer: ReturnType<typeof setTimeout> | undefined
      let generation = 0
      let lastSeenTime: number | undefined
      let lastClosedTime: number | undefined

      const clearHeartbeat = () => {
        if (heartbeatTimer) clearTimeout(heartbeatTimer)
        if (pongTimer) clearTimeout(pongTimer)
        heartbeatTimer = undefined
        pongTimer = undefined
      }
      const cancel = () => {
        if (stopped) return
        stopped = true
        clearHeartbeat()
        if (reconnectTimer) clearTimeout(reconnectTimer)
        signal.removeEventListener('abort', onAbort)
        if (socket && socket.readyState < WebSocket.CLOSING) socket.close()
      }
      const onAbort = () => {
        cancel()
        if (!initiallyOpened) reject(new DOMException('Subscription cancelled.', 'AbortError'))
      }
      const armHeartbeat = (currentSocket: WebSocket, currentGeneration: number) => {
        if (heartbeatTimer) clearTimeout(heartbeatTimer)
        heartbeatTimer = undefined
        if (pongTimer) return
        heartbeatTimer = setTimeout(() => {
          if (stopped || currentGeneration !== generation || currentSocket.readyState !== WebSocket.OPEN) return
          currentSocket.send('ping')
          pongTimer = setTimeout(() => {
            if (!stopped && currentGeneration === generation) currentSocket.close()
          }, this.heartbeatTimeoutMs)
        }, this.heartbeatIntervalMs)
      }
      const emit = (candle: Candle) => {
        if (stopped) return
        lastSeenTime = candle.time
        if (candle.isClosed) lastClosedTime = candle.time
        onCandle(candle)
      }
      const emitStreamCandle = (candle: Candle, buffered: Map<number, Candle> | undefined) => {
        if (request.timeframe !== '3D') {
          if (buffered) buffered.set(candle.time, candle)
          else emit(candle)
          return
        }
        dailyCandles.set(candle.time, candle)
        const bucketTime = getBucketStart('3D', candle.time)
        for (const time of dailyCandles.keys()) {
          if (time < bucketTime - DAY_SECONDS * 3 || time > bucketTime + DAY_SECONDS * 2) dailyCandles.delete(time)
        }
        const aggregate = aggregateThreeDayCandles([...dailyCandles.values()].filter((item) => getBucketStart('3D', item.time) === bucketTime), Math.floor(this.now() / 1000))[0]
        if (aggregate) {
          if (buffered) buffered.set(aggregate.time, aggregate)
          else emit(aggregate)
        }
      }
      const scheduleReconnect = () => {
        if (stopped || reconnectTimer) return
        clearHeartbeat()
        this.setStatus('degraded', 'OKX Spot stream disconnected; reconnecting.')
        reconnectTimer = setTimeout(() => {
          reconnectTimer = undefined
          connect(true)
        }, Math.min(30_000, 500 * 2 ** Math.min(reconnectAttempt++, 6)))
      }
      const recover = async (
        currentSocket: WebSocket,
        currentGeneration: number,
        buffered: Map<number, Candle>,
        finishBuffering: () => void,
      ) => {
        try {
          await this.onReconnect(request.market, request.timeframe)
          const backfillFrom = lastClosedTime === undefined ? lastSeenTime : lastClosedTime + 1
          const missing = backfillFrom === undefined ? [] : await this.backfill(request, backfillFrom, Math.floor(this.now() / 1000), signal)
          if (stopped || signal.aborted || currentGeneration !== generation || currentSocket.readyState !== WebSocket.OPEN) return
          if (request.timeframe === '3D') await this.seedCurrentThreeDayBucket(request, dailyCandles, signal)
          if (stopped || signal.aborted || currentGeneration !== generation || currentSocket.readyState !== WebSocket.OPEN) return
          const merged = new Map<number, Candle>()
          for (const candle of missing) merged.set(candle.time, candle)
          for (const candle of buffered.values()) merged.set(candle.time, candle)
          for (const candle of [...merged.values()].sort((left, right) => left.time - right.time)) emit(candle)
          reconnectAttempt = 0
          this.setStatus('available')
          finishBuffering()
        } catch (error) {
          if (stopped || signal.aborted || currentGeneration !== generation) return
          onError(error)
          for (const candle of [...buffered.values()].sort((left, right) => left.time - right.time)) emit(candle)
          this.setStatus('degraded', 'OKX Spot backfill failed; live stream is active.')
          finishBuffering()
        }
      }
      const connect = (recovering: boolean) => {
        if (stopped || signal.aborted) return
        const currentGeneration = ++generation
        const buffered = new Map<number, Candle>()
        let buffering = recovering
        try {
          const currentSocket = this.webSocketFactory(this.websocketUrl)
          socket = currentSocket
          currentSocket.on('open', () => {
            if (stopped || currentGeneration !== generation) return
            currentSocket.send(JSON.stringify({ op: 'subscribe', args: [streamArg] }))
            armHeartbeat(currentSocket, currentGeneration)
            if (!initiallyOpened) {
              initiallyOpened = true
              this.setStatus('available')
              resolve(cancel)
            }
            if (recovering) void recover(currentSocket, currentGeneration, buffered, () => { buffering = false })
          })
          currentSocket.on('message', (data) => {
            if (stopped || currentGeneration !== generation) return
            const message = data.toString()
            if (message === 'ping') {
              currentSocket.send('pong')
              armHeartbeat(currentSocket, currentGeneration)
              return
            }
            if (message === 'pong') {
              if (pongTimer) clearTimeout(pongTimer)
              pongTimer = undefined
              armHeartbeat(currentSocket, currentGeneration)
              return
            }
            armHeartbeat(currentSocket, currentGeneration)
            try {
              const payload = JSON.parse(message) as Record<string, unknown>
              if (payload.event === 'error') throw providerError('OKX Spot stream returned an error.')
              if (!Array.isArray(payload.data)) return
              for (const row of payload.data) {
                const candle = normalizeOkxCandle(row)
                if (buffering) emitStreamCandle(candle, buffered)
                else emitStreamCandle(candle, undefined)
              }
            } catch (error) {
              onError(error)
            }
          })
          currentSocket.on('error', () => {
            if (stopped || currentGeneration !== generation) return
            const error = providerError('OKX Spot stream connection failed.')
            if (!initiallyOpened) reject(error)
            else {
              onError(error)
              this.setStatus('degraded', error.message)
              currentSocket.close()
            }
          })
          currentSocket.on('close', () => {
            if (stopped || currentGeneration !== generation) return
            if (!initiallyOpened) reject(providerError('OKX Spot stream connection failed.'))
            else scheduleReconnect()
          })
        } catch {
          if (!initiallyOpened) reject(providerError('OKX Spot stream connection failed.'))
          else scheduleReconnect()
        }
      }
      if (stopped) {
        reject(new DOMException('Subscription cancelled.', 'AbortError'))
        return
      }
      signal.addEventListener('abort', onAbort, { once: true })
      connect(false)
    })
  }

  async close(): Promise<void> {
    this.setStatus('degraded', 'OKX Spot provider is stopped.')
  }

  onRateLimit(_market: MarketId, retryAfterMs?: number): void {
    this.setStatus('degraded', retryAfterMs === undefined
      ? 'OKX Spot rate limit reached.'
      : `OKX Spot rate limit reached; retry after ${Math.ceil(retryAfterMs / 1000)} seconds.`)
  }

  async onReconnect(_market: MarketId, _timeframe: Timeframe): Promise<void> {
    this.setStatus('connecting', 'Reconnecting to OKX Spot.')
  }

  private async seedCurrentThreeDayBucket(request: HistoryRequest, target: Map<number, Candle>, signal: AbortSignal): Promise<void> {
    const nowSeconds = Math.floor(this.now() / 1000)
    const start = getBucketStart('3D', nowSeconds)
    const daily = await this.fetchHistory({
      market: request.market,
      timeframe: '1D',
      from: start,
      to: nowSeconds,
    }, signal)
    for (const candle of daily) target.set(candle.time, candle)
  }

  private async fetchHistory(request: HistoryRequest, signal: AbortSignal): Promise<Candle[]> {
    const limit = request.limit ?? (request.from !== undefined && request.to !== undefined ? Number.POSITIVE_INFINITY : DEFAULT_LIMIT)
    const candles = new Map<number, Candle>()
    let cursor = request.to === undefined ? undefined : request.to * 1000 + 1
    while (candles.size < limit) {
      const params = new URLSearchParams({
        instId: request.market.symbol,
        bar: OKX_BARS[request.timeframe],
        limit: String(PAGE_LIMIT),
      })
      if (cursor !== undefined) params.set('after', String(cursor))
      const rows = await this.request(`/api/v5/market/history-candles?${params}`, undefined, signal)
      if (rows.length === 0) break
      let oldestTime = Number.POSITIVE_INFINITY
      for (const row of rows) {
        const candle = normalizeOkxCandle(row)
        oldestTime = Math.min(oldestTime, candle.time * 1000)
        if ((request.from === undefined || candle.time >= request.from)
          && (request.to === undefined || candle.time <= request.to)) candles.set(candle.time, candle)
      }
      if (oldestTime === Number.POSITIVE_INFINITY || (request.from !== undefined && oldestTime <= request.from * 1000)) break
      if (rows.length < PAGE_LIMIT || candles.size >= limit) break
      const nextCursor = oldestTime - 1
      if (nextCursor <= 0 || (cursor !== undefined && nextCursor >= cursor)) throw providerError('OKX returned a non-advancing history page.')
      cursor = nextCursor
    }
    const ordered = [...candles.values()].sort((left, right) => left.time - right.time)
    return Number.isFinite(limit) ? ordered.slice(-limit) : ordered
  }

  private async request(path: string, query?: Record<string, string>, signal?: AbortSignal): Promise<unknown[]> {
    const url = new URL(`${this.restBaseUrl}${path}`)
    for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value)
    let response: Response
    try {
      response = await this.fetchImpl(url, signal ? { signal } : undefined)
    } catch (error) {
      if (signal?.aborted) throw error
      throw providerError()
    }
    if (response.status === 403) throw providerError('OKX denied the public market data request.')
    if (response.status === 418 || response.status === 429) {
      const retryAfter = response.headers.get('retry-after')
      const retrySeconds = retryAfter === null ? undefined : Number(retryAfter)
      const retryAfterMs = retrySeconds !== undefined && Number.isFinite(retrySeconds) ? retrySeconds * 1000 : undefined
      this.onRateLimit({ venue: 'okx', marketType: 'spot', symbol: '' }, retryAfterMs)
      throw new MarketDataError('rate_limited', 'OKX rate limit reached.', 429, retryAfterMs)
    }
    if (!response.ok) throw providerError()
    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      throw providerError('OKX returned malformed JSON.')
    }
    if (!payload || typeof payload !== 'object') throw providerError('OKX returned a malformed response.')
    const envelope = payload as Partial<OkxEnvelope>
    if (envelope.code === '50011') throw new MarketDataError('rate_limited', 'OKX rate limit reached.', 429)
    if (envelope.code !== '0' || !Array.isArray(envelope.data)) throw providerError('OKX returned a provider error.')
    return envelope.data
  }

  private setStatus(status: MarketSourceStatus['status'], message?: string): void {
    this.sourceStatus = {
      venue: 'okx',
      marketType: 'spot',
      status,
      ...(message ? { message } : {}),
      updatedAt: this.now(),
    }
  }
}
