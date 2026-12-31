import { readFile } from 'node:fs/promises'
import { describe, expect, it, vi } from 'vitest'
import { getBucketStart, MarketDataError, type HistoryRequest } from '@finchart/domain'
import { normalizeSsiEquityCandle, SsiEquityProvider } from './ssiEquity.js'

const nowDate = '2025-01-10T00:00:00+07:00'
const now = () => Date.parse(nowDate)
const fixtureDirectory = new URL('./fixtures/', import.meta.url)

async function readFixture(name: string): Promise<unknown> {
  return JSON.parse(await readFile(new URL(name, fixtureDirectory), 'utf8')) as unknown
}

function response(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status })
}

const options = {
  apiKey: 'fixture-key',
  apiSecret: 'fixture-secret',
  entitlementVerified: true,
  usageRightsVerified: true,
  verifiedBoards: ['HOSE', 'HNX', 'UPCOM'],
  adjustmentConvention: 'adjusted' as const,
  now,
}

function ssiFetch(instruments: Record<string, unknown>, daily: unknown, calls: string[]) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input))
    calls.push(`${url.pathname}${url.search}`)
    if (url.pathname.endsWith('/auth/token')) return response({ accessToken: 'fixture-token' })
    if (url.pathname.endsWith('/securitiesByBoard')) return response(instruments[url.searchParams.get('board') ?? ''] ?? [])
    if (url.pathname.endsWith('/data/ohlc')) return response(daily)
    return response({}, 404)
  })
}

