import { describe, expect, it } from 'vitest'
import {
  aggregateCandles,
  canonicalizeCandles,
  validateAggregationInput,
  type CandleAggregationOptions,
  type CandleSeries,
} from './candleAggregation'
import type { Candle } from './candleTypes'

const options: CandleAggregationOptions = {
  sourceTimeframe: '1h',
  targetTimeframe: '1D',
  calendar: 'UTC',
  asOf: Date.UTC(2026, 0, 2) / 1000,
}

const candle: Candle = {
  time: Date.UTC(2026, 0, 1) / 1000,
  open: 10,
  high: 13,
  low: 9,
  close: 12,
  volume: 5,
  isClosed: true,
}

const series: CandleSeries = { volumeUnit: 'BTC', candles: [candle] }

describe('validateAggregationInput', () => {
  it('accepts aligned, valid source candles and an explicit volume unit', () => {
    expect(() => validateAggregationInput(series, options)).not.toThrow()
  })

  it.each([
    ['same timeframe', { ...options, targetTimeframe: '1h' as const }],
    ['overlapping 3D to week', { ...options, sourceTimeframe: '3D' as const, targetTimeframe: '1W' as const }],
  ])('rejects an incompatible %s interval', (_name, invalidOptions) => {
    expect(() => validateAggregationInput(series, invalidOptions)).toThrow(/Incompatible source interval/)
  })

  it.each([
    ['non-finite timestamp', { ...candle, time: Number.NaN }, /Invalid candle timestamp/],
    ['misaligned timestamp', { ...candle, time: candle.time + 1 }, /not aligned to 1h/],
    ['non-finite OHLCV', { ...candle, close: Number.POSITIVE_INFINITY }, /non-finite OHLCV/],
    ['negative volume', { ...candle, volume: -1 }, /negative volume/],
    ['invalid high', { ...candle, high: 11 }, /invalid OHLC bounds/],
    ['invalid low', { ...candle, low: 13 }, /invalid OHLC bounds/],
    ['missing closure state', { ...candle, isClosed: undefined as unknown as boolean }, /invalid closure status/],
  ])('rejects a %s candle with a useful error', (_name, invalidCandle, expectedError) => {
    expect(() => validateAggregationInput({ volumeUnit: 'BTC', candles: [invalidCandle] }, options)).toThrow(expectedError)
  })

  it('rejects invalid evaluation time and missing volume unit', () => {
    expect(() => validateAggregationInput(series, { ...options, asOf: Number.NaN })).toThrow(/evaluation time/)
    expect(() => validateAggregationInput({ volumeUnit: ' ', candles: [] }, options)).toThrow(/Volume unit/)
  })
})

describe('canonicalizeCandles', () => {
  it('keeps the last candle for each timestamp and returns candles in time order', () => {
    const earlier = { ...candle, time: candle.time - 3600, close: 11 }
    const updatedOpen = { ...candle, close: 13, isClosed: false }
    const later = { ...candle, time: candle.time + 3600, close: 14 }
    const input = [later, candle, earlier, updatedOpen]

    expect(canonicalizeCandles(input)).toEqual([earlier, updatedOpen, later])
    expect(input).toEqual([later, candle, earlier, updatedOpen])
  })
})

