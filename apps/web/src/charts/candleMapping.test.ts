import { describe, expect, it } from 'vitest'
import { findCandleAtTimestamp } from './candleMapping'
import { createFixture, FIXTURE_GAP_INDEX } from './fixtures'
import { getBucketEnd, TIMEFRAMES } from './timeframes'

describe('findCandleAtTimestamp', () => {
  it.each(TIMEFRAMES)('maps timestamps inside %s candles and respects interval boundaries', (timeframe) => {
    const candles = createFixture(timeframe)
    const candle = candles[25]!
    const end = getBucketEnd(timeframe, candle.time)

    expect(findCandleAtTimestamp(candles, timeframe, candle.time)).toEqual(candle)
    expect(findCandleAtTimestamp(candles, timeframe, end - 1)).toEqual(candle)
    expect(findCandleAtTimestamp(candles, timeframe, end)).toEqual(candles[26])
  })

  it.each(TIMEFRAMES)('does not map a missing %s candle to its neighbor', (timeframe) => {
    const candles = createFixture(timeframe)
    const beforeGap = candles[FIXTURE_GAP_INDEX - 1]!
    const afterGap = candles[FIXTURE_GAP_INDEX]!
    const missingStart = getBucketEnd(timeframe, beforeGap.time)

    expect(findCandleAtTimestamp(candles, timeframe, missingStart)).toBeNull()
    expect(findCandleAtTimestamp(candles, timeframe, afterGap.time)).toEqual(afterGap)
  })

  it('does not map timestamps outside available history', () => {
    const candles = createFixture('1h')

    expect(findCandleAtTimestamp(candles, '1h', candles[0]!.time - 1)).toBeNull()
    expect(findCandleAtTimestamp(candles, '1h', getBucketEnd('1h', candles.at(-1)!.time))).toBeNull()
  })

  it('maps Vietnamese equity timestamps using local calendar-day boundaries', () => {
    const start = Date.UTC(2025, 0, 1) / 1000 - 7 * 60 * 60
    const candle = {
      time: start,
      open: 10,
      high: 12,
      low: 9,
      close: 11,
      volume: 5,
      isClosed: true,
    }

    expect(findCandleAtTimestamp([candle], '1D', start + 86_399, 'Asia/Ho_Chi_Minh')).toEqual(candle)
    expect(findCandleAtTimestamp([candle], '1D', start + 86_400, 'Asia/Ho_Chi_Minh')).toBeNull()
  })
})