describe('SSI Vietnamese equity provider', () => {
  it('keeps all live requests blocked until every qualification and credential is present', async () => {
    const fetchImpl = vi.fn(async () => response({}))
    const provider = new SsiEquityProvider({ fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()

    expect(provider.getStatus()).toMatchObject({ venue: 'ssi', marketType: 'equity', status: 'blocked' })
    expect(provider.listMarkets()).toEqual([])
    await expect(provider.getHistory({ market: { venue: 'ssi', marketType: 'equity', symbol: 'FPT' }, timeframe: '1D' }, new AbortController().signal))
      .rejects.toMatchObject({ code: 'provider_error' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('does not enable a source when the verified adjustment convention is missing', async () => {
    const fetchImpl = vi.fn(async () => response({}))
    const provider = new SsiEquityProvider({ ...options, adjustmentConvention: undefined, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()
    expect(provider.getStatus()).toMatchObject({ status: 'blocked' })
    expect(provider.listMarkets()).toEqual([])
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('discovers only configured boards and normalizes daily dates to Vietnam midnight', async () => {
    const instrumentFixtures = await readFixture('ssi-instruments.json') as Record<string, unknown>
    const calls: string[] = []
    const fetchImpl = ssiFetch(instrumentFixtures, await readFixture('ssi-daily.json'), calls)
    const provider = new SsiEquityProvider({ ...options, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()

    expect(provider.listMarkets().map((market) => [market.id.symbol, market.displayName, market.capabilities.streaming])).toEqual([
      ['FPT', 'FPT Corporation · HOSE', false],
      ['PVS', 'PetroVietnam Technical Services · HNX', false],
      ['QNS', 'Quang Ngai Sugar · UPCOM', false],
    ])
    expect(calls).toEqual([
      '/api/v3/auth/token',
      '/api/v3/data/securitiesByBoard?board=HOSE',
      '/api/v3/data/securitiesByBoard?board=HNX',
      '/api/v3/data/securitiesByBoard?board=UPCOM',
    ])
    const candle = normalizeSsiEquityCandle({ tradingDate: '2025/01/02', open: '10', high: '12', low: '9', close: '11', volume: '100' })
    expect(candle.time).toBe(Date.parse('2025-01-02T00:00:00+07:00') / 1000)
    expect(candle).toMatchObject({ open: 10, high: 12, low: 9, close: 11, volume: 100, isClosed: true })
  })

  it('aggregates only supplied Vietnamese sessions using the equity 3D anchor', async () => {
    const daily = await readFixture('ssi-daily.json')
    const instruments = await readFixture('ssi-instruments.json') as Record<string, unknown>
    const calls: string[] = []
    const fetchImpl = ssiFetch(instruments, daily, calls)
    const provider = new SsiEquityProvider({ ...options, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()
    const request: HistoryRequest = {
      market: { venue: 'ssi', marketType: 'equity', symbol: 'FPT' },
      from: Date.parse('2025-01-02T00:00:00+07:00') / 1000,
      to: Date.parse('2025-01-10T00:00:00+07:00') / 1000,
      timeframe: '3D',
      limit: 10,
    }
    const candles = await provider.getHistory(request, new AbortController().signal)

    expect(candles).toEqual([
      { time: getBucketStart('3D', Date.parse('2025-01-02T00:00:00+07:00') / 1000, 'Asia/Ho_Chi_Minh'), open: 100, high: 108, low: 98, close: 106, volume: 2200, isClosed: true },
      { time: getBucketStart('3D', Date.parse('2025-01-06T00:00:00+07:00') / 1000, 'Asia/Ho_Chi_Minh'), open: 106, high: 109, low: 103, close: 104, volume: 900, isClosed: true },
    ])
    expect(provider.getStatus().message).toContain('adjusted price convention verified')
    const ohlcUrl = new URL(calls.find((call) => call.startsWith('/api/v3/data/ohlc'))!, 'https://api.ssi.com.vn')
    expect(ohlcUrl.searchParams.get('from')).toBe('2025/01/02 00:00:00')
    expect(ohlcUrl.searchParams.get('to')).toBe('2025/01/10 23:59:59')
  })

  it('exposes a configured adjusted basis and leaves the source candle values intact', async () => {
    const fixture = await readFixture('ssi-adjustment.json') as {
      convention: 'raw' | 'adjusted'
      corporateAction: { type: string; exDate: string }
      candle: Record<string, unknown>
    }
    expect(fixture.corporateAction).toMatchObject({ type: 'cash_dividend', exDate: '2025-01-06' })
    const calls: string[] = []
    const fetchImpl = ssiFetch(await readFixture('ssi-instruments.json') as Record<string, unknown>, { data: [fixture.candle] }, calls)
    const provider = new SsiEquityProvider({ ...options, adjustmentConvention: fixture.convention, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()
    const candles = await provider.getHistory({
      market: { venue: 'ssi', marketType: 'equity', symbol: 'FPT' }, timeframe: '1D',
    }, new AbortController().signal)

    expect(provider.getStatus().message).toContain('adjusted price convention verified')
    expect(candles).toMatchObject([{ open: 106, high: 109, low: 103, close: 104, volume: 900 }])
  })

  it('reuses current in-memory data and fetches only missing sessions on a later day', async () => {
    const instruments = await readFixture('ssi-instruments.json') as Record<string, unknown>
    const dailyFixture = await readFixture('ssi-daily.json') as { data: unknown[] }
    let currentTime = Date.parse(nowDate)
    let ohlcRequestCount = 0
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/auth/token')) return response({ accessToken: 'fixture-token' })
      if (url.pathname.endsWith('/securitiesByBoard')) return response(instruments[url.searchParams.get('board') ?? ''] ?? [])
      if (url.pathname.endsWith('/data/ohlc')) {
        ohlcRequestCount += 1
        return ohlcRequestCount === 1
          ? response(dailyFixture)
          : response({ data: [{ symbol: 'FPT', tradingDate: '2025-01-11', open: '105', high: '110', low: '104', close: '109', volume: '1500' }] })
      }
      return response({}, 404)
    })
    const provider = new SsiEquityProvider({ ...options, now: () => currentTime, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()
    const request: HistoryRequest = { market: { venue: 'ssi', marketType: 'equity', symbol: 'FPT' }, timeframe: '1D', limit: 500 }
    await provider.getHistory(request, new AbortController().signal)
    await provider.getHistory(request, new AbortController().signal)
    expect(ohlcRequestCount).toBe(1)

    currentTime = Date.parse('2025-01-11T20:00:00+07:00')
    const updated = await provider.getHistory(request, new AbortController().signal)
    expect(ohlcRequestCount).toBe(2)
    expect(new URL(String(fetchImpl.mock.calls.at(-1)?.[0])).searchParams.get('from')).toBe('2025/01/07 00:00:00')
    expect(updated.at(-1)?.close).toBe(109)
  })

  it('extends cached history with an older bounded range and returns candles in ascending order', async () => {
    const instruments = await readFixture('ssi-instruments.json') as Record<string, unknown>
    const dailyFixture = await readFixture('ssi-daily.json')
    const calls: string[] = []
    let ohlcRequestCount = 0
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      calls.push(`${url.pathname}${url.search}`)
      if (url.pathname.endsWith('/auth/token')) return response({ accessToken: 'fixture-token' })
      if (url.pathname.endsWith('/securitiesByBoard')) return response(instruments[url.searchParams.get('board') ?? ''] ?? [])
      if (url.pathname.endsWith('/data/ohlc')) {
        ohlcRequestCount += 1
        if (ohlcRequestCount === 1) return response(dailyFixture)
        if (ohlcRequestCount === 2) return response({ data: [
          { symbol: 'FPT', tradingDate: '2024-12-30', open: '90', high: '94', low: '89', close: '93', volume: '800' },
          { symbol: 'FPT', tradingDate: '2024-12-31', open: '93', high: '96', low: '92', close: '95', volume: '900' },
          { symbol: 'FPT', tradingDate: '2025-01-02', open: '99', high: '101', low: '98', close: '100', volume: '700' },
        ] })
        return response({ data: [] })
      }
      return response({}, 404)
    })
    const provider = new SsiEquityProvider({ ...options, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()
    const market = { venue: 'ssi', marketType: 'equity', symbol: 'FPT' } as const
    const signal = new AbortController().signal

    await provider.getHistory({ market, timeframe: '1D', limit: 500 }, signal)
    const older = await provider.getHistory({
      market,
      timeframe: '1D',
      from: Date.parse('2024-12-30T00:00:00+07:00') / 1000,
      to: Date.parse('2025-01-01T23:59:59+07:00') / 1000,
      limit: 500,
    }, signal)
    const combined = await provider.getHistory({
      market,
      timeframe: '1D',
      from: Date.parse('2024-12-30T00:00:00+07:00') / 1000,
      to: Date.parse('2025-01-06T23:59:59+07:00') / 1000,
      limit: 500,
    }, signal)
    const empty = await provider.getHistory({
      market,
      timeframe: '1D',
      from: Date.parse('2024-12-01T00:00:00+07:00') / 1000,
      to: Date.parse('2024-12-29T23:59:59+07:00') / 1000,
      limit: 500,
    }, signal)

    expect(older.map((candle) => candle.time)).toEqual([
      Date.parse('2024-12-30T00:00:00+07:00') / 1000,
      Date.parse('2024-12-31T00:00:00+07:00') / 1000,
    ])
    expect(combined.map((candle) => new Date((candle.time + 7 * 3600) * 1000).toISOString().slice(0, 10)))
      .toEqual(['2024-12-30', '2024-12-31', '2025-01-02', '2025-01-03', '2025-01-06'])
    expect(combined.find((candle) => candle.time === Date.parse('2025-01-02T00:00:00+07:00') / 1000)?.close).toBe(104)
    expect(empty).toEqual([])
    expect(ohlcRequestCount).toBe(3)
    const olderUrl = new URL(calls.filter((call) => call.includes('/data/ohlc'))[1]!, 'https://api.ssi.com.vn')
    expect(olderUrl.searchParams.get('from')).toBe('2024/12/30 00:00:00')
    expect(olderUrl.searchParams.get('to')).toBe('2025/01/01 23:59:59')
    expect(provider.getStatus().message).toContain('adjusted price convention verified')
  })

  it('fetches an explicit newer SSI range even when the current-day cache is already populated', async () => {
    const instruments = await readFixture('ssi-instruments.json') as Record<string, unknown>
    const dailyFixture = await readFixture('ssi-daily.json')
    const calls: string[] = []
    let ohlcRequestCount = 0
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      calls.push(`${url.pathname}${url.search}`)
      if (url.pathname.endsWith('/auth/token')) return response({ accessToken: 'fixture-token' })
      if (url.pathname.endsWith('/securitiesByBoard')) return response(instruments[url.searchParams.get('board') ?? ''] ?? [])
      if (url.pathname.endsWith('/data/ohlc')) {
        ohlcRequestCount += 1
        return ohlcRequestCount === 1 ? response(dailyFixture) : response({ data: [
          { symbol: 'FPT', tradingDate: '2025-01-07', open: '104', high: '107', low: '103', close: '106', volume: '1000' },
        ] })
      }
      return response({}, 404)
    })
    const provider = new SsiEquityProvider({ ...options, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()
    await provider.getHistory({
      market: { venue: 'ssi', marketType: 'equity', symbol: 'FPT' },
      timeframe: '1D',
      limit: 500,
    }, new AbortController().signal)
    const newer = await provider.getHistory({
      market: { venue: 'ssi', marketType: 'equity', symbol: 'FPT' },
      timeframe: '1D',
      from: Date.parse('2025-01-07T00:00:00+07:00') / 1000,
      to: Date.parse('2025-01-10T23:59:59+07:00') / 1000,
      limit: 500,
    }, new AbortController().signal)

    expect(newer.map((candle) => candle.time)).toEqual([Date.parse('2025-01-07T00:00:00+07:00') / 1000])
    expect(ohlcRequestCount).toBe(2)
    const requestedUrl = new URL(calls.filter((call) => call.includes('/data/ohlc')).at(-1)!, 'https://api.ssi.com.vn')
    expect(requestedUrl.searchParams.get('from')).toBe('2025/01/07 00:00:00')
    expect(requestedUrl.searchParams.get('to')).toBe('2025/01/10 23:59:59')
  })

  it('returns the last cached series with a stale status when a refresh fails', async () => {
    const instruments = await readFixture('ssi-instruments.json') as Record<string, unknown>
    const daily = await readFixture('ssi-daily.json')
    let currentTime = Date.parse(nowDate)
    let ohlcRequestCount = 0
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/auth/token')) return response({ accessToken: 'fixture-token' })
      if (url.pathname.endsWith('/securitiesByBoard')) return response(instruments[url.searchParams.get('board') ?? ''] ?? [])
      if (url.pathname.endsWith('/data/ohlc')) {
        ohlcRequestCount += 1
        return ohlcRequestCount === 1 ? response(daily) : response({}, 503)
      }
      return response({}, 404)
    })
    const provider = new SsiEquityProvider({ ...options, now: () => currentTime, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()
    const request: HistoryRequest = { market: { venue: 'ssi', marketType: 'equity', symbol: 'FPT' }, timeframe: '1D', limit: 500 }
    const first = await provider.getHistory(request, new AbortController().signal)
    currentTime = Date.parse('2025-01-11T20:00:00+07:00')
    const stale = await provider.getHistory(request, new AbortController().signal)

    expect(stale).toEqual(first)
    expect(provider.getStatus()).toMatchObject({ status: 'degraded', updatedAt: first.at(-1)?.time })
    expect(provider.getStatus().message).toContain('last successful daily history')
    const sameDay = await provider.getHistory(request, new AbortController().signal)
    expect(sameDay).toEqual(first)
    expect(ohlcRequestCount).toBe(2)
  })

  it('surfaces provider failures without exposing credentials and rejects malformed candles', async () => {
    const instruments = await readFixture('ssi-instruments.json') as Record<string, unknown>
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/auth/token')) return response({ accessToken: 'fixture-token' })
      if (url.pathname.endsWith('/securitiesByBoard')) return response(instruments[url.searchParams.get('board') ?? ''] ?? [])
      return response({}, 401)
    })
    const provider = new SsiEquityProvider({ ...options, fetchImpl: fetchImpl as typeof fetch })
    await provider.initialize()
    await expect(provider.getHistory({ market: { venue: 'ssi', marketType: 'equity', symbol: 'FPT' }, timeframe: '1D' }, new AbortController().signal))
      .rejects.toBeInstanceOf(MarketDataError)
    expect(provider.getStatus().message).not.toContain(options.apiSecret)
    expect(() => normalizeSsiEquityCandle({ tradingDate: '2025-01-06', open: '5', high: '4', low: '3', close: '4', volume: '1' }))
      .toThrow(MarketDataError)
  })
})
