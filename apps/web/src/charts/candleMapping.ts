import { getBucketEnd, type MarketCalendar, type Timeframe } from './timeframes'
import type { SampleCandle } from './fixtures'

export function findCandleAtTimestamp(
  candles: readonly SampleCandle[],
  timeframe: Timeframe,
  timestamp: number,
  calendar: MarketCalendar = 'UTC',
): SampleCandle | null {
  let low = 0
  let high = candles.length - 1
  let candidate = -1

  while (low <= high) {
    const middle = Math.floor((low + high) / 2)
    if (candles[middle]!.time <= timestamp) {
      candidate = middle
      low = middle + 1
    } else {
      high = middle - 1
    }
  }

  if (candidate < 0) return null

  const candle = candles[candidate]!
  return timestamp < getBucketEnd(timeframe, candle.time, calendar) ? candle : null
}
