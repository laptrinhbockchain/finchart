import { expect, test } from '@playwright/test'
import { createFixture } from '../src/charts/fixtures'

const sources = [
  { category: 'source:binance', venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT', timeframe: '1D' },
  { category: 'source:okx', venue: 'okx', marketType: 'spot', symbol: 'BTC-USDT', timeframe: '1D' },
  { category: 'source:bybit', venue: 'bybit', marketType: 'spot', symbol: 'BTCUSDT', timeframe: '1D' },
  { category: 'source:ssi-equity', venue: 'ssi', marketType: 'equity', symbol: 'SSI', timeframe: '1D' },
] as const

test('loads older and newer bounded pages for every live source at chart edges', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('finchart:last-category', 'source:sample'))
  const requests: URL[] = []
  const pageResponses: { venue: string | null; timeframe: string | null; from: string | null; to: string | null; count: number }[] = []
  await page.route('**/api/status', (route) => route.fulfill({ json: sources.map(({ venue, marketType }) => ({ venue, marketType, status: 'available' })) }))
  await page.route('**/api/markets?*', (route) => {
    const url = new URL(route.request().url())
    const source = sources.find((item) => item.venue === url.searchParams.get('venue'))!
    return route.fulfill({ json: [{
      id: { venue: source.venue, marketType: source.marketType, symbol: source.symbol },
      displayName: source.venue === 'ssi' ? `${source.symbol} · HOSE` : source.symbol,
      capabilities: { timeframes: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'], history: true, streaming: source.venue !== 'ssi' },
    }] })
  })
  await page.route('**/api/history?*', async (route) => {
    const url = new URL(route.request().url())
    requests.push(url)
    const timeframe = url.searchParams.get('timeframe') as Parameters<typeof createFixture>[0]
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')
    if (from !== null && to !== null) {
      const initial = createFixture(timeframe)
      const older = Number(to) < initial[0]!.time
      const candles = Array.from({ length: 500 }, (_, index) => {
        const time = Number(from) + index * 86_400
        const open = 100 + index
        return { time, open, high: open + 2, low: open - 2, close: open + 1, volume: 100, isClosed: true }
      }).filter((candle) => candle.time <= Number(to))
      pageResponses.push({ venue: url.searchParams.get('venue'), timeframe: url.searchParams.get('timeframe'), from, to, count: candles.length })
      if (older) await new Promise((resolve) => setTimeout(resolve, 100))
      return route.fulfill({ json: candles })
    }
    return route.fulfill({ json: createFixture(timeframe) })
  })

  await page.goto('/')
  for (const source of sources) {
    await page.getByLabel('Category', { exact: true }).selectOption(source.category)
    await expect(page.getByLabel('Symbol', { exact: true })).toHaveAttribute(
      'data-market-key', JSON.stringify([source.venue, source.marketType, source.symbol]),
    )
    await page.getByLabel('Chart 1 timeframe').selectOption('1W')
    await page.getByLabel('Chart 2 timeframe').selectOption(source.timeframe)
    const panel = page.getByTestId('chart-panel').nth(1)
    const plot = panel.locator('.chart-plot')
    await expect(plot.locator('canvas').first()).toBeVisible()
    await expect.poll(() => requests.some((url) => url.searchParams.get('venue') === source.venue && !url.searchParams.has('from'))).toBe(true)
    const boundedPage = (direction: 'older' | 'newer') => requests.some((url) => {
      if (url.searchParams.get('venue') !== source.venue || !url.searchParams.has('from') || !url.searchParams.has('to')) return false
      const timeframe = url.searchParams.get('timeframe') as Parameters<typeof createFixture>[0]
      const initialCandles = createFixture(timeframe)
      return direction === 'older'
        ? Number(url.searchParams.get('to')) < initialCandles[0]!.time
        : Number(url.searchParams.get('from')) > initialCandles.at(-1)!.time
    })
    await expect.poll(() => boundedPage('newer')).toBe(true)
    const initialCandles = createFixture(source.timeframe)
    await expect.poll(async () => Number(await panel.getAttribute('data-candle-count'))).toBeGreaterThan(initialCandles.length)

    const panPlot = page.getByTestId('chart-panel').first().locator('.chart-plot')
    const box = (await panPlot.boundingBox())!
    const x = box.x + box.width * 0.5
    const y = box.y + box.height * 0.5
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await page.mouse.move(x, y)
      await page.mouse.wheel(0, 1200)
      if (boundedPage('older')) break
    }

    await expect.poll(() => boundedPage('older')).toBe(true)
    await expect.poll(() => pageResponses.some((response) => response.venue === source.venue && response.timeframe !== null && response.count > 0 && Number(response.to) < createFixture(response.timeframe as Parameters<typeof createFixture>[0])[0]!.time)).toBe(true)
    await expect(panel).toBeVisible()
  }
})
