import {
  MarketDataError,
  getBucketEnd,
  getBucketStart,
  type Candle,
  type HistoryRequest,
  type MarketInstrument,
  type MarketSourceStatus,
  type Timeframe,
} from '@finchart/domain'
import type { MarketDataProvider } from '../provider.js'

const BOARD_NAMES = ['HOSE', 'HNX', 'UPCOM'] as const
const EQUITY_TIMEFRAMES: Timeframe[] = ['1D', '3D', '1W', '1M']
const PAGE_SIZE = 1000
const FIVE_YEARS_SECONDS = 5 * 366 * 86_400

type SsiEquityOptions = {
  apiKey?: string
  apiSecret?: string
  entitlementVerified?: boolean
  usageRightsVerified?: boolean
  verifiedBoards?: string[]
  adjustmentConvention?: 'raw' | 'adjusted'
  baseUrl?: string
  fetchImpl?: typeof fetch
  now?: () => number
}

type SsiCandleRow = {
  symbol?: unknown
  tradingDate?: unknown
  open?: unknown
  high?: unknown
  low?: unknown
  close?: unknown
  volume?: unknown
}

function providerError(message = 'SSI FastConnect request failed.'): MarketDataError {
  return new MarketDataError('provider_error', message, 502)
}

function number(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  if (typeof value === 'string' && value.trim() === '') return undefined
  const result = Number(value)
  return Number.isFinite(result) ? result : undefined
}

function dateString(timestamp: number): string {
  const date = new Date((timestamp + 7 * 3600) * 1000)
  return `${date.getUTCFullYear()}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCDate()).padStart(2, '0')}`
}

function parseTradingDate(value: unknown): number | undefined {
  if (typeof value !== 'string') return undefined
  const match = /^(\d{4})[-/](\d{2})[-/](\d{2})/.exec(value)
  if (!match) return undefined
  const [, year, month, day] = match
  const timestamp = Date.parse(`${year}-${month}-${day}T00:00:00+07:00`) / 1000
  return Number.isFinite(timestamp) ? timestamp : undefined
}

export function normalizeSsiEquityCandle(raw: SsiCandleRow): Candle {
  const time = parseTradingDate(raw.tradingDate)
  const open = number(raw.open)
  const high = number(raw.high)
  const low = number(raw.low)
  const close = number(raw.close)
  const volume = number(raw.volume)
  if (time === undefined || open === undefined || high === undefined || low === undefined || close === undefined
    || volume === undefined || volume < 0 || high < Math.max(open, close, low) || low > Math.min(open, close)) {
    throw providerError('SSI returned a malformed daily candle.')
  }
  return { time, open, high, low, close, volume, isClosed: true }
}

function rowsFrom(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  if (!payload || typeof payload !== 'object') throw providerError('SSI returned a malformed response.')
  const rows = (payload as { data?: unknown }).data
  if (!Array.isArray(rows)) throw providerError('SSI returned a malformed response.')
  return rows
}

function aggregate(candles: Candle[], timeframe: Timeframe, now: number): Candle[] {
  if (timeframe === '1D') return candles
  const buckets = new Map<number, Candle[]>()
  for (const candle of candles) {
    const time = getBucketStart(timeframe, candle.time, 'Asia/Ho_Chi_Minh')
    const bucket = buckets.get(time)
    if (bucket) bucket.push(candle)
    else buckets.set(time, [candle])
  }
  return [...buckets].map(([time, source]) => ({
    time,
    open: source[0]!.open,
    high: Math.max(...source.map((candle) => candle.high)),
    low: Math.min(...source.map((candle) => candle.low)),
    close: source.at(-1)!.close,
    volume: source.reduce((sum, candle) => sum + candle.volume, 0),
    isClosed: getBucketEnd(timeframe, time, 'Asia/Ho_Chi_Minh') <= now && source.every((candle) => candle.isClosed),
  })).sort((left, right) => left.time - right.time)
}

