export const TIMEFRAMES = ['15m', '1h', '4h', '1D', '3D', '1W', '1M'] as const

export type Timeframe = (typeof TIMEFRAMES)[number]

const DAY_SECONDS = 24 * 60 * 60
export const THREE_DAY_ANCHOR = Date.UTC(2025, 0, 1) / 1000

const FIXED_INTERVALS: Partial<Record<Timeframe, number>> = {
  '15m': 15 * 60,
  '1h': 60 * 60,
  '4h': 4 * 60 * 60,
  '1D': DAY_SECONDS,
  '3D': 3 * DAY_SECONDS,
  '1W': 7 * DAY_SECONDS,
}

export function getBucketStart(timeframe: Timeframe, timestamp: number): number {
  if (timeframe === '1M') {
    const date = new Date(timestamp * 1000)
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 1000
  }

  if (timeframe === '1W') {
    const date = new Date(timestamp * 1000)
    const daysSinceMonday = (date.getUTCDay() + 6) % 7
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday) / 1000
  }

  const interval = FIXED_INTERVALS[timeframe]!
  const anchor = timeframe === '3D' ? THREE_DAY_ANCHOR : 0
  return anchor + Math.floor((timestamp - anchor) / interval) * interval
}

export function addBucket(timeframe: Timeframe, timestamp: number, count: number): number {
  if (timeframe === '1M') {
    const date = new Date(timestamp * 1000)
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1) / 1000
  }

  return timestamp + FIXED_INTERVALS[timeframe]! * count
}

export function getBucketEnd(timeframe: Timeframe, bucketStart: number): number {
  return addBucket(timeframe, bucketStart, 1)
}
