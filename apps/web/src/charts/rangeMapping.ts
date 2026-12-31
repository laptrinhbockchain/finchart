import { getBucketEnd, type Timeframe } from './timeframes'
import type { Candle } from '@finchart/domain'
import type { TimeRange } from './syncCoordinator'

export type VisibleRangeMapping = {
  range: TimeRange | null
  availableStart: number | null
  availableEnd: number | null
  limitedBefore: boolean
  limitedAfter: boolean
}

export type LogicalRange = { from: number; to: number }

function bucketStep(candles: readonly Candle[], timeframe: Timeframe, index: number): number {
  const candle = candles[Math.min(candles.length - 1, Math.max(0, index))]!
  return getBucketEnd(timeframe, candle.time) - candle.time
}

function timestampToLogical(candles: readonly Candle[], timeframe: Timeframe, timestamp: number): number {
  const lastIndex = candles.length - 1
  if (timestamp <= candles[0]!.time) return (timestamp - candles[0]!.time) / bucketStep(candles, timeframe, 0)
  if (timestamp >= candles[lastIndex]!.time) return lastIndex + (timestamp - candles[lastIndex]!.time) / bucketStep(candles, timeframe, lastIndex)

  let low = 0
  let high = lastIndex
  while (low + 1 < high) {
    const middle = Math.floor((low + high) / 2)
    if (candles[middle]!.time <= timestamp) low = middle
    else high = middle
  }
  const left = candles[low]!.time
  const right = candles[high]!.time
  return low + (timestamp - left) / (right - left)
}

function logicalToTimestamp(candles: readonly Candle[], timeframe: Timeframe, logical: number): number {
  const lastIndex = candles.length - 1
  if (logical <= 0) return candles[0]!.time + logical * bucketStep(candles, timeframe, 0)
  if (logical >= lastIndex) return candles[lastIndex]!.time + (logical - lastIndex) * bucketStep(candles, timeframe, lastIndex)

  const leftIndex = Math.floor(logical)
  const rightIndex = Math.ceil(logical)
  const fraction = logical - leftIndex
  const left = candles[leftIndex]!.time
  const right = candles[rightIndex]!.time
  return left + fraction * (right - left)
}

export function timeRangeToLogicalRange(candles: readonly Candle[], timeframe: Timeframe, range: TimeRange): LogicalRange | null {
  if (candles.length === 0) return null
  return {
    from: timestampToLogical(candles, timeframe, range.from),
    to: timestampToLogical(candles, timeframe, range.to),
  }
}

export function logicalRangeToTimeRange(candles: readonly Candle[], timeframe: Timeframe, range: LogicalRange): TimeRange | null {
  if (candles.length === 0) return null
  return {
    from: logicalToTimestamp(candles, timeframe, range.from),
    to: logicalToTimestamp(candles, timeframe, range.to),
  }
}

export function mapVisibleRangeToHistory(
  candles: readonly Candle[],
  timeframe: Timeframe,
  requested: TimeRange,
): VisibleRangeMapping {
  if (candles.length === 0) {
    return {
      range: null,
      availableStart: null,
      availableEnd: null,
      limitedBefore: true,
      limitedAfter: true,
    }
  }

  const first = candles[0]!
  const last = candles[candles.length - 1]!
  const availableStart = first.time
  const availableEnd = getBucketEnd(timeframe, last.time)
  const limitedBefore = requested.from <= availableStart
  const limitedAfter = requested.to > availableEnd

  return { range: requested, availableStart, availableEnd, limitedBefore, limitedAfter }
}