describe('aggregateCandles', () => {
  it('produces DATA-01 OHLCV values from chronologically sorted source candles', () => {
    const source: Candle[] = [
      { ...candle, time: candle.time + 7200, open: 14, high: 16, low: 12, close: 13, volume: 3 },
      { ...candle, time: candle.time + 3600, open: 12, high: 15, low: 11, close: 14, volume: 7 },
      candle,
    ]
    const result = aggregateCandles({ volumeUnit: 'BTC', candles: source }, {
      ...options,
      targetTimeframe: '4h',
      asOf: Date.UTC(2026, 0, 2) / 1000,
    })

    expect(result).toEqual({
      volumeUnit: 'BTC',
      candles: [{
        time: candle.time,
        open: 10,
        high: 16,
        low: 9,
        close: 13,
        volume: 15,
        isClosed: true,
      }],
    })
  })

  it('keeps an empty daily bucket absent between source candles', () => {
    const firstDay = Date.UTC(2025, 0, 1) / 1000
    const thirdDay = Date.UTC(2025, 0, 3) / 1000
    const daily = (time: number, close: number): Candle => ({
      time,
      open: close - 1,
      high: close + 1,
      low: close - 2,
      close,
      volume: 10,
      isClosed: true,
    })
    const result = aggregateCandles({ volumeUnit: 'shares', candles: [daily(firstDay, 10), daily(thirdDay, 12)] }, {
      sourceTimeframe: '4h',
      targetTimeframe: '1D',
      calendar: 'UTC',
      asOf: Date.UTC(2025, 0, 5) / 1000,
    })

    expect(result.candles.map((item) => item.time)).toEqual([firstDay, thirdDay])
  })

  it('uses one updated open candle when the source repeats a timestamp', () => {
    const updated = { ...candle, close: 13, high: 14, volume: 8, isClosed: false }
    const result = aggregateCandles({ volumeUnit: 'BTC', candles: [candle, updated] }, {
      ...options,
      targetTimeframe: '4h',
    })

    expect(result.candles).toEqual([{
      time: candle.time,
      open: 10,
      high: 14,
      low: 9,
      close: 13,
      volume: 8,
      isClosed: false,
    }])
  })

  it('rejects the whole source before returning a partial aggregate', () => {
    const invalid = { ...candle, time: candle.time + 3600, close: 20 }
    expect(() => aggregateCandles({ volumeUnit: 'BTC', candles: [candle, invalid] }, {
      ...options,
      targetTimeframe: '4h',
    })).toThrow(`Candle at ${invalid.time} has invalid OHLC bounds`)
  })

  it('does not synthesize a Vietnamese equity candle for an empty local date', () => {
    const offset = 7 * 60 * 60
    const firstDay = Date.UTC(2025, 0, 1) / 1000 - offset
    const thirdDay = Date.UTC(2025, 0, 3) / 1000 - offset
    const daily = (time: number): Candle => ({ ...candle, time, isClosed: true })
    const result = aggregateCandles({ volumeUnit: 'shares', candles: [daily(firstDay), daily(thirdDay)] }, {
      sourceTimeframe: '4h',
      targetTimeframe: '1D',
      calendar: 'Asia/Ho_Chi_Minh',
      asOf: Date.UTC(2025, 0, 5) / 1000,
    })

    expect(result.candles.map((item) => item.time)).toEqual([firstDay, thirdDay])
  })

  it.each([
    ['UTC', 'UTC' as const, 0],
    ['Vietnam local dates', 'Asia/Ho_Chi_Minh' as const, 7 * 60 * 60],
  ])('aggregates daily candles across year boundaries using %s buckets', (_name, calendar, offset) => {
    const days = [
      [2025, 11, 30],
      [2025, 11, 31],
      [2026, 0, 1],
      [2026, 0, 2],
      [2026, 0, 6],
    ] as const
    const candles: Candle[] = days.map(([year, month, day], index) => ({
      time: Date.UTC(year, month, day) / 1000 - offset,
      open: 10 + index,
      high: 12 + index,
      low: 9 + index,
      close: 11 + index,
      volume: 5,
      isClosed: true,
    }))
    const asOf = Date.UTC(2026, 0, 10) / 1000
    const aggregate = (targetTimeframe: '3D' | '1W' | '1M') => aggregateCandles({ volumeUnit: 'shares', candles }, {
      sourceTimeframe: '1D',
      targetTimeframe,
      calendar,
      asOf,
    }).candles.map((item) => item.time)

    expect(aggregate('3D')).toEqual([
      Date.UTC(2025, 11, 30) / 1000 - offset,
      Date.UTC(2026, 0, 2) / 1000 - offset,
      Date.UTC(2026, 0, 5) / 1000 - offset,
    ])
    expect(aggregate('1W')).toEqual([
      Date.UTC(2025, 11, 29) / 1000 - offset,
      Date.UTC(2026, 0, 5) / 1000 - offset,
    ])
    expect(aggregate('1M')).toEqual([
      Date.UTC(2025, 11, 1) / 1000 - offset,
      Date.UTC(2026, 0, 1) / 1000 - offset,
    ])
  })

  it('returns an empty series for empty input', () => {
    expect(aggregateCandles({ volumeUnit: 'BTC', candles: [] }, options)).toEqual({ volumeUnit: 'BTC', candles: [] })
  })

  it('keeps a bucket open when its end boundary is after asOf', () => {
    const result = aggregateCandles({ volumeUnit: 'BTC', candles: [candle] }, {
      ...options,
      targetTimeframe: '4h',
      asOf: candle.time + 2 * 60 * 60,
    })

    expect(result.candles[0]!.isClosed).toBe(false)
  })

  it('keeps a completed bucket open when any source candle is still open', () => {
    const result = aggregateCandles({ volumeUnit: 'BTC', candles: [{ ...candle, isClosed: false }] }, {
      ...options,
      targetTimeframe: '4h',
      asOf: candle.time + 5 * 60 * 60,
    })

    expect(result.candles[0]!.isClosed).toBe(false)
  })
})
