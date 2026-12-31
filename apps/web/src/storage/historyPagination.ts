import { addBucket, marketKey, type Candle, type MarketId, type Timeframe } from '@finchart/domain'

export type HistoryEdge = 'older' | 'newer'
export type HistoryPageFetcher = (limit: number, from: number, to: number) => Promise<Candle[]>
export type VisibleTimeRange = { from: number; to: number }

export type HistoryPage = {
  key: string
  direction: HistoryEdge
  candles: Candle[]
}

const PAGE_CANDLES = 500

export function isHistoryPageCurrent(requestMarketKey: string, timeframe: Timeframe, activeMarketKey: string, activeTimeframes: ReadonlySet<Timeframe>): boolean {
  return requestMarketKey === activeMarketKey && activeTimeframes.has(timeframe)
}

export function historyEdgesForRange(
  source: 'live' | 'sample',
  timeframe: Timeframe,
  range: VisibleTimeRange,
  candles: readonly Candle[],
  calendar: 'UTC' | 'Asia/Ho_Chi_Minh' = 'UTC',
): { direction: HistoryEdge; edgeTime: number }[] {
  if (source === 'sample' || candles.length === 0) return []
  const first = candles[0]!
  const last = candles.at(-1)!
  const edges: { direction: HistoryEdge; edgeTime: number }[] = []
  if (range.from <= addBucket(timeframe, first.time, 50, calendar)) edges.push({ direction: 'older', edgeTime: first.time })
  if (range.to >= addBucket(timeframe, last.time, -50, calendar)) edges.push({ direction: 'newer', edgeTime: last.time })
  return edges
}

export class HistoryPager {
  private readonly inFlight = new Set<string>()
  private readonly exhausted = new Set<string>()

  async load(
    market: MarketId,
    timeframe: Timeframe,
    direction: HistoryEdge,
    edgeTime: number,
    fetchHistory: HistoryPageFetcher,
    now = Math.floor(Date.now() / 1000),
    calendar: 'UTC' | 'Asia/Ho_Chi_Minh' = 'UTC',
  ): Promise<HistoryPage | null> {
    const nowBucket = addBucket(timeframe, now, 0, calendar)
    const key = JSON.stringify([marketKey(market), timeframe, direction, edgeTime, direction === 'newer' ? nowBucket : null])
    if (this.inFlight.has(key) || this.exhausted.has(key)) return null

    const from = direction === 'older' ? addBucket(timeframe, edgeTime, -PAGE_CANDLES, calendar) : addBucket(timeframe, edgeTime, 1, calendar)
    const to = direction === 'older' ? edgeTime - 1 : now
    if (from > to) return null

    this.inFlight.add(key)
    try {
      const candles = (await fetchHistory(PAGE_CANDLES, from, to))
        .filter((candle) => candle.time >= from && candle.time <= to)
        .sort((left, right) => left.time - right.time)
      if (candles.length === 0) this.exhausted.add(key)
      return { key, direction, candles }
    } finally {
      this.inFlight.delete(key)
    }
  }
}

export function mergeHistoryPage(current: readonly Candle[], incoming: readonly Candle[]): Candle[] {
  const byTime = new Map(current.map((candle) => [candle.time, candle]))
  for (const candle of incoming) byTime.set(candle.time, candle)
  return [...byTime.values()].sort((left, right) => left.time - right.time)
}
