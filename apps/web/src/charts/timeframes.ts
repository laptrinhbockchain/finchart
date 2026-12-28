export { TIMEFRAMES } from '@finchart/domain'
export type { Timeframe } from '@finchart/domain'
import type { Timeframe } from '@finchart/domain'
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
