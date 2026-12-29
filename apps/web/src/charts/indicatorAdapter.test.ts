import { describe, expect, it } from 'vitest'
import type { Candle } from '@finchart/domain'
import { calculateIndicator, createIndicatorInstance, INDICATOR_OPTIONS, INDICATOR_TOLERANCE } from './indicatorAdapter'

function candle(time: number, close: number): Candle {
  return { time, open: close, high: close, low: close, close, volume: close * 10, isClosed: time < 5 }
}

describe('indicator adapter', () => {
  it('exposes the seven supported kinds with usable parameter defaults', () => {
    expect(INDICATOR_OPTIONS.map((option) => option.kind)).toEqual(['sma', 'ema', 'rsi', 'macd', 'bb', 'atr', 'volume'])
    expect(createIndicatorInstance('sma', 'sma-default').length).toBe(9)
    expect(createIndicatorInstance('macd', 'macd-default')).toMatchObject({ fastLength: 12, slowLength: 26, signalLength: 9 })
  })

  it('calculates a 3-period SMA as 2, 3, 4 after warm-up', async () => {
    const sma = createIndicatorInstance('sma', 'sma-1')
    sma.length = 3
    const result = await calculateIndicator(sma, [1, 2, 3, 4, 5].map((close) => candle(close, close)))
    const values = result?.plots.plot0.map((point) => point.value).filter((value): value is number => Number.isFinite(value))

    expect(values).toHaveLength(3)
    expect(values?.[0]).toBeCloseTo(2, 8)
    expect(values?.[1]).toBeCloseTo(3, 8)
    expect(values?.[2]).toBeCloseTo(4, 8)
    expect(Math.abs((values?.[0] ?? 0) - 2)).toBeLessThanOrEqual(INDICATOR_TOLERANCE)
    expect(result?.plots.plot0.slice(0, 2).every((point) => !Number.isFinite(point.value))).toBe(true)
  })

  it('recalculates the changed open candle and appended closed candle without duplicate times', async () => {
    const sma = createIndicatorInstance('sma', 'sma-2')
    sma.length = 3
    const updated = [candle(1, 1), candle(2, 2), candle(3, 4), candle(4, 5), candle(5, 6)]
    const result = await calculateIndicator(sma, updated)
    const points = result?.plots.plot0.filter((point) => Number.isFinite(point.value)) ?? []
    const values = points.map((point) => point.value as number)

    expect(points.map((point) => point.time)).toEqual([3, 4, 5])
    expect(values).toHaveLength(new Set(points.map((point) => point.time)).size)
    expect(values[0]).toBeCloseTo(7 / 3, 8)
    expect(Math.abs(values[0] - 7 / 3)).toBeLessThanOrEqual(INDICATOR_TOLERANCE)
    expect(values[1]).toBeCloseTo(11 / 3, 8)
    expect(values[2]).toBeCloseTo(5, 8)
  })

  it('keeps insufficient warm-up values unavailable', async () => {
    const ema = createIndicatorInstance('ema', 'ema-1')
    ema.length = 5
    const result = await calculateIndicator(ema, [candle(1, 10), candle(2, 11)])

    expect(result?.plots.plot0.every((point) => !Number.isFinite(point.value))).toBe(true)
  })

  it('does not fabricate bars for a missing candle timestamp', async () => {
    const sma = createIndicatorInstance('sma', 'sma-gap')
    sma.length = 2
    const result = await calculateIndicator(sma, [candle(1, 10), candle(2, 12), candle(4, 14), candle(5, 16)])

    expect(result?.plots.plot0.map((point) => point.time)).toEqual([1, 2, 4, 5])
    expect(result?.plots.plot0.some((point) => point.time === 3)).toBe(false)
  })
})
