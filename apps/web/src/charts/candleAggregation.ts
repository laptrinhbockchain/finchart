import type { Candle } from './candleTypes'
import { getBucketEnd, getBucketStart, type MarketCalendar, type Timeframe } from './timeframes'

export type CandleSeries = {
  volumeUnit: string
  candles: readonly Candle[]
}

export type CandleAggregationOptions = {
  sourceTimeframe: Timeframe
  targetTimeframe: Timeframe
  calendar: MarketCalendar
  asOf: number
}

export function canonicalizeCandles(candles: readonly Candle[]): Candle[] {
  const byTimestamp = new Map<number, Candle>()
  for (const candle of candles) byTimestamp.set(candle.time, { ...candle })
  return [...byTimestamp.values()].sort((left, right) => left.time - right.time)
}

const ALLOWED_TARGETS: Record<Timeframe, readonly Timeframe[]> = {
  '15m': ['1h', '4h', '1D', '3D', '1W', '1M'],
  '1h': ['4h', '1D', '3D', '1W', '1M'],
  '4h': ['1D', '3D', '1W', '1M'],
  '1D': ['3D', '1W', '1M'],
  '3D': [],
  '1W': [],
  '1M': [],
}

export function validateAggregationInput(series: CandleSeries, options: CandleAggregationOptions): void {
  if (!ALLOWED_TARGETS[options.sourceTimeframe]?.includes(options.targetTimeframe)) {
    throw new Error(`Incompatible source interval ${options.sourceTimeframe} for target ${options.targetTimeframe}`)
  }

  if (options.calendar !== 'UTC' && options.calendar !== 'Asia/Ho_Chi_Minh') {
    throw new Error(`Unsupported market calendar: ${String(options.calendar)}`)
  }

  if (!Number.isFinite(options.asOf)) {
    throw new Error(`Invalid evaluation time: ${String(options.asOf)}`)
  }

  if (typeof series.volumeUnit !== 'string' || series.volumeUnit.trim() === '') {
    throw new Error('Volume unit must be a non-empty string')
  }

  for (const candle of series.candles) {
    if (!Number.isFinite(candle.time)) {
      throw new Error(`Invalid candle timestamp: ${String(candle.time)}`)
    }
    if (getBucketStart(options.sourceTimeframe, candle.time, options.calendar) !== candle.time) {
      throw new Error(`Candle timestamp ${candle.time} is not aligned to ${options.sourceTimeframe} in ${options.calendar}`)
    }
    if (![candle.open, candle.high, candle.low, candle.close, candle.volume].every(Number.isFinite)) {
      throw new Error(`Candle at ${candle.time} contains a non-finite OHLCV value`)
    }
    if (candle.volume < 0) {
      throw new Error(`Candle at ${candle.time} has negative volume`)
    }
    if (candle.high < Math.max(candle.open, candle.close) || candle.low > Math.min(candle.open, candle.close) || candle.high < candle.low) {
      throw new Error(`Candle at ${candle.time} has invalid OHLC bounds`)
    }
    if (typeof candle.isClosed !== 'boolean') {
      throw new Error(`Candle at ${candle.time} has an invalid closure status`)
    }
  }
}

export function aggregateCandles(series: CandleSeries, options: CandleAggregationOptions): CandleSeries {
  validateAggregationInput(series, options)
  const buckets = new Map<number, Candle[]>()

  for (const candle of canonicalizeCandles(series.candles)) {
    const bucketStart = getBucketStart(options.targetTimeframe, candle.time, options.calendar)
    const bucket = buckets.get(bucketStart)
    if (bucket) bucket.push(candle)
    else buckets.set(bucketStart, [candle])
  }

  const candles = [...buckets.entries()].map(([time, sourceCandles]) => {
    const first = sourceCandles[0]!
    const last = sourceCandles.at(-1)!
    const volume = sourceCandles.reduce((total, candle) => total + candle.volume, 0)
    if (!Number.isFinite(volume)) throw new Error(`Aggregated volume overflow in bucket ${time}`)

    return {
      time,
      open: first.open,
      high: Math.max(...sourceCandles.map((candle) => candle.high)),
      low: Math.min(...sourceCandles.map((candle) => candle.low)),
      close: last.close,
      volume,
      isClosed: getBucketEnd(options.targetTimeframe, time, options.calendar) <= options.asOf
        && sourceCandles.every((candle) => candle.isClosed),
    }
  })

  return { volumeUnit: series.volumeUnit, candles }
}
