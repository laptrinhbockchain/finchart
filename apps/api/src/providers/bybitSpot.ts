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

export const BYBIT_BARS: Record<Timeframe, string> = {
  '15m': '15',
  '1h': '60',
  '4h': '240',
  '1D': 'D',
  '3D': 'D',
  '1W': 'W',
  '1M': 'M',
}

const SUPPORTED_TIMEFRAMES = Object.keys(BYBIT_BARS) as Timeframe[]
const PAGE_LIMIT = 1000
const DEFAULT_LIMIT = 500
const DAY_SECONDS = 86_400

type BybitInstrument = { symbol: string; baseCoin: string; quoteCoin: string; status: string }
type BybitEnvelope = { retCode: number; retMsg: string; result: { list?: unknown[] } }
type BybitSpotOptions = {
  restBaseUrl?: string
  websocketUrl?: string
  fetchImpl?: typeof fetch
  webSocketFactory?: (url: string) => WebSocket
  now?: () => number
  heartbeatIntervalMs?: number
  heartbeatTimeoutMs?: number
}

function providerError(message = 'Bybit public market data request failed.'): MarketDataError {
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
    throw providerError('Bybit returned an invalid candle.')
  }
}

export function normalizeBybitCandle(raw: unknown, closed = false): Candle {
  const row = Array.isArray(raw) ? raw : undefined
  const item = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : undefined
  if ((!row || row.length < 6) && !item) throw providerError('Bybit returned a malformed candle.')
  const timeMs = parseNumber(row ? row[0] : item?.start)
  const open = parseNumber(row ? row[1] : item?.open)
  const high = parseNumber(row ? row[2] : item?.high)
  const low = parseNumber(row ? row[3] : item?.low)
  const close = parseNumber(row ? row[4] : item?.close)
  const volume = parseNumber(row ? row[5] : item?.volume)
  const confirmation = item?.confirm
  if (timeMs === undefined || timeMs <= 0 || open === undefined || high === undefined
    || low === undefined || close === undefined || volume === undefined
    || (item && typeof confirmation !== 'boolean')) {
    throw providerError('Bybit returned a malformed candle.')
  }
  const candle: Candle = {
    time: Math.floor(timeMs / 1000),
    open,
    high,
    low,
    close,
    volume,
    isClosed: item ? confirmation === true : closed,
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

export class BybitSpotProvider implements MarketDataProvider {
  readonly id = 'bybit'
  private readonly restBaseUrl: string
  private readonly websocketUrl: string
  private readonly fetchImpl: typeof fetch
  private readonly webSocketFactory: (url: string) => WebSocket
  private readonly now: () => number
  private readonly heartbeatIntervalMs: number
  private readonly heartbeatTimeoutMs: number
  private markets: MarketInstrument[] = []
  private sourceStatus: MarketSourceStatus = {
    venue: 'bybit',
    marketType: 'spot',
    status: 'connecting',
    message: 'Loading Bybit Spot instruments.',
  }

  constructor(options: BybitSpotOptions = {}) {
    this.restBaseUrl = (options.restBaseUrl ?? 'https://api.bybit.com').replace(/\/$/, '')
    this.websocketUrl = options.websocketUrl ?? 'wss://stream.bybit.com/v5/public/spot'
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch
    this.webSocketFactory = options.webSocketFactory ?? ((url) => new WebSocket(url))
    this.now = options.now ?? Date.now
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? 20_000
    this.heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? 10_000
  }

  async initialize(): Promise<void> {
    this.setStatus('connecting', 'Loading Bybit Spot instruments.')
    try {
      const payload = await this.request('/v5/market/instruments-info', { category: 'spot' })
      const data = payload && typeof payload === 'object' && Array.isArray((payload as BybitEnvelope['result']).list)
        ? (payload as BybitEnvelope['result']).list!
        : []
      this.markets = data.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const instrument = item as Partial<BybitInstrument>
        if (instrument.status !== 'Trading' || typeof instrument.symbol !== 'string'
          || typeof instrument.baseCoin !== 'string' || typeof instrument.quoteCoin !== 'string') return []
        return [{
          id: { venue: 'bybit', marketType: 'spot', symbol: instrument.symbol },
          displayName: `${instrument.baseCoin}/${instrument.quoteCoin}`,
          capabilities: { timeframes: SUPPORTED_TIMEFRAMES, history: true, streaming: true },
        }]
      })
      this.setStatus('available')
    } catch {
      this.markets = []
      this.setStatus('error', 'Bybit Spot instruments are unavailable. Check public endpoint access.')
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
      const sourceRequest = request.timeframe === '3D'
        ? {
            ...request,
            timeframe: '1D' as const,
            limit: request.limit === undefined
              ? (request.from !== undefined && request.to !== undefined ? undefined : DEFAULT_LIMIT * 3 + 2)
              : request.limit * 3 + 2,
          }
        : request
      const source = await this.fetchHistory(sourceRequest, signal)
      const candles = request.timeframe === '3D'
        ? aggregateThreeDayCandles(source, Math.floor(this.now() / 1000))
        : source
      this.setStatus('available')
      return request.limit === undefined ? candles : candles.slice(-request.limit)
    } catch (error) {
      if (!signal.aborted) {
        this.setStatus(error instanceof MarketDataError && error.code === 'rate_limited' ? 'degraded' : 'error', 'Bybit Spot history is unavailable.')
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
    const topic = `kline.${BYBIT_BARS[streamTimeframe]}.${request.market.symbol}`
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
          currentSocket.send(JSON.stringify({ op: 'ping' }))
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
        this.setStatus('degraded', 'Bybit Spot stream disconnected; reconnecting.')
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
          this.setStatus('degraded', 'Bybit Spot backfill failed; live stream is active.')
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
            currentSocket.send(JSON.stringify({ op: 'subscribe', args: [topic] }))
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
            try {
              const payload = JSON.parse(data.toString()) as Record<string, unknown>
              if (payload.op === 'pong' || (payload.op === 'ping' && payload.ret_msg === 'pong')) {
                if (pongTimer) clearTimeout(pongTimer)
                pongTimer = undefined
                armHeartbeat(currentSocket, currentGeneration)
                return
              }
              if (payload.retCode !== undefined && payload.retCode !== 0) throw providerError('Bybit Spot stream returned an error.')
              armHeartbeat(currentSocket, currentGeneration)
              if (!Array.isArray(payload.data)) return
              for (const row of payload.data) {
                const candle = normalizeBybitCandle(row)
                if (buffering) emitStreamCandle(candle, buffered)
                else emitStreamCandle(candle, undefined)
              }
            } catch (error) {
              onError(error)
            }
          })
          currentSocket.on('error', () => {
            if (stopped || currentGeneration !== generation) return
            const error = providerError('Bybit Spot stream connection failed.')
            if (!initiallyOpened) reject(error)
            else {
              onError(error)
              this.setStatus('degraded', error.message)
              currentSocket.close()
            }
          })
          currentSocket.on('close', () => {
            if (stopped || currentGeneration !== generation) return
            if (!initiallyOpened) reject(providerError('Bybit Spot stream connection failed.'))
            else scheduleReconnect()
          })
        } catch {
          if (!initiallyOpened) reject(providerError('Bybit Spot stream connection failed.'))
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
    this.setStatus('degraded', 'Bybit Spot provider is stopped.')
  }

  onRateLimit(_market: MarketId, retryAfterMs?: number): void {
    this.setStatus('degraded', retryAfterMs === undefined
      ? 'Bybit Spot rate limit reached.'
      : `Bybit Spot rate limit reached; retry after ${Math.ceil(retryAfterMs / 1000)} seconds.`)
  }

  async onReconnect(_market: MarketId, _timeframe: Timeframe): Promise<void> {
    this.setStatus('connecting', 'Reconnecting to Bybit Spot.')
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
    let end = request.to === undefined ? undefined : request.to * 1000
    while (candles.size < limit) {
      const params = new URLSearchParams({
        category: 'spot',
        symbol: request.market.symbol,
        interval: BYBIT_BARS[request.timeframe],
        limit: String(PAGE_LIMIT),
      })
      if (request.from !== undefined) params.set('start', String(request.from * 1000))
      if (end !== undefined) params.set('end', String(end))
      const result = await this.request(`/v5/market/kline?${params}`, undefined, signal) as BybitEnvelope['result']
      const rows = Array.isArray(result.list) ? result.list : []
      if (rows.length === 0) break
      let oldestTime = Number.POSITIVE_INFINITY
      for (const row of rows) {
        const candle = normalizeBybitCandle(row)
        oldestTime = Math.min(oldestTime, candle.time * 1000)
        if ((request.from === undefined || candle.time >= request.from)
          && (request.to === undefined || candle.time <= request.to)) candles.set(candle.time, candle)
      }
      if (oldestTime === Number.POSITIVE_INFINITY || (request.from !== undefined && oldestTime <= request.from * 1000)) break
      if (rows.length < PAGE_LIMIT || candles.size >= limit) break
      const nextEnd = oldestTime - 1
      if (nextEnd <= 0 || (end !== undefined && nextEnd >= end)) throw providerError('Bybit returned a non-advancing history page.')
      end = nextEnd
    }
    const ordered = [...candles.values()].sort((left, right) => left.time - right.time)
    const nowSeconds = Math.floor(this.now() / 1000)
    const normalized = ordered.map((candle) => ({
      ...candle,
      isClosed: getBucketEnd(request.timeframe, candle.time) <= nowSeconds,
    }))
    return Number.isFinite(limit) ? normalized.slice(-limit) : normalized
  }

  private async request(path: string, query?: Record<string, string>, signal?: AbortSignal): Promise<unknown> {
    const url = new URL(`${this.restBaseUrl}${path}`)
    for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value)
    let response: Response
    try {
      response = await this.fetchImpl(url, signal ? { signal } : undefined)
    } catch (error) {
      if (signal?.aborted) throw error
      throw providerError()
    }
    if (response.status === 403) throw providerError('Bybit denied the public market data request.')
    if (response.status === 418 || response.status === 429) {
      const retryAfter = response.headers.get('retry-after')
      const retrySeconds = retryAfter === null ? undefined : Number(retryAfter)
      const retryAfterMs = retrySeconds !== undefined && Number.isFinite(retrySeconds) ? retrySeconds * 1000 : undefined
      this.onRateLimit({ venue: 'bybit', marketType: 'spot', symbol: '' }, retryAfterMs)
      throw new MarketDataError('rate_limited', 'Bybit rate limit reached.', 429, retryAfterMs)
    }
    if (!response.ok) throw providerError()
    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      throw providerError('Bybit returned malformed JSON.')
    }
    if (!payload || typeof payload !== 'object') throw providerError('Bybit returned a malformed response.')
    const envelope = payload as Partial<BybitEnvelope>
    if (envelope.retCode === 10006 || envelope.retCode === 10018) {
      const resetTimestamp = Number(response.headers.get('x-bapi-limit-reset-timestamp'))
      const retryAfterMs = Number.isFinite(resetTimestamp) && resetTimestamp > this.now() ? resetTimestamp - this.now() : undefined
      this.onRateLimit({ venue: 'bybit', marketType: 'spot', symbol: '' }, retryAfterMs)
      throw new MarketDataError('rate_limited', 'Bybit rate limit reached.', 429, retryAfterMs)
    }
    if (envelope.retCode !== 0 || !envelope.result || typeof envelope.result !== 'object') {
      throw providerError('Bybit returned a provider error.')
    }
    return envelope.result
  }

  private setStatus(status: MarketSourceStatus['status'], message?: string): void {
    this.sourceStatus = {
      venue: 'bybit',
      marketType: 'spot',
      status,
      ...(message ? { message } : {}),
      updatedAt: this.now(),
    }
  }
}