export class SsiEquityProvider implements MarketDataProvider {
  readonly id = 'ssi'
  private readonly options: SsiEquityOptions
  private readonly baseUrl: string
  private readonly fetchImpl: typeof fetch
  private readonly now: () => number
  private readonly cache = new Map<string, { candles: Candle[]; fetchedDay: string; stale?: boolean }>()
  private markets: MarketInstrument[] = []
  private token?: string
  private sourceStatus: MarketSourceStatus = {
    venue: 'ssi', marketType: 'equity', status: 'blocked',
    message: 'SSI equity updates require verified credentials, entitlement, data rights, board coverage, and adjustment convention.',
  }

  constructor(options: SsiEquityOptions = {}) {
    this.options = options
    this.baseUrl = (options.baseUrl ?? 'https://api.ssi.com.vn').replace(/\/$/, '')
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch
    this.now = options.now ?? Date.now
  }

  async initialize(): Promise<void> {
    const verifiedBoards = new Set((this.options.verifiedBoards ?? []).map((board) => board.toUpperCase()))
    const qualified = Boolean(this.options.apiKey && this.options.apiSecret && this.options.entitlementVerified
      && this.options.usageRightsVerified && this.options.adjustmentConvention
      && BOARD_NAMES.every((board) => verifiedBoards.has(board)))
    if (!qualified) return

    this.setStatus('connecting', 'Connecting to verified SSI FastConnect equity data.')
    try {
      const auth = await this.request('/api/v3/auth/token', { method: 'POST', body: JSON.stringify({
        apiKey: this.options.apiKey,
        apiSecret: this.options.apiSecret,
      }) }) as { accessToken?: unknown }
      if (typeof auth.accessToken !== 'string' || !auth.accessToken) throw providerError()
      this.token = auth.accessToken
      const discovered: MarketInstrument[] = []
      for (const board of BOARD_NAMES) {
        const payload = await this.request(`/api/v3/data/securitiesByBoard?board=${board}`)
        const rows = rowsFrom(payload)
        for (const row of rows) {
          if (!row || typeof row !== 'object') continue
          const item = row as { symbol?: unknown; ticker?: unknown; code?: unknown; name?: unknown }
          const symbol = [item.symbol, item.ticker, item.code].find((value) => typeof value === 'string')
          if (typeof symbol !== 'string' || !/^[A-Z0-9.-]+$/i.test(symbol.trim())) continue
          const normalized = symbol.trim().toUpperCase()
          discovered.push({
            id: { venue: 'ssi', marketType: 'equity', symbol: normalized },
            displayName: `${typeof item.name === 'string' && item.name.trim() ? item.name.trim() : normalized} · ${board}`,
            capabilities: { timeframes: EQUITY_TIMEFRAMES, history: true, streaming: false },
          })
        }
      }
      this.markets = [...new Map(discovered.map((market) => [market.id.symbol, market])).values()]
      if (this.markets.length === 0) throw providerError('SSI returned no verified Vietnamese equity instruments.')
      this.setStatus('available', `SSI daily data; ${this.options.adjustmentConvention} price convention verified.`)
    } catch {
      this.markets = []
      this.token = undefined
      this.setStatus('error', 'SSI FastConnect is unavailable. Check account credentials and verified API access.')
    }
  }

  listMarkets(): MarketInstrument[] {
    return [...this.markets]
  }

  getStatus(): MarketSourceStatus {
    return { ...this.sourceStatus }
  }

