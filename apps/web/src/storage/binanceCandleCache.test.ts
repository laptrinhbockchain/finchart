import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Candle, MarketId } from '@finchart/domain'
import { BinanceCandleCache, loadBinanceHistory, loadEarlierBinanceHistory } from './binanceCandleCache'

const market: MarketId = { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' }
const candle = (time: number, isClosed = true): Candle => ({
  time, open: 10, high: 12, low: 9, close: 11, volume: 1, isClosed,
})
let database: BinanceCandleCache
let nextId = 0

describe('Binance candle cache', () => {
  beforeEach(() => { database = new BinanceCandleCache(`binance-cache-test-${nextId++}`) })
  afterEach(async () => { await database.delete() })

  it('persists only closed candles and separates symbols and timeframes', async () => {
    await database.putClosed(market, '15m', [candle(1), candle(2), candle(3, false)])
    await database.putClosed({ ...market, symbol: 'ETHUSDT' }, '15m', [candle(4)])
    await database.putClosed(market, '1h', [candle(5)])
    database.close()
    await database.open()
    expect(await database.latest(market, '15m', 1)).toEqual([candle(2)])
    expect(await database.latest(market, '1h', 10)).toEqual([candle(5)])
    expect(await database.latest({ ...market, symbol: 'ETHUSDT' }, '15m', 10)).toEqual([candle(4)])
  })

  it('shows cached candles and fetches from the last closed candle', async () => {
    await database.putClosed(market, '15m', [candle(1), candle(2)])
    const fetchHistory = vi.fn(async () => [candle(2), candle(3, false)])
    const onCached = vi.fn()
    const result = await loadBinanceHistory(market, '15m', fetchHistory, new AbortController().signal, onCached, database)
    expect(onCached).toHaveBeenCalledWith([candle(1), candle(2)])
    expect(fetchHistory).toHaveBeenCalledWith(1000, 2)
    expect(result).toEqual({ candles: [candle(1), candle(2), candle(3, false)], stale: false })
    expect(await database.latest(market, '15m', 10)).toEqual([candle(1), candle(2)])
  })

  it('returns stale data on refresh failure and propagates errors without a cache', async () => {
    const fail = async () => { throw new Error('offline') }
    const signal = new AbortController().signal
    await expect(loadBinanceHistory(market, '15m', fail, signal, () => {}, database)).rejects.toThrow('offline')
    await database.putClosed(market, '15m', [candle(1)])
    expect(await loadBinanceHistory(market, '15m', fail, signal, () => {}, database))
      .toEqual({ candles: [candle(1)], stale: true })
  })

  it('does not treat cancellation as an offline refresh', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(loadBinanceHistory(market, '15m', async () => [], controller.signal, () => {}, database)).rejects.toThrow()
  })

  it('fetches the latest window when the incremental response reaches the limit', async () => {
    await database.putClosed(market, '15m', [candle(1)])
    const fetchHistory = vi.fn()
      .mockResolvedValueOnce(Array.from({ length: 1000 }, (_, index) => candle(index + 1)))
      .mockResolvedValueOnce([candle(2000)])
    const result = await loadBinanceHistory(market, '15m', fetchHistory, new AbortController().signal, () => {}, database)
    expect(fetchHistory).toHaveBeenLastCalledWith(500)
    expect(result.candles.at(-1)).toEqual(candle(2000))
  })

  it('loads and caches candles from the page before the oldest loaded candle', async () => {
    const firstCandleTime = 500 * 86_400
    const fetchHistory = vi.fn(async (_limit: number, from?: number) => [
      candle(from!), candle(firstCandleTime - 86_400), candle(firstCandleTime),
    ])

    const older = await loadEarlierBinanceHistory(
      market,
      '1D',
      firstCandleTime,
      fetchHistory,
      new AbortController().signal,
      database,
    )

    expect(fetchHistory).toHaveBeenCalledWith(500, 0)
    expect(older).toEqual([candle(0), candle(firstCandleTime - 86_400)])
    expect(await database.latest(market, '1D', 10)).toEqual(older)
  })
})
