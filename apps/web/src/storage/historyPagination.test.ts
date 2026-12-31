import { describe, expect, it, vi } from 'vitest'
import type { Candle, MarketId } from '@finchart/domain'
import { historyEdgesForRange, HistoryPager, isHistoryPageCurrent, mergeHistoryPage } from './historyPagination'

const edgeTime = Date.UTC(2025, 0, 10) / 1000
const candle = (time: number, close = 10): Candle => ({ time, open: close, high: close + 1, low: close - 1, close, volume: 1, isClosed: true })
const markets: MarketId[] = [
  { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' },
  { venue: 'okx', marketType: 'spot', symbol: 'BTC-USDT' },
  { venue: 'bybit', marketType: 'spot', symbol: 'BTCUSDT' },
  { venue: 'ssi', marketType: 'equity', symbol: 'SSI' },
]

describe('HistoryPager', () => {
  it.each(markets)('requests an older bounded page for $venue', async (market) => {
    const pager = new HistoryPager()
    const fetchHistory = vi.fn(async (_limit: number, from: number, to: number) => [candle(from), candle(to)])
    const page = await pager.load(market, '1D', 'older', edgeTime, fetchHistory, edgeTime + 1000)

    expect(fetchHistory).toHaveBeenCalledTimes(1)
    expect(fetchHistory.mock.calls[0]?.[0]).toBe(500)
    expect(fetchHistory.mock.calls[0]?.[1]).toBeLessThan(edgeTime)
    expect(fetchHistory.mock.calls[0]?.[2]).toBe(edgeTime - 1)
    expect(page?.direction).toBe('older')
    expect(page?.candles.map(({ time }) => time)).toEqual([fetchHistory.mock.calls[0]?.[1], edgeTime - 1])
  })

  it.each(markets)('requests a newer bounded page for $venue', async (market) => {
    const pager = new HistoryPager()
    const now = edgeTime + 3 * 86_400
    const fetchHistory = vi.fn(async (_limit: number, from: number, to: number) => [candle(from), candle(to)])
    const page = await pager.load(market, '1D', 'newer', edgeTime, fetchHistory, now)

    expect(fetchHistory).toHaveBeenCalledTimes(1)
    expect(fetchHistory.mock.calls[0]?.[1]).toBe(edgeTime + 86_400)
    expect(fetchHistory.mock.calls[0]?.[2]).toBe(now)
    expect(page?.direction).toBe('newer')
  })

  it('suppresses duplicate in-flight and exhausted boundary requests', async () => {
    const pager = new HistoryPager()
    const market = markets[0]!
    let resolvePage!: (candles: Candle[]) => void
    const fetchHistory = vi.fn((_limit: number, _from: number, _to: number) => new Promise<Candle[]>((resolve) => { resolvePage = resolve }))
    const inFlight = pager.load(market, '1D', 'older', edgeTime, fetchHistory, edgeTime + 1000)

    await expect(pager.load(market, '1D', 'older', edgeTime, fetchHistory, edgeTime + 1000)).resolves.toBeNull()
    resolvePage([])
    await inFlight
    await expect(pager.load(market, '1D', 'older', edgeTime, fetchHistory, edgeTime + 1000)).resolves.toBeNull()
    expect(fetchHistory).toHaveBeenCalledTimes(1)
  })

  it('uses the Vietnam calendar for SSI weekly page bounds', async () => {
    const pager = new HistoryPager()
    const fetchHistory = vi.fn(async (_limit: number, _from: number, _to: number) => [])
    await pager.load(markets[3]!, '1W', 'older', edgeTime, fetchHistory, edgeTime + 1000, 'Asia/Ho_Chi_Minh')
    const [, from, to] = fetchHistory.mock.calls[0]!
    expect(from).toBeLessThan(to)
    expect(to).toBe(edgeTime - 1)
  })
})
describe('mergeHistoryPage', () => {
  it('deduplicates by candle time, replaces overlap, and returns ascending candles', () => {
    expect(mergeHistoryPage([candle(3), candle(1)], [candle(2), candle(3, 20)]))
      .toEqual([candle(1), candle(2), candle(3, 20)])
  })
})

describe('isHistoryPageCurrent', () => {
  it('rejects pages after the selected market or active timeframe changes', () => {
    const requestMarket = JSON.stringify(['binance', 'spot', 'BTCUSDT'])
    const activeMarket = JSON.stringify(['okx', 'spot', 'BTC-USDT'])
    expect(isHistoryPageCurrent(requestMarket, '1D', requestMarket, new Set(['1D', '1W']))).toBe(true)
    expect(isHistoryPageCurrent(requestMarket, '1D', activeMarket, new Set(['1D', '1W']))).toBe(false)
    expect(isHistoryPageCurrent(requestMarket, '1D', requestMarket, new Set(['1W']))).toBe(false)
  })
})

describe('historyEdgesForRange', () => {
  it('requests both live edges when a visible range approaches each loaded boundary', () => {
    const candles = [candle(edgeTime), candle(edgeTime + 10 * 86_400)]
    expect(historyEdgesForRange('live', '1D', { from: edgeTime - 1, to: edgeTime + 10 * 86_400 }, candles))
      .toEqual([
        { direction: 'older', edgeTime },
        { direction: 'newer', edgeTime: edgeTime + 10 * 86_400 },
      ])
  })

  it('does not request more history for finite sample data', () => {
    expect(historyEdgesForRange('sample', '1D', { from: 0, to: edgeTime + 100 }, [candle(edgeTime)])).toEqual([])
  })
})
