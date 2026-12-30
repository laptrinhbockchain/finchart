import { expect, test } from '@playwright/test'
import { createFixture } from '../src/charts/fixtures'

test('keeps charts mounted when switching to Binance and history arrives', async ({ page }) => {
  const errors: string[] = []
  const historyRequests: URL[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/api/status', (route) => route.fulfill({ json: [
    { venue: 'binance', marketType: 'spot', status: 'available' },
  ] }))
  await page.route('**/api/markets?*', (route) => route.fulfill({ json: [{
    id: { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' },
    displayName: 'BTC/USDT',
    capabilities: { timeframes: ['15m', '1h', '4h', '1D'], history: true, streaming: true },
  }] }))
  await page.route('**/api/history?*', (route) => {
    const url = new URL(route.request().url())
    historyRequests.push(url)
    const timeframe = url.searchParams.get('timeframe') as Parameters<typeof createFixture>[0]
    return route.fulfill({ json: createFixture(timeframe).map((candle) => ({ ...candle, time: candle.time + 7 * 86400 })) })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Management' }).click()
  await page.getByLabel('Data source').selectOption('binance')
  await page.getByRole('button', { name: 'Back to charts' }).click()
  await expect(page.getByLabel('Symbol', { exact: true })).toHaveAttribute('data-market-key', JSON.stringify(['binance', 'spot', 'BTCUSDT']))
  await expect(page.getByTestId('chart-panel')).toHaveCount(4)
  await expect(page.getByRole('group', { name: /BTC\/USDT .* candlestick chart/ })).toHaveCount(4)
  await expect.poll(() => page.evaluate(async () => {
    if (!(await indexedDB.databases()).some((database) => database.name === 'finchart-binance-candles')) return 0
    return new Promise<number>((resolve, reject) => {
      const request = indexedDB.open('finchart-binance-candles')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const database = request.result
        const count = database.transaction('candles').objectStore('candles').count()
        count.onsuccess = () => { resolve(count.result); database.close() }
        count.onerror = () => reject(count.error)
      }
    })
  })).toBeGreaterThan(0)
  historyRequests.length = 0
  await page.getByRole('button', { name: 'Management' }).click()
  await page.getByLabel('Data source').selectOption('sample')
  await page.getByRole('button', { name: 'Back to charts' }).click()
  await page.getByRole('button', { name: 'Management' }).click()
  await page.getByLabel('Data source').selectOption('binance')
  await page.getByRole('button', { name: 'Back to charts' }).click()
  await expect.poll(() => historyRequests.filter((url) => url.searchParams.has('from')).length).toBe(4)
  await expect(page.getByTestId('chart-panel')).toHaveCount(4)
  expect(errors).toEqual([])
})
