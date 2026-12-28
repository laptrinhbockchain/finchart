import { describe, expect, it } from 'vitest'
import { createFixture, FIXTURE_GAP_INDEX } from './fixtures'
import { addBucket, getBucketStart, getBucketEnd, TIMEFRAMES, THREE_DAY_ANCHOR } from './timeframes'

describe('deterministic candle fixtures', () => {
  it('provides repeatable, valid OHLCV candles for every timeframe', () => {
    for (const timeframe of TIMEFRAMES) {
      const candles = createFixture(timeframe)

      expect(candles).toEqual(createFixture(timeframe))
      expect(candles).toHaveLength(159)
      expect(candles.every((candle) => candle.high >= Math.max(candle.open, candle.close))).toBe(true)
      expect(candles.every((candle) => candle.low <= Math.min(candle.open, candle.close))).toBe(true)
      expect(candles.every((candle) => candle.volume > 0)).toBe(true)
      expect(candles.every((candle, index) => index === 0 || candle.time > candles[index - 1]!.time)).toBe(true)

      const beforeGap = candles[FIXTURE_GAP_INDEX - 1]!
      const afterGap = candles[FIXTURE_GAP_INDEX]!
      expect(afterGap.time).toBe(addBucket(timeframe, getBucketEnd(timeframe, beforeGap.time), 1))
    }
  })

  it('uses the fixed UTC 3D anchor, Monday weeks, and calendar months', () => {
    const threeDayTime = Date.UTC(2025, 0, 5) / 1000
    expect(getBucketStart('3D', threeDayTime)).toBe(THREE_DAY_ANCHOR + 3 * 24 * 60 * 60)

    const sunday = Date.UTC(2025, 0, 5, 18) / 1000
    expect(new Date(getBucketStart('1W', sunday) * 1000).getUTCDay()).toBe(1)

    const monthEnd = Date.UTC(2025, 1, 28, 23, 59) / 1000
    expect(new Date(getBucketStart('1M', monthEnd) * 1000).toISOString()).toBe('2025-02-01T00:00:00.000Z')
  })
})
