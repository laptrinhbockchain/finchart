export const TIMEFRAMES = ['15m', '1h', '4h', '1D', '3D', '1W', '1M'] as const

export type Timeframe = (typeof TIMEFRAMES)[number]
export type MarketType = 'spot' | 'equity'
export type MarketCalendar = 'UTC' | 'Asia/Ho_Chi_Minh'

const DAY_SECONDS = 24 * 60 * 60
const VIETNAM_OFFSET_SECONDS = 7 * 60 * 60
export const THREE_DAY_ANCHOR = Date.UTC(2025, 0, 1) / 1000
export const VIETNAM_THREE_DAY_ANCHOR = THREE_DAY_ANCHOR - VIETNAM_OFFSET_SECONDS

function calendarOffset(calendar: MarketCalendar): number {
  return calendar === 'Asia/Ho_Chi_Minh' ? VIETNAM_OFFSET_SECONDS : 0
}

const FIXED_INTERVALS: Partial<Record<Timeframe, number>> = {
  '15m': 15 * 60,
  '1h': 60 * 60,
  '4h': 4 * 60 * 60,
  '1D': DAY_SECONDS,
  '3D': 3 * DAY_SECONDS,
  '1W': 7 * DAY_SECONDS,
}

export function getBucketStart(timeframe: Timeframe, timestamp: number, calendar: MarketCalendar = 'UTC'): number {
  const offset = calendarOffset(calendar)
  const calendarTimestamp = timestamp + offset
  if (timeframe === '1M') {
    const date = new Date(calendarTimestamp * 1000)
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 1000 - offset
  }
  if (timeframe === '1W') {
    const date = new Date(calendarTimestamp * 1000)
    const daysSinceMonday = (date.getUTCDay() + 6) % 7
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday) / 1000 - offset
  }
  const interval = FIXED_INTERVALS[timeframe]!
  const anchor = timeframe === '3D' ? THREE_DAY_ANCHOR : 0
  return anchor + Math.floor((calendarTimestamp - anchor) / interval) * interval - offset
}

export function addBucket(timeframe: Timeframe, timestamp: number, count: number, calendar: MarketCalendar = 'UTC'): number {
  const offset = calendarOffset(calendar)
  if (timeframe === '1M') {
    const date = new Date((timestamp + offset) * 1000)
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1) / 1000 - offset
  }
  return timestamp + FIXED_INTERVALS[timeframe]! * count
}

export function getBucketEnd(timeframe: Timeframe, bucketStart: number, calendar: MarketCalendar = 'UTC'): number {
  return addBucket(timeframe, bucketStart, 1, calendar)
}

export type MarketId = {
  venue: string
  marketType: MarketType
  symbol: string
}

export type Candle = {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
  isClosed: boolean
}

export type ProviderCapabilities = {
  timeframes: Timeframe[]
  history: boolean
  streaming: boolean
  maxHistoryLimit?: number
}

export type MarketInstrument = {
  id: MarketId
  displayName: string
  capabilities: ProviderCapabilities
}

export type MarketSourceStatus = {
  venue: string
  marketType: MarketType
  status: 'connecting' | 'available' | 'degraded' | 'error' | 'blocked'
  message?: string
  updatedAt?: number
}

export type HistoryRequest = {
  market: MarketId
  timeframe: Timeframe
  from?: number
  to?: number
  limit?: number
}

export type StreamEvent = {
  type: 'candle'
  subscriptionId: string
  market: MarketId
  timeframe: Timeframe
  candle: Candle
}

export type MarketDataErrorCode =
  | 'invalid_request'
  | 'market_not_found'
  | 'unsupported_timeframe'
  | 'provider_error'
  | 'rate_limited'
  | 'internal_error'

export class MarketDataError extends Error {
  constructor(
    public readonly code: MarketDataErrorCode,
    message: string,
    public readonly statusCode = 502,
    public readonly retryAfterMs?: number,
  ) {
    super(message)
    this.name = 'MarketDataError'
  }
}

export type PublicMarketDataError = {
  type: 'error'
  subscriptionId?: string
  error: {
    code: MarketDataErrorCode
    message: string
    retryAfterMs?: number
  }
}

export function marketKey(market: MarketId): string {
  return JSON.stringify([market.venue, market.marketType, market.symbol])
}

export function isTimeframe(value: unknown): value is Timeframe {
  return typeof value === 'string' && TIMEFRAMES.includes(value as Timeframe)
}
