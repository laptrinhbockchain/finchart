import { getBucketEnd, type Timeframe } from './timeframes'
import type { SampleCandle } from './fixtures'
import type { TimeRange } from './syncCoordinator'

export type VisibleRangeMapping = {
  range: TimeRange | null
  availableStart: number | null
  availableEnd: number | null
  limitedBefore: boolean
  limitedAfter: boolean
}

export function mapVisibleRangeToHistory(
  candles: readonly SampleCandle[],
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
  const from = Math.max(requested.from, availableStart)
  const to = Math.min(requested.to, availableEnd)

  if (from < to) {
    return { range: { from, to }, availableStart, availableEnd, limitedBefore, limitedAfter }
  }

  if (requested.to <= availableStart) {
    return {
      range: { from: availableStart, to: getBucketEnd(timeframe, first.time) },
      availableStart,
      availableEnd,
      limitedBefore: true,
      limitedAfter: false,
    }
  }

  return {
    range: { from: last.time, to: availableEnd },
    availableStart,
    availableEnd,
    limitedBefore: false,
    limitedAfter: true,
  }
}
