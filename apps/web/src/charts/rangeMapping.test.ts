import { describe, expect, it } from 'vitest'
import { createFixture } from './fixtures'
import { mapVisibleRangeToHistory } from './rangeMapping'
import { getBucketEnd } from './timeframes'

describe('mapVisibleRangeToHistory', () => {
  it('clips a shared range to shorter target history and reports both limits', () => {
    const candles = createFixture('15m')
    const start = candles[0]!.time
    const end = getBucketEnd('15m', candles.at(-1)!.time)

    expect(mapVisibleRangeToHistory(candles, '15m', { from: start - 3600, to: end + 3600 })).toEqual({
      range: { from: start, to: end },
      availableStart: start,
      availableEnd: end,
      limitedBefore: true,
      limitedAfter: true,
    })
  })

  it('reports when the visible range reaches the start of available history', () => {
    const candles = createFixture('15m')
    const start = candles[0]!.time
    expect(mapVisibleRangeToHistory(candles, '15m', { from: start, to: start + 3600 }).limitedBefore).toBe(true)
  })

  it('shows the nearest available candle when the range is entirely outside history', () => {
    const candles = createFixture('1h')
    const first = candles[0]!
    const last = candles.at(-1)!

    expect(mapVisibleRangeToHistory(candles, '1h', { from: first.time - 7200, to: first.time - 3600 }).range)
      .toEqual({ from: first.time, to: getBucketEnd('1h', first.time) })
    expect(mapVisibleRangeToHistory(candles, '1h', { from: getBucketEnd('1h', last.time) + 3600, to: getBucketEnd('1h', last.time) + 7200 }).range)
      .toEqual({ from: last.time, to: getBucketEnd('1h', last.time) })
  })

  it('returns no range when the target has no history', () => {
    expect(mapVisibleRangeToHistory([], '1D', { from: 100, to: 200 })).toMatchObject({
      range: null,
      limitedBefore: true,
      limitedAfter: true,
    })
  })
})
