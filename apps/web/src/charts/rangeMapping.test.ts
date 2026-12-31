import { describe, expect, it } from 'vitest'
import { createFixture } from './fixtures'
import { logicalRangeToTimeRange, mapVisibleRangeToHistory, timeRangeToLogicalRange } from './rangeMapping'
import { getBucketEnd } from './timeframes'

describe('mapVisibleRangeToHistory', () => {
  it('preserves a shared range outside shorter target history and reports both limits', () => {
    const candles = createFixture('15m')
    const start = candles[0]!.time
    const end = getBucketEnd('15m', candles.at(-1)!.time)

    expect(mapVisibleRangeToHistory(candles, '15m', { from: start - 3600, to: end + 3600 })).toEqual({
      range: { from: start - 3600, to: end + 3600 },
      availableStart: start,
      availableEnd: end,
      limitedBefore: true,
      limitedAfter: true,
    })
  })

  it('preserves the panned range when it crosses the newest candle', () => {
    const candles = createFixture('15m')
    const end = getBucketEnd('15m', candles.at(-1)!.time)
    const duration = 24 * 60 * 60

    expect(mapVisibleRangeToHistory(candles, '15m', { from: end - duration + 3600, to: end + 3600 })).toMatchObject({
      range: { from: end - duration + 3600, to: end + 3600 },
      limitedAfter: true,
    })
  })

  it('reports when the visible range reaches the start of available history', () => {
    const candles = createFixture('15m')
    const start = candles[0]!.time
    expect(mapVisibleRangeToHistory(candles, '15m', { from: start, to: start + 3600 }).limitedBefore).toBe(true)
  })

  it('preserves ranges that are entirely outside history', () => {
    const candles = createFixture('1h')
    const first = candles[0]!
    const last = candles.at(-1)!
    const end = getBucketEnd('1h', last.time)

    expect(mapVisibleRangeToHistory(candles, '1h', { from: first.time - 4 * 3600, to: first.time - 3600 }).range)
      .toEqual({ from: first.time - 4 * 3600, to: first.time - 3600 })
    expect(mapVisibleRangeToHistory(candles, '1h', { from: end + 3600, to: end + 4 * 3600 }).range)
      .toEqual({ from: end + 3600, to: end + 4 * 3600 })
  })

  it('preserves a weekly visible range beyond daily history', () => {
    const candles = createFixture('1D')
    const end = getBucketEnd('1D', candles.at(-1)!.time)
    const duration = 21 * 24 * 60 * 60

    expect(mapVisibleRangeToHistory(candles, '1D', { from: end + 3600, to: end + duration + 3600 }).range)
      .toEqual({ from: end + 3600, to: end + duration + 3600 })
  })

  it('returns no range when the target has no history', () => {
    expect(mapVisibleRangeToHistory([], '1D', { from: 100, to: 200 })).toMatchObject({
      range: null,
      limitedBefore: true,
      limitedAfter: true,
    })
  })

  it('round-trips logical ranges beyond both data edges', () => {
    const candles = createFixture('1D')
    const end = getBucketEnd('1D', candles.at(-1)!.time)
    const requested = { from: candles[0]!.time - 3 * 86400, to: end + 5 * 86400 }
    const logical = timeRangeToLogicalRange(candles, '1D', requested)

    expect(logical).not.toBeNull()
    expect(logicalRangeToTimeRange(candles, '1D', logical!)).toEqual(requested)
  })
})
