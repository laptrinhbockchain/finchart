import { describe, expect, it } from 'vitest'
import {
  calculateFibonacciExtension,
  calculateFibonacciRetracement,
  calculatePositionRange,
  calculatePriceMeasurement,
  calculateTimeMeasurement,
  formatElapsedTime,
} from './drawingCalculations'

describe('financial drawing calculations', () => {
  it('calculates configured Fibonacci retracement and extension levels', () => {
    expect(calculateFibonacciRetracement([{ time: 1, price: 100 }, { time: 2, price: 200 }], [0, 0.5, 1])).toEqual([
      { ratio: 0, price: 100 }, { ratio: 0.5, price: 150 }, { ratio: 1, price: 200 },
    ])
    expect(calculateFibonacciRetracement([{ time: 2, price: 200 }, { time: 1, price: 100 }], [0.5])).toEqual([{ ratio: 0.5, price: 150 }])
    expect(calculateFibonacciExtension([
      { time: 1, price: 100 }, { time: 2, price: 200 }, { time: 3, price: 150 },
    ], [0.5, 1.5])).toEqual([{ ratio: 0.5, price: 200 }, { ratio: 1.5, price: 300 }])
    expect(calculateFibonacciRetracement([{ time: 1, price: 100 }, { time: 2, price: 200 }], [Number.POSITIVE_INFINITY])).toBeNull()
    expect(calculateFibonacciRetracement([{ time: 1, price: -Number.MAX_VALUE }, { time: 2, price: Number.MAX_VALUE }], [2])).toBeNull()
  })

  it('calculates long and short price risk, reward, percentages, and ratio', () => {
    const expected = { risk: 10, reward: 20, riskPercent: 10, rewardPercent: 20, rewardRisk: 2 }
    expect(calculatePositionRange('long', 100, 90, 120)).toEqual(expected)
    expect(calculatePositionRange('short', 100, 110, 80)).toEqual(expected)
    expect(calculatePositionRange('long', 100, 110, 120)).toBeNull()
    expect(calculatePositionRange('short', 100, 90, 80)).toBeNull()
    expect(calculatePositionRange('long', 100, 100, 120)).toBeNull()
    expect(calculatePositionRange('long', 0, -10, 20)).toMatchObject({ riskPercent: null, rewardPercent: null })
    expect(calculatePositionRange('long', 100, Number.NaN, 120)).toBeNull()
  })

  it('measures signed price deltas and absolute elapsed time in readable units', () => {
    expect(calculatePriceMeasurement(120, 100)).toMatchObject({ delta: -20, distance: 20 })
    expect(calculatePriceMeasurement(120, 100)?.percent).toBeCloseTo(-100 / 6, 12)
    expect(calculatePriceMeasurement(0, 10)).toEqual({ delta: 10, distance: 10, percent: null })
    expect(calculatePriceMeasurement(10, Number.POSITIVE_INFINITY)).toBeNull()
    expect(calculatePriceMeasurement(-Number.MAX_VALUE, Number.MAX_VALUE)).toBeNull()
    expect(calculateTimeMeasurement(90_061, 0)).toEqual({ seconds: 90_061, label: '1d 1h 1m 1s' })
    expect(calculateTimeMeasurement(Number.NaN, 0)).toBeNull()
    expect(formatElapsedTime(-172_800)).toBe('2d')
  })
})
