export const TIMEFRAMES = ['15m', '1h', '4h', '1D', '3D', '1W', '1M'] as const

export type Timeframe = (typeof TIMEFRAMES)[number]
export type MarketType = 'spot' | 'equity'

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