  async getHistory(request: HistoryRequest, signal: AbortSignal): Promise<Candle[]> {
    if (!this.token) {
      throw new MarketDataError('provider_error', this.sourceStatus.message ?? 'SSI equity access is not verified.', 503)
    }
    const market = this.markets.find((item) => item.id.symbol === request.market.symbol)
    if (!market) throw new MarketDataError('market_not_found', 'SSI equity instrument was not found.', 404)
    try {
      const key = market.id.symbol
      let cached = this.cache.get(key)
      const today = dateString(Math.floor(this.now() / 1000))
      if (!cached) {
        const from = request.from ?? Math.floor(this.now() / 1000) - FIVE_YEARS_SECONDS
        const to = request.to ?? Math.floor(this.now() / 1000)
        const candles = await this.fetchRange(key, from, to, signal)
        cached = { candles, fetchedDay: today, stale: false }
      } else {
        const earliest = cached.candles[0]?.time
        const latest = cached.candles.at(-1)?.time
        const additions: Candle[] = []
        if (request.from !== undefined && earliest !== undefined && request.from < earliest) {
          const olderTo = Math.min(request.to ?? earliest - 1, earliest - 1)
          if (request.from <= olderTo) additions.push(...await this.fetchRange(key, request.from, olderTo, signal))
        }
        if (request.to !== undefined && latest !== undefined && request.to > latest) {
          const newerFrom = Math.max(request.from ?? latest + 86_400, latest + 86_400)
          if (newerFrom <= request.to) additions.push(...await this.fetchRange(key, newerFrom, request.to, signal))
        } else if (cached.fetchedDay !== today && latest !== undefined && (request.to === undefined || request.to >= latest)) {
          additions.push(...await this.fetchRange(key, latest + 86_400, Math.floor(this.now() / 1000), signal))
        }
        cached = {
          candles: [...new Map([...cached.candles, ...additions].map((candle) => [candle.time, candle])).values()].sort((a, b) => a.time - b.time),
          fetchedDay: today,
          stale: false,
        }
      }
      this.cache.set(key, cached)
      const source = cached.candles.filter((candle) => (request.from === undefined || candle.time >= request.from!)
        && (request.to === undefined || candle.time <= request.to!))
      const candles = aggregate(source, request.timeframe, Math.floor(this.now() / 1000))
      this.setStatus(cached.stale ? 'degraded' : 'available', cached.stale
        ? 'SSI data may be stale; showing the last successful daily history.'
        : `SSI daily data; ${this.options.adjustmentConvention} price convention verified.`, cached.candles.at(-1)?.time)
      return request.limit === undefined ? candles : candles.slice(-request.limit)
    } catch (error) {
      const cached = this.cache.get(market.id.symbol)
      if (!signal.aborted && cached) {
        cached.fetchedDay = dateString(Math.floor(this.now() / 1000))
        cached.stale = true
        this.cache.set(market.id.symbol, cached)
        this.setStatus('degraded', 'SSI data may be stale; showing the last successful daily history.', cached.candles.at(-1)?.time)
        const source = cached.candles.filter((candle) => (request.from === undefined || candle.time >= request.from!)
          && (request.to === undefined || candle.time <= request.to!))
        const candles = aggregate(source, request.timeframe, Math.floor(this.now() / 1000))
        return request.limit === undefined ? candles : candles.slice(-request.limit)
      }
      if (!signal.aborted) this.setStatus('degraded', 'SSI data is unavailable and there is no cached daily history.', cached?.candles.at(-1)?.time)
      throw error
    }
  }

  async subscribe(): Promise<() => void> {
    throw new MarketDataError('invalid_request', 'SSI Vietnamese equities provide end-of-day history only.', 400)
  }

  private async fetchRange(symbol: string, from: number, to: number, signal: AbortSignal): Promise<Candle[]> {
    const candles: Candle[] = []
    for (let pageIndex = 1; ; pageIndex += 1) {
      const params = new URLSearchParams({
        symbol, from: `${dateString(from)} 00:00:00`, to: `${dateString(to)} 23:59:59`, timeFrame: '1d',
        pageIndex: String(pageIndex), pageSize: String(PAGE_SIZE),
      })
      const rows = rowsFrom(await this.request(`/api/v3/data/ohlc?${params}`, { signal }))
      candles.push(...rows.map((row) => normalizeSsiEquityCandle(row as SsiCandleRow))
        .filter((candle) => candle.time >= from && candle.time <= to))
      if (rows.length < PAGE_SIZE) break
    }
    return [...new Map(candles.map((candle) => [candle.time, candle])).values()].sort((a, b) => a.time - b.time)
  }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
        ...init.headers,
      },
    })
    if (!response.ok) {
      if (response.status === 429) throw new MarketDataError('rate_limited', 'SSI FastConnect rate limit reached.', 429)
      throw providerError()
    }
    try {
      return await response.json() as unknown
    } catch {
      throw providerError('SSI returned malformed JSON.')
    }
  }

  private setStatus(status: MarketSourceStatus['status'], message?: string, updatedAt?: number): void {
    this.sourceStatus = { venue: 'ssi', marketType: 'equity', status, message, ...(updatedAt === undefined ? {} : { updatedAt }) }
  }
}
