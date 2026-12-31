import Dexie, { type Table } from 'dexie'
import { addBucket, marketKey, type Candle, type MarketId, type Timeframe } from '@finchart/domain'

type CachedCandle = Candle & { series: string }

export class BinanceCandleCache extends Dexie {
  candles!: Table<CachedCandle, [string, number]>

  constructor(name = 'finchart-binance-candles') {
    super(name)
    this.version(1).stores({ candles: '[series+time]' })
  }

  private series(market: MarketId, timeframe: Timeframe): string {
    return JSON.stringify([marketKey(market), timeframe])
  }

  async latest(market: MarketId, timeframe: Timeframe, limit: number): Promise<Candle[]> {
    const series = this.series(market, timeframe)
    const rows = await this.candles.where('[series+time]')
      .between([series, Dexie.minKey], [series, Dexie.maxKey])
      .reverse().limit(limit).toArray()
    return rows.reverse().map(({ series: _series, ...candle }) => candle)
  }

  async putClosed(market: MarketId, timeframe: Timeframe, candles: readonly Candle[]): Promise<void> {
    const series = this.series(market, timeframe)
    const rows = candles.filter((candle) => candle.isClosed).map((candle) => ({ ...candle, series }))
    if (rows.length) await this.candles.bulkPut(rows)
  }
}

export const binanceCandleCache = new BinanceCandleCache()

export async function loadBinanceHistory(
  market: MarketId,
  timeframe: Timeframe,
  fetchHistory: (limit: number, from?: number) => Promise<Candle[]>,
  signal: AbortSignal,
  onCached: (candles: Candle[]) => void,
  cache: BinanceCandleCache = binanceCandleCache,
): Promise<{ candles: Candle[]; stale: boolean }> {
  // Storage may be unavailable in private browsing. Network access still works.
  const cached = await cache.latest(market, timeframe, 500).catch(() => [])
  signal.throwIfAborted()
  if (cached.length) onCached(cached)

  try {
    const last = cached.at(-1)
    let fresh = await fetchHistory(last ? 1000 : 500, last?.time)
    // A long gap can exceed the API limit. Fetch the latest window directly.
    if (last && fresh.length >= 1000) fresh = await fetchHistory(500)
    signal.throwIfAborted()
    await cache.putClosed(market, timeframe, fresh).catch(() => {})
    const merged = new Map<number, Candle>(cached.map((candle) => [candle.time, candle]))
    for (const candle of fresh) merged.set(candle.time, candle)
    return { candles: [...merged.values()].sort((a, b) => a.time - b.time).slice(-500), stale: false }
  } catch (error) {
    signal.throwIfAborted()
    if (cached.length) return { candles: cached, stale: true }
    throw error
  }
}

export async function loadEarlierBinanceHistory(
  market: MarketId,
  timeframe: Timeframe,
  firstCandleTime: number,
  fetchHistory: (limit: number, from?: number) => Promise<Candle[]>,
  signal: AbortSignal,
  cache: BinanceCandleCache = binanceCandleCache,
): Promise<Candle[]> {
  const from = addBucket(timeframe, firstCandleTime, -500)
  const candles = await fetchHistory(500, from)
  signal.throwIfAborted()
  const older = candles.filter((candle) => candle.time < firstCandleTime)
  await cache.putClosed(market, timeframe, older).catch(() => {})
  return older
}
