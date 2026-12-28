import { describe, expect, it } from 'vitest'
import { createFixture, FIXTURE_GAP_INDEX } from './fixtures'
import {
  addBucket,
  getBucketStart,
  getBucketEnd,
  TIMEFRAMES,
  THREE_DAY_ANCHOR,
  VIETNAM_THREE_DAY_ANCHOR,
} from './timeframes'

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

  it('uses Vietnam local dates for 3D, Monday weeks, and calendar months across year changes', () => {
    const vietnamCalendar = 'Asia/Ho_Chi_Minh'
    expect(VIETNAM_THREE_DAY_ANCHOR).toBe(Date.UTC(2024, 11, 31, 17) / 1000)
    expect(getBucketStart('3D', Date.UTC(2025, 0, 4, 17) / 1000, vietnamCalendar))
      .toBe(Date.UTC(2025, 0, 3, 17) / 1000)

    const newYear = Date.UTC(2026, 0, 1, 2) / 1000
    expect(new Date((getBucketStart('1W', newYear, vietnamCalendar) + 7 * 60 * 60) * 1000).toISOString())
      .toBe('2025-12-29T00:00:00.000Z')

    const localMonthEnd = Date.UTC(2026, 0, 31, 16, 59) / 1000
    expect(getBucketStart('1M', localMonthEnd, vietnamCalendar)).toBe(Date.UTC(2025, 11, 31, 17) / 1000)
    expect(getBucketEnd('1M', getBucketStart('1M', localMonthEnd, vietnamCalendar), vietnamCalendar))
      .toBe(Date.UTC(2026, 0, 31, 17) / 1000)
  })

  it('uses the UTC calendar around year changes', () => {
    const newYear = Date.UTC(2026, 0, 1, 2) / 1000
    expect(getBucketStart('1W', newYear)).toBe(Date.UTC(2025, 11, 29) / 1000)
    expect(getBucketStart('1M', newYear)).toBe(Date.UTC(2026, 0, 1) / 1000)
    expect(addBucket('1M', getBucketStart('1M', newYear), 1)).toBe(Date.UTC(2026, 1, 1) / 1000)
    const yearEnd = Date.UTC(2025, 11, 31, 23, 59) / 1000
    expect(getBucketStart('3D', yearEnd)).toBe(Date.UTC(2025, 11, 30) / 1000)
  })

  it('keeps the 3D anchor stable across the Vietnamese calendar year boundary', () => {
    const yearEnd = Date.UTC(2025, 11, 31, 16, 59) / 1000
    expect(getBucketStart('3D', yearEnd, 'Asia/Ho_Chi_Minh')).toBe(Date.UTC(2025, 11, 29, 17) / 1000)
  })
})
