import { addBucket, getBucketEnd, getBucketStart, type Timeframe, TIMEFRAMES, THREE_DAY_ANCHOR } from './timeframes'

export type SampleCandle = {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export const SAMPLE_SYMBOL = 'BTC/USDT'
export const FIXTURE_END = Date.UTC(2026, 11, 28) / 1000
export const FIXTURE_BAR_COUNT = 160
export const FIXTURE_GAP_INDEX = 79

function priceAt(timestamp: number): number {
  const days = (timestamp - THREE_DAY_ANCHOR) / (24 * 60 * 60)
  return 48_000 + days * 3 + Math.sin(days * 0.19) * 900 + Math.cos(days * 1.7) * 190
}

export function createFixture(timeframe: Timeframe): SampleCandle[] {
  const lastStart = getBucketStart(timeframe, FIXTURE_END)
  const firstStart = addBucket(timeframe, lastStart, 1 - FIXTURE_BAR_COUNT)

  return Array.from({ length: FIXTURE_BAR_COUNT }, (_, index) => {
    const time = addBucket(timeframe, firstStart, index)
    const end = addBucket(timeframe, time, 1)
    const open = Math.round(priceAt(time) * 100) / 100
    const close = Math.round(priceAt(end) * 100) / 100
    const midpointDays = (time + end) / 2 / (24 * 60 * 60)
    const volatility = Math.max(8, 26 * Math.sqrt((end - time) / 900))
    const wick = volatility * (1 + Math.abs(Math.sin(midpointDays * 0.39)))
    const volume = Math.round((40 + Math.abs(Math.sin(midpointDays * 0.22)) * 75) * Math.sqrt((end - time) / 900) * 10) / 10

    return {
      time,
      open,
      high: Math.round((Math.max(open, close) + wick) * 100) / 100,
      low: Math.round((Math.min(open, close) - wick) * 100) / 100,
      close,
      volume,
    }
  }).filter((_, index) => index !== FIXTURE_GAP_INDEX)
}

export const SAMPLE_CANDLES = Object.fromEntries(
  TIMEFRAMES.map((timeframe) => [timeframe, createFixture(timeframe)]),
) as Record<Timeframe, SampleCandle[]>

const initialCandles = SAMPLE_CANDLES['15m']
export const INITIAL_VISIBLE_RANGE = {
  from: FIXTURE_END - 24 * 60 * 60,
  to: getBucketEnd('15m', initialCandles.at(-1)!.time),
}
