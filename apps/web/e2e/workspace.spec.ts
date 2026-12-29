import { expect, test } from '@playwright/test'
import { createFixture, FIXTURE_END, FIXTURE_GAP_INDEX } from '../src/charts/fixtures'
import { findCandleAtTimestamp } from '../src/charts/candleMapping'
import { getBucketEnd } from '../src/charts/timeframes'

test('renders four same-symbol charts with independent timeframes', async ({ page }) => {
  await page.goto('/')

  const panels = page.getByTestId('chart-panel')
  await expect(panels).toHaveCount(4)

  for (const panel of await panels.all()) {
    await expect(panel.getByText('BTC/USDT', { exact: true })).toBeVisible()
    await expect(panel.locator('.chart-plot canvas').first()).toBeVisible()
  }

  const firstTimeframe = page.getByLabel('Chart 1 timeframe')
  const secondTimeframe = page.getByLabel('Chart 2 timeframe')
  await firstTimeframe.selectOption('3D')

  await expect(firstTimeframe).toHaveValue('3D')
  await expect(secondTimeframe).toHaveValue('1h')
  await expect(panels.nth(0).getByRole('img', { name: 'BTC/USDT 3D candlestick chart' })).toBeVisible()
})

test('keeps chart count between one and four', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('chart-panel')).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'Add chart' })).toBeDisabled()

  await page.getByRole('button', { name: 'Remove chart 4' }).click()
  await expect(page.getByTestId('chart-panel')).toHaveCount(3)
  await page.getByRole('button', { name: 'Add chart' }).click()
  await expect(page.getByTestId('chart-panel')).toHaveCount(4)
})

test('saves named presets explicitly and restores the latest workspace session', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Remove chart 4' }).click()
  await page.getByLabel('Chart 1 indicator to add').selectOption('sma')
  await page.getByTestId('chart-1-indicators').getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByLabel('Preset name').fill('Compact')
  await page.getByRole('button', { name: 'Save as' }).click()
  await expect(page.getByLabel('Chart preset').locator('option', { hasText: 'Compact' })).toHaveCount(1)

  await page.getByLabel('Chart 1 timeframe').selectOption('4h')
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('15m')
  await expect(page.getByTestId('chart-panel')).toHaveCount(3)
  await expect(page.getByTestId('indicator-chart-1-indicator-1')).toBeVisible()

  await page.getByLabel('Chart 1 timeframe').selectOption('4h')
  await page.getByRole('button', { name: 'Add chart' }).click()
  await page.getByLabel('Preset name').fill('Wide')
  await page.getByRole('button', { name: 'Save as' }).click()
  await expect(page.getByLabel('Chart preset').locator('option', { hasText: 'Wide' })).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Chart preset' }).selectOption({ label: 'Compact' })
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('15m')
  await expect(page.getByTestId('chart-panel')).toHaveCount(3)

  await page.getByLabel('Chart 1 timeframe').selectOption('1D')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Overwrite', exact: true }).click()
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('1D')
  await page.getByLabel('Preset name').fill('Compact copy')
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click()
  await expect(page.getByLabel('Chart preset').locator('option', { hasText: 'Compact copy' })).toHaveCount(1)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByLabel('Chart preset').locator('option', { hasText: 'Compact copy' })).toHaveCount(0)

  await page.waitForTimeout(600)
  await page.reload()
  await expect(page.getByTestId('chart-panel')).toHaveCount(3)
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('1D')
  await expect(page.getByTestId('indicator-chart-1-indicator-1')).toBeVisible()
  await expect(page.getByLabel('Chart preset').locator('option', { hasText: 'Compact' })).toHaveCount(1)
  await expect(page.getByLabel('Chart preset').locator('option', { hasText: 'Wide' })).toHaveCount(1)
})

test('previews backup imports, supports cancel, and explicitly replaces local settings', async ({ page }) => {
  await page.goto('/')
  const categoryPanel = page.locator('.category-manager')
  await categoryPanel.locator('summary').click()
  await categoryPanel.getByLabel('New category name').fill('Existing')
  await categoryPanel.getByRole('button', { name: 'Create category' }).click()

  const file = {
    name: 'finchart-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      format: 'finchart-local-backup', schemaVersion: 1, exportedAt: new Date().toISOString(),
      categories: [{ id: 'imported-category', name: 'Imported', position: 0, instruments: [], updatedAt: 1 }],
      presets: [], session: null, drawings: [],
    })),
  }
  const input = page.getByLabel('Import backup file')
  await input.setInputFiles(file)
  await expect(page.getByRole('region', { name: 'Backup preview' })).toContainText('1 categories · 0 presets · 0 session · 0 drawing collections')
  await page.getByRole('button', { name: 'Cancel import' }).click()
  await expect(page.getByLabel('Selected category').locator('option', { hasText: 'Existing' })).toHaveCount(1)

  await input.setInputFiles(file)
  await page.getByLabel('Import mode').selectOption('replace')
  await page.getByRole('button', { name: 'Import backup', exact: true }).click()
  await expect(page.getByLabel('Selected category').locator('option', { hasText: 'Imported' })).toHaveCount(1)
  await expect(page.getByLabel('Selected category').locator('option', { hasText: 'Existing' })).toHaveCount(0)
})

test('keeps the workspace keyboard usable on mobile and reports invalid backup files', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.keyboard.press('Tab')
  const sourceSelect = page.getByLabel('Data source')
  await expect(sourceSelect).toBeFocused()
  const focusOutline = await sourceSelect.evaluate((element) => ({ style: getComputedStyle(element).outlineStyle, width: getComputedStyle(element).outlineWidth }))
  expect(focusOutline.style).not.toBe('none')
  expect(Number.parseFloat(focusOutline.width)).toBeGreaterThan(0)
  const columns = await page.locator('.chart-grid').evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length)
  expect(columns).toBe(1)
  await page.getByLabel('Import backup file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{broken') })
  await expect(page.getByRole('alert')).toContainText('backup')
  await page.getByRole('button', { name: 'Remove chart 4' }).click()
  await expect(page.getByTestId('chart-panel')).toHaveCount(3)
  await expect(page.getByLabel('Chart 4 timeframe')).toHaveCount(0)
})

test('measures deterministic four-chart fixture startup', async ({ page }) => {
  const startedAt = Date.now()
  await page.goto('/')
  const panels = page.getByTestId('chart-panel')
  await expect(panels).toHaveCount(4)
  await expect(page.locator('.chart-plot canvas').first()).toBeVisible()
  const elapsedMs = Date.now() - startedAt
  console.log(`[release-metric] four charts with 159 candles each ready in ${elapsedMs} ms`)
  expect(elapsedMs).toBeLessThan(10_000)
})

test('keeps indicator configurations independent across charts and cleans up removed output', async ({ page }) => {
  await page.goto('/')

  await page.getByLabel('Chart 1 indicator to add').selectOption('sma')
  await page.getByTestId('chart-1-indicators').getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByLabel('Chart 1 SMA length').fill('3')
  const firstIndicator = page.getByTestId('indicator-chart-1-indicator-1')
  await expect(firstIndicator).toHaveAttribute('data-output-ready', 'true')

  await page.getByLabel('Chart 2 indicator to add').selectOption('ema')
  await page.getByTestId('chart-2-indicators').getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByLabel('Chart 2 EMA length').fill('5')
  const secondIndicator = page.getByTestId('indicator-chart-2-indicator-1')
  await expect(secondIndicator).toHaveAttribute('data-output-ready', 'true')

  await page.getByLabel('Chart 1 SMA length').fill('7')
  await expect(page.getByLabel('Chart 1 SMA length')).toHaveValue('7')
  await expect(page.getByLabel('Chart 2 EMA length')).toHaveValue('5')
  await page.getByRole('button', { name: 'Hide Chart 1 SMA' }).click()
  await expect(firstIndicator).toHaveAttribute('data-visible', 'false')
  await expect(page.getByRole('button', { name: 'Show Chart 1 SMA' })).toBeVisible()
  await expect(secondIndicator).toHaveAttribute('data-visible', 'true')
  await page.getByRole('button', { name: 'Remove Chart 1 SMA' }).click()
  await expect(firstIndicator).toHaveCount(0)
  await expect(secondIndicator).toBeVisible()
})

test('renders and cleans up a chart-local volume pane', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Chart 1 indicator to add').selectOption('volume')
  await page.getByTestId('chart-1-indicators').getByRole('button', { name: 'Add', exact: true }).click()

  const volume = page.getByTestId('indicator-chart-1-indicator-1')
  await expect(volume).toHaveAttribute('data-output-ready', 'true')
  await page.getByRole('button', { name: 'Hide Chart 1 Volume' }).click()
  await expect(volume).toHaveAttribute('data-visible', 'false')
  await page.getByRole('button', { name: 'Show Chart 1 Volume' }).click()
  await expect(volume).toHaveAttribute('data-output-ready', 'true')
  await page.getByRole('button', { name: 'Remove Chart 1 Volume' }).click()
  await expect(volume).toHaveCount(0)
})

test('organizes categories, preserves venue identity, opens instruments, and restores after reload', async ({ page }) => {
  await page.route('**/api/status', (route) => route.fulfill({ json: [
    { venue: 'binance', marketType: 'spot', status: 'available' },
    { venue: 'okx', marketType: 'spot', status: 'available' },
  ] }))
  await page.route('**/api/markets?*', async (route) => {
    const venue = new URL(route.request().url()).searchParams.get('venue')
    await route.fulfill({ json: venue === 'okx' ? [{
      id: { venue: 'okx', marketType: 'spot', symbol: 'BTC-USDT' },
      displayName: 'BTC/USDT',
      capabilities: { timeframes: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'], history: true, streaming: true },
    }] : [
      { id: { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' }, displayName: 'BTC/USDT', capabilities: { timeframes: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'], history: true, streaming: true } },
      { id: { venue: 'binance', marketType: 'spot', symbol: 'ETHUSDT' }, displayName: 'ETH/USDT', capabilities: { timeframes: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'], history: true, streaming: true } },
    ] })
  })
  await page.route('**/api/history?*', async (route) => {
    const timeframe = new URL(route.request().url()).searchParams.get('timeframe') as Parameters<typeof createFixture>[0]
    await route.fulfill({ json: createFixture(timeframe) })
  })
  await page.goto('/')
  const categoryPanel = page.locator('.category-manager')
  await categoryPanel.locator('summary').click()
  await expect(categoryPanel.getByText('No categories yet.', { exact: false })).toBeVisible()
  await categoryPanel.getByLabel('New category name').fill('Core')
  await categoryPanel.getByRole('button', { name: 'Create category' }).click()
  await categoryPanel.getByLabel('New category name').fill('Watch')
  await categoryPanel.getByRole('button', { name: 'Create category' }).click()
  await expect(categoryPanel.getByLabel('Selected category')).toHaveValue(/.+/)

  await page.getByLabel('Data source').selectOption('binance')
  await expect(page.getByLabel('Binance Spot instrument')).toHaveValue('binance:spot:BTCUSDT')
  await categoryPanel.getByLabel('Search instruments').fill('BTC')
  await categoryPanel.getByRole('button', { name: 'Add binance BTCUSDT to Watch' }).click()
  await categoryPanel.getByRole('button', { name: 'Move category Watch up' }).click()
  await categoryPanel.getByLabel('Selected category').selectOption({ label: 'Core' })
  await categoryPanel.getByLabel('Search instruments').fill('BTC')
  await categoryPanel.getByRole('button', { name: 'Add binance BTCUSDT to Core' }).click()
  await categoryPanel.getByLabel('Search instruments').fill('ETH')
  await categoryPanel.getByRole('button', { name: 'Add binance ETHUSDT to Core' }).click()
  await categoryPanel.getByLabel('Rename category').fill('Main')
  await categoryPanel.getByRole('button', { name: 'Rename', exact: true }).click()
  await categoryPanel.getByRole('button', { name: 'Move ETHUSDT up' }).click()
  await categoryPanel.getByRole('button', { name: 'Remove binance BTCUSDT from Main' }).click()
  await expect(categoryPanel.locator('.category-manager__members li')).toHaveCount(1)

  await categoryPanel.getByLabel('Selected category').selectOption({ label: 'Watch' })
  await page.getByLabel('Data source').selectOption('okx')
  await expect(page.getByLabel('OKX Spot instrument')).toHaveValue('okx:spot:BTC-USDT')
  await categoryPanel.getByLabel('Search instruments').fill('BTC')
  await categoryPanel.getByRole('button', { name: 'Add okx BTC-USDT to Watch' }).click()
  await page.mouse.move(8, 8)
  await page.getByLabel('Data source').selectOption('binance')
  await expect(page.getByLabel('Binance Spot instrument')).toHaveValue('binance:spot:BTCUSDT')
  await categoryPanel.locator('.category-manager__members li').filter({ hasText: 'okx' }).getByRole('button', { name: 'Open' }).click()
  await expect(page.getByLabel('OKX Spot instrument')).toHaveValue('okx:spot:BTC-USDT')

  await categoryPanel.getByLabel('Selected category').selectOption({ label: 'Main' })
  await categoryPanel.getByLabel('New category name').fill('Temporary')
  await categoryPanel.getByRole('button', { name: 'Create category' }).click()
  await categoryPanel.getByRole('button', { name: 'Delete category Temporary' }).click()
  await expect(categoryPanel.getByLabel('Selected category').locator('option')).toHaveCount(2)

  const watchId = await categoryPanel.getByLabel('Selected category').locator('option', { hasText: 'Watch' }).getAttribute('value')
  await page.reload()
  await expect(categoryPanel.locator('summary')).toBeVisible()
  await categoryPanel.locator('summary').click()
  await expect(categoryPanel.getByLabel('Selected category')).toHaveValue(watchId!)
  await expect(categoryPanel.locator('.category-manager__members li')).toHaveCount(2)
  await expect(categoryPanel.locator('.category-manager__members')).toContainText('BTC/USDT · binance spot · BTCUSDT')
  await expect(categoryPanel.locator('.category-manager__members')).toContainText('BTC-USDT · okx spot')
  await categoryPanel.getByLabel('Selected category').selectOption({ label: 'Main' })
  await expect(categoryPanel.locator('.category-manager__members')).toContainText('ETHUSDT')
  await expect(categoryPanel.locator('.category-manager__members')).not.toContainText('BTCUSDT')
})

test('places, drags, locks, hides, deletes, and undoes a trend line', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('chart-panel').nth(0)
  const plot = panel.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  await page.getByLabel('Chart 1 drawing tool').selectOption('trend-line')

  const firstAnchor = { x: box!.x + box!.width * 0.3, y: box!.y + box!.height * 0.32 }
  const secondAnchor = { x: box!.x + box!.width * 0.45, y: box!.y + box!.height * 0.43 }
  await page.mouse.click(firstAnchor.x, firstAnchor.y)
  await page.mouse.click(secondAnchor.x, secondAnchor.y)

  const row = panel.getByTestId('drawing-chart-1-drawing-1')
  await expect(row).toBeVisible()
  const anchorsBeforeDrag = await row.getAttribute('data-anchors')
  const visibleRangeBeforeDrag = await panel.getAttribute('data-visible-range')
  await page.getByLabel('Chart 1 drawing tool').selectOption('select')
  await page.mouse.move(firstAnchor.x, firstAnchor.y)
  await page.mouse.down()
  await page.mouse.move(firstAnchor.x + 24, firstAnchor.y + 18, { steps: 4 })
  await page.mouse.up()
  await expect.poll(() => row.getAttribute('data-anchors')).not.toBe(anchorsBeforeDrag)
  await expect(panel).toHaveAttribute('data-visible-range', visibleRangeBeforeDrag!)

  const anchorsAfterDrag = await row.getAttribute('data-anchors')
  await page.getByLabel('Chart 1 Trend line 1 color').fill('#aabbcc')
  await expect(page.getByLabel('Chart 1 Trend line 1 color')).toHaveValue('#aabbcc')
  await page.getByRole('button', { name: 'Lock Chart 1 Trend line 1' }).click()
  await expect(row).toHaveAttribute('data-locked', 'true')
  await page.mouse.move(firstAnchor.x + 24, firstAnchor.y + 18)
  await page.mouse.down()
  await page.mouse.move(firstAnchor.x + 48, firstAnchor.y + 30, { steps: 4 })
  await page.mouse.up()
  await expect(row).toHaveAttribute('data-anchors', anchorsAfterDrag!)
  await page.getByLabel('Chart 1 timeframe').selectOption('3D')
  await expect(row).toHaveAttribute('data-anchors', anchorsAfterDrag!)
  await page.getByRole('button', { name: 'Hide Chart 1 Trend line 1' }).click()
  await expect(row).toHaveAttribute('data-visible', 'false')
  await page.getByRole('button', { name: 'Delete Chart 1 Trend line 1' }).click()
  await expect(row).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo Chart 1 drawing' }).click()
  await expect(panel.getByTestId('drawing-chart-1-drawing-1')).toBeVisible()
})

test('places the single-anchor lines and cancels a partial ray', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('chart-panel').nth(0)
  const plot = panel.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  const anchor = { x: box!.x + box!.width * 0.35, y: box!.y + box!.height * 0.4 }

  await page.getByLabel('Chart 1 drawing tool').selectOption('horizontal-line')
  await page.mouse.click(anchor.x, anchor.y)
  await expect(panel.getByTestId('drawing-chart-1-drawing-1')).toBeVisible()
  await page.getByLabel('Chart 1 drawing tool').selectOption('vertical-line')
  await page.mouse.click(anchor.x + 40, anchor.y)
  await expect(panel.getByTestId('drawing-chart-1-drawing-2')).toBeVisible()
  await page.getByLabel('Chart 1 drawing tool').selectOption('ray')
  await page.mouse.click(anchor.x, anchor.y)
  await expect(plot).toHaveAttribute('data-drawing-count', '2')
  await page.keyboard.press('Escape')
  await expect(plot).toHaveAttribute('data-drawing-count', '2')
  await expect(page.getByLabel('Chart 1 drawing tool')).toHaveValue('select')
})

test('removes drawing primitives with their chart', async ({ page }) => {
  await page.goto('/')
  const panels = page.getByTestId('chart-panel')
  const chartId = await panels.nth(0).getAttribute('data-chart-id')
  const plot = panels.nth(0).locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  await page.getByLabel('Chart 1 drawing tool').selectOption('horizontal-line')
  await page.mouse.click(box!.x + box!.width * 0.4, box!.y + box!.height * 0.4)
  await expect(panels.nth(0).locator('[data-testid^="drawing-"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Remove chart 1' }).click()
  await expect(panels).toHaveCount(3)
  await expect(page.locator(`[data-chart-id="${chartId}"]`)).toHaveCount(0)
})

test('creates editable geometric shapes, text, and polylines', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('chart-panel').nth(0)
  const plot = panel.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  const point = (x: number, y: number) => ({ x: box!.x + box!.width * x, y: box!.y + box!.height * y })
  const freshPoint = async (x: number, y: number) => {
    const current = await plot.boundingBox()
    expect(current).not.toBeNull()
    return { x: current!.x + current!.width * x, y: current!.y + current!.height * y }
  }

  for (const [index, tool] of ['rectangle', 'ellipse', 'arrow'].entries()) {
    await page.getByLabel('Chart 1 drawing tool').selectOption(tool)
    const firstPoint = await freshPoint(0.25, 0.28)
    const secondPoint = await freshPoint(0.48, 0.52)
    await page.mouse.click(firstPoint.x, firstPoint.y)
    await page.mouse.click(secondPoint.x, secondPoint.y)
    const row = panel.getByTestId(`drawing-chart-1-drawing-${index + 1}`)
    await expect(row).toBeVisible()
    if (tool === 'rectangle') {
      const drawingPixels = await plot.locator('canvas').evaluateAll((canvases) => canvases.reduce((count, canvas) => {
        const context = canvas.getContext('2d')
        if (!context) return count
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
        for (let offset = 0; offset < pixels.length; offset += 4) {
          if (pixels[offset]! > 220 && pixels[offset + 1]! > 160 && pixels[offset + 2]! > 65) count += 1
        }
        return count
      }, 0))
      expect(drawingPixels).toBeGreaterThan(0)
      await page.getByLabel('Chart 1 drawing tool').selectOption('select')
      const visibleRange = await panel.getAttribute('data-visible-range')
      const selectPoint = await freshPoint(0.36, 0.28)
      await page.mouse.click(selectPoint.x, selectPoint.y)
      await expect(row).toHaveClass(/chart-drawing--selected/)
      await expect(panel).toHaveAttribute('data-visible-range', visibleRange!)
    }
    await page.getByRole('button', { name: `Select Chart 1 ${tool[0]!.toUpperCase()}${tool.slice(1)} ${index + 1}` }).click()
    if (tool === 'arrow') {
      await page.getByRole('button', { name: 'Hide Chart 1 Arrow 3' }).click()
      await expect(row).toHaveAttribute('data-visible', 'false')
      await page.getByRole('button', { name: 'Delete Chart 1 Arrow 3' }).click()
      await expect(row).toHaveCount(0)
    }
  }

  await page.getByLabel('Chart 1 drawing tool').selectOption('text')
  const textPoint = await freshPoint(0.62, 0.38)
  await page.mouse.click(textPoint.x, textPoint.y)
  const textRow = panel.locator('.chart-drawing').filter({ has: page.getByLabel('Chart 1 Text annotation 3 content') })
  await expect(textRow).toBeVisible()
  await page.getByLabel('Chart 1 Text annotation 3 content').fill('Resistance')
  await expect(textRow).toHaveAttribute('data-text', 'Resistance')
  const textAnchors = await textRow.getAttribute('data-anchors')
  await page.getByLabel('Chart 1 timeframe').selectOption('3D')
  await expect(textRow).toHaveAttribute('data-anchors', textAnchors!)

  await page.getByLabel('Chart 1 drawing tool').selectOption('polyline')
  for (const [x, y] of [[0.2, 0.7], [0.35, 0.58], [0.5, 0.68]]) {
    const current = await freshPoint(x!, y!)
    await page.mouse.click(current.x, current.y)
  }
  await page.keyboard.press('Enter')
  const polyline = panel.locator('.chart-drawing').filter({ has: page.getByRole('button', { name: /Select Chart 1 Polyline/ }) })
  await expect(polyline).toBeVisible()
  await expect(polyline).toHaveAttribute('data-anchors', /,.*,.*,/)
  await page.getByLabel('Chart 1 drawing tool').selectOption('polyline')
  const pointAfterFinish = await freshPoint(0.3, 0.75)
  await page.mouse.click(pointAfterFinish.x, pointAfterFinish.y)
  await page.keyboard.press('Escape')
  await expect(plot).toHaveAttribute('data-drawing-count', '4')
  await expect(page.getByLabel('Chart 1 drawing tool')).toHaveValue('select')
})

test('keeps parallel channel edges parallel while editing a baseline anchor', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('chart-panel').nth(0)
  const plot = panel.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  const point = (x: number, y: number) => ({ x: box!.x + box!.width * x, y: box!.y + box!.height * y })
  const first = point(0.25, 0.3)
  const second = point(0.5, 0.4)
  const width = point(0.25, 0.55)
  await page.getByLabel('Chart 1 drawing tool').selectOption('parallel-channel')
  for (const anchor of [first, second, width]) await page.mouse.click(anchor.x, anchor.y)

  const row = panel.getByTestId('drawing-chart-1-drawing-1')
  await expect(row).toBeVisible()
  const before = JSON.parse((await row.getAttribute('data-anchors'))!) as Array<{ time: number; price: number }>
  await page.getByLabel('Chart 1 drawing tool').selectOption('select')
  await page.mouse.move(first.x, first.y)
  await page.mouse.down()
  await page.mouse.move(first.x + 20, first.y + 16, { steps: 4 })
  await page.mouse.up()
  const after = JSON.parse((await row.getAttribute('data-anchors'))!) as Array<{ time: number; price: number }>
  expect(after[2]!.time - after[0]!.time).toBe(before[2]!.time - before[0]!.time)
  expect(after[2]!.price - after[0]!.price).toBeCloseTo(before[2]!.price - before[0]!.price, 8)
  await page.getByLabel('Chart 1 timeframe').selectOption('1W')
  await expect(row).toHaveAttribute('data-anchors', JSON.stringify(after))
})

test('creates and edits Fibonacci retracement and extension levels', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('chart-panel').nth(0)
  const plot = panel.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  const point = (x: number, y: number) => ({ x: box!.x + box!.width * x, y: box!.y + box!.height * y })
  await page.getByLabel('Chart 1 drawing tool').selectOption('fib-retracement')
  await page.mouse.click(point(0.25, 0.35).x, point(0.25, 0.35).y)
  await page.mouse.click(point(0.55, 0.55).x, point(0.55, 0.55).y)
  const retracement = panel.getByTestId('drawing-chart-1-drawing-1')
  await expect(retracement).toBeVisible()
  await expect(retracement.getByTestId('drawing-summary-chart-1-drawing-1')).toContainText('0%:')
  const levels = page.getByRole('textbox', { name: 'Chart 1 Fibonacci retracement 1 levels' })
  await levels.fill('0, 0.5, 1')
  await page.getByRole('button', { name: 'Apply Chart 1 Fibonacci retracement 1 levels' }).click()
  await expect(retracement).toHaveAttribute('data-levels', '0,0.5,1')
  await expect(retracement.getByTestId('drawing-summary-chart-1-drawing-1')).toContainText('50%:')
  await page.getByRole('button', { name: 'Lock Chart 1 Fibonacci retracement 1' }).click()
  await expect(levels).toBeDisabled()
  await page.getByRole('button', { name: 'Unlock Chart 1 Fibonacci retracement 1' }).click()
  await page.getByRole('button', { name: 'Hide Chart 1 Fibonacci retracement 1' }).click()
  await expect(retracement).toHaveAttribute('data-visible', 'false')
  await page.getByRole('button', { name: 'Show Chart 1 Fibonacci retracement 1' }).click()
  await page.getByRole('button', { name: 'Delete Chart 1 Fibonacci retracement 1' }).click()
  await page.getByRole('button', { name: 'Undo Chart 1 drawing' }).click()
  await expect(retracement).toBeVisible()

  await page.getByLabel('Chart 1 drawing tool').selectOption('fib-extension')
  for (const [x, y] of [[0.2, 0.65], [0.4, 0.35], [0.6, 0.5]]) await page.mouse.click(point(x!, y!).x, point(x!, y!).y)
  const extension = panel.getByTestId('drawing-chart-1-drawing-2')
  await expect(extension).toBeVisible()
  await expect(extension.getByTestId('drawing-summary-chart-1-drawing-2')).toContainText('161.8%:')
  const extensionAnchors = await extension.getAttribute('data-anchors')
  await page.getByLabel('Chart 1 timeframe').selectOption('1W')
  await expect(extension).toHaveAttribute('data-anchors', extensionAnchors!)
})

test('creates long and short position ranges and price/time measurements', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('chart-panel').nth(0)
  const plot = panel.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  const point = (x: number, y: number) => ({ x: box!.x + box!.width * x, y: box!.y + box!.height * y })

  await page.getByLabel('Chart 1 drawing tool').selectOption('long-position')
  for (const [x, y] of [[0.25, 0.48], [0.42, 0.62], [0.62, 0.32]]) await page.mouse.click(point(x!, y!).x, point(x!, y!).y)
  const longPosition = panel.getByTestId('drawing-chart-1-drawing-1')
  await expect(longPosition).toBeVisible()
  await expect(longPosition.getByTestId('drawing-summary-chart-1-drawing-1')).toContainText('Risk')
  await expect(longPosition.getByTestId('drawing-summary-chart-1-drawing-1')).toContainText('R/R')

  await page.getByLabel('Chart 1 drawing tool').selectOption('short-position')
  for (const [x, y] of [[0.3, 0.48], [0.48, 0.34], [0.66, 0.65]]) await page.mouse.click(point(x!, y!).x, point(x!, y!).y)
  const shortPosition = panel.getByTestId('drawing-chart-1-drawing-2')
  await expect(shortPosition).toBeVisible()
  await expect(shortPosition.getByTestId('drawing-summary-chart-1-drawing-2')).toContainText('Reward')

  await page.getByLabel('Chart 1 drawing tool').selectOption('price-measure')
  await page.mouse.click(point(0.2, 0.35).x, point(0.2, 0.35).y)
  await page.mouse.click(point(0.65, 0.55).x, point(0.65, 0.55).y)
  await expect(panel.getByTestId('drawing-summary-chart-1-drawing-3')).toContainText('Distance')

  await page.getByLabel('Chart 1 drawing tool').selectOption('time-measure')
  await page.mouse.click(point(0.7, 0.4).x, point(0.7, 0.4).y)
  await page.mouse.click(point(0.25, 0.6).x, point(0.25, 0.6).y)
  await expect(panel.getByTestId('drawing-summary-chart-1-drawing-4')).toContainText('Elapsed')
  await expect(panel.getByTestId('drawing-summary-chart-1-drawing-4')).toContainText(/\d+[dhms]/)

  const priceMeasure = panel.getByTestId('drawing-chart-1-drawing-3')
  const priceAnchors = await priceMeasure.getAttribute('data-anchors')
  await page.getByLabel('Chart 1 Price measurement 3 color').fill('#aabbcc')
  await page.getByRole('button', { name: 'Lock Chart 1 Price measurement 3' }).click()
  await page.getByLabel('Chart 1 drawing tool').selectOption('select')
  await page.mouse.move(point(0.2, 0.35).x, point(0.2, 0.35).y)
  await page.mouse.down()
  await page.mouse.move(point(0.28, 0.4).x, point(0.28, 0.4).y, { steps: 3 })
  await page.mouse.up()
  await expect(priceMeasure).toHaveAttribute('data-anchors', priceAnchors!)
  await page.getByRole('button', { name: 'Hide Chart 1 Price measurement 3' }).click()
  await page.getByRole('button', { name: 'Delete Chart 1 Price measurement 3' }).click()
  await page.getByRole('button', { name: 'Undo Chart 1 drawing' }).click()
  await expect(priceMeasure).toBeVisible()
})

test('synchronizes panning from each chart', async ({ page }) => {
  await page.goto('/')
  const panels = page.getByTestId('chart-panel')

  for (let index = 0; index < 4; index += 1) {
    const panel = panels.nth(index)
    const plot = panel.locator('.chart-plot')
    await plot.scrollIntoViewIfNeeded()
    const box = await plot.boundingBox()
    expect(box).not.toBeNull()
    const beforePan = await panel.getAttribute('data-visible-range')

    await page.mouse.move(box!.x + box!.width * 0.55, box!.y + box!.height * 0.5)
    await page.mouse.down()
    await page.mouse.move(box!.x + box!.width * 0.60, box!.y + box!.height * 0.5, { steps: 4 })
    await page.mouse.up()
    await expect.poll(() => panel.getAttribute('data-visible-range')).not.toBe(beforePan)
    await page.waitForTimeout(200)
    await expect.poll(async () => {
      const ranges = await panels.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-visible-range')?.split(':').map(Number)))
      if (ranges.some((range) => !range || range.length !== 2)) return false
      const starts = ranges.map((range) => range![0]!)
      const ends = ranges.map((range) => range![1]!)
      return Math.max(...starts) - Math.min(...starts) < 24 * 60 * 60 && Math.max(...ends) - Math.min(...ends) < 60
    }).toBe(true)
  }
})

test('synchronizes zooming with the other charts', async ({ page }) => {
  await page.goto('/')
  const panels = page.getByTestId('chart-panel')
  const panel = panels.nth(0)
  const plot = panel.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  const beforeZoom = await panel.getAttribute('data-visible-range')

  await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5)
  await page.mouse.wheel(0, -80)
  await expect.poll(() => panel.getAttribute('data-visible-range')).not.toBe(beforeZoom)
  await expect.poll(async () => {
    const ranges = await panels.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-visible-range')))
    return new Set(ranges).size
  }).toBe(1)
})

test('maps a synchronized crosshair into each timeframe candle', async ({ page }) => {
  await page.goto('/')
  const panels = page.getByTestId('chart-panel')
  const sourcePlot = panels.nth(0).locator('.chart-plot')
  const box = await sourcePlot.boundingBox()
  expect(box).not.toBeNull()

  await page.mouse.move(box!.x + box!.width * 0.55, box!.y + box!.height * 0.5)
  await expect.poll(() => panels.nth(0).getAttribute('data-synced-crosshair-time')).not.toBe('')

  const sourceTime = Number(await panels.nth(0).getAttribute('data-synced-crosshair-time'))
  for (const [index, timeframe] of ['1h', '4h', '1D'].entries()) {
    const expected = findCandleAtTimestamp(createFixture(timeframe), timeframe, sourceTime)
    const target = panels.nth(index + 1)
    if (expected) {
      await expect(target).toHaveAttribute('data-synced-crosshair-time', String(expected.time))
    } else {
      await expect(target).toHaveAttribute('data-synced-crosshair-time', '')
    }
  }
})

test('clears the target crosshair when the source timestamp is in a candle gap', async ({ page }) => {
  await page.goto('/')
  const panels = page.getByTestId('chart-panel')
  const sourcePlot = panels.nth(1).locator('.chart-plot')
  const box = await sourcePlot.boundingBox()
  expect(box).not.toBeNull()

  const fifteenMinuteCandles = createFixture('15m')
  const missingTimestamp = getBucketEnd('15m', fifteenMinuteCandles[FIXTURE_GAP_INDEX - 1]!.time)
  const targetTime = String(missingTimestamp)
  await page.mouse.move(box!.x + (box!.width - 64) * 4 / 24, box!.y + box!.height * 0.5)

  await expect(panels.nth(1)).toHaveAttribute('data-synced-crosshair-time', targetTime)
  await expect(panels.nth(0)).toHaveAttribute('data-synced-crosshair-time', '')
  expect(missingTimestamp).toBe(FIXTURE_END - 20 * 60 * 60)
})

test('shows when panning reaches the available sample history', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('chart-panel').nth(0)
  const plot = panel.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await page.mouse.move(box!.x + box!.width * 0.1, box!.y + box!.height * 0.5)
    await page.mouse.down()
    await page.mouse.move(box!.x + box!.width * 0.8, box!.y + box!.height * 0.5, { steps: 5 })
    await page.mouse.up()
  }

  await expect(panel).toHaveAttribute('data-history-limited', 'true')
  await expect(panel.getByText('Showing available sample history')).toBeVisible()
})

test('keeps Binance selected and does not restore sample candles after history fails', async ({ page }) => {
  await page.route('**/api/status', (route) => route.fulfill({
    json: [{ venue: 'binance', marketType: 'spot', status: 'available', message: 'Binance Spot available.' }],
  }))
  await page.route('**/api/markets?*', (route) => route.fulfill({
    json: [{
      id: { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' },
      displayName: 'BTC/USDT',
      capabilities: { timeframes: ['15m', '1h', '4h', '1D'], history: true, streaming: true },
    }],
  }))
  await page.route('**/api/history?*', (route) => route.fulfill({
    status: 429,
    json: { error: { code: 'rate_limited', message: 'Binance Spot rate limited this request.' } },
  }))
  await page.goto('/')

  await page.getByLabel('Data source').selectOption('binance')
  await expect(page.getByRole('alert')).toHaveText('Binance Spot rate limited this request.')
  await expect(page.getByLabel('Binance Spot instrument')).toHaveValue('binance:spot:BTCUSDT')
  await expect(page.getByTestId('chart-panel')).toHaveCount(4)
  for (const panel of await page.getByTestId('chart-panel').all()) {
    await expect(panel.getByText('BTC/USDT', { exact: true })).toBeVisible()
    await expect(panel).toHaveAttribute('data-candle-count', '0')
  }
})

test('keeps OKX identity selected and does not fall back after history fails', async ({ page }) => {
  const historyRequests: string[] = []
  await page.route('**/api/status', (route) => route.fulfill({
    json: [
      { venue: 'binance', marketType: 'spot', status: 'available', message: 'Binance Spot available.' },
      { venue: 'okx', marketType: 'spot', status: 'available', message: 'OKX Spot available.' },
    ],
  }))
  await page.route('**/api/markets?*', async (route) => {
    const requestUrl = new URL(route.request().url())
    if (requestUrl.searchParams.get('venue') === 'okx') {
      await route.fulfill({
        json: [{
          id: { venue: 'okx', marketType: 'spot', symbol: 'BTC-USDT' },
          displayName: 'BTC/USDT',
          capabilities: { timeframes: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'], history: true, streaming: true },
        }],
      })
      return
    }
    await route.fulfill({ json: [] })
  })
  await page.route('**/api/history?*', async (route) => {
    const requestUrl = new URL(route.request().url())
    historyRequests.push(requestUrl.searchParams.get('venue') ?? '')
    await route.fulfill({
      status: 429,
      json: { error: { code: 'rate_limited', message: 'OKX Spot rate limited this request.' } },
    })
  })
  await page.goto('/')

  await page.getByLabel('Data source').selectOption('okx')
  await expect(page.getByRole('alert')).toHaveText('OKX Spot rate limited this request.')
  await expect(page.getByLabel('OKX Spot instrument')).toHaveValue('okx:spot:BTC-USDT')
  await expect(page.getByTestId('chart-panel')).toHaveCount(4)
  await expect.poll(() => historyRequests.length).toBe(4)
  expect(historyRequests.every((venue) => venue === 'okx')).toBe(true)
  for (const panel of await page.getByTestId('chart-panel').all()) {
    await expect(panel.getByText('BTC/USDT', { exact: true })).toBeVisible()
    await expect(panel).toHaveAttribute('data-candle-count', '0')
  }
})

test('shares Binance drawings by market and isolates local drawings and OKX', async ({ page }) => {
  await page.route('**/api/status', (route) => route.fulfill({
    json: [
      { venue: 'binance', marketType: 'spot', status: 'available', message: 'Binance Spot available.' },
      { venue: 'okx', marketType: 'spot', status: 'available', message: 'OKX Spot available.' },
    ],
  }))
  await page.route('**/api/markets?*', async (route) => {
    const venue = new URL(route.request().url()).searchParams.get('venue')
    await route.fulfill({
      json: venue === 'okx' ? [{
        id: { venue: 'okx', marketType: 'spot', symbol: 'BTC-USDT' },
        displayName: 'BTC/USDT',
        capabilities: { timeframes: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'], history: true, streaming: true },
      }] : [{
        id: { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' },
        displayName: 'BTC/USDT',
        capabilities: { timeframes: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'], history: true, streaming: true },
      }],
    })
  })
  await page.route('**/api/history?*', async (route) => {
    const timeframe = new URL(route.request().url()).searchParams.get('timeframe') as Parameters<typeof createFixture>[0]
    await route.fulfill({ json: createFixture(timeframe) })
  })
  await page.goto('/')
  await page.getByLabel('Data source').selectOption('binance')
  await expect(page.getByLabel('Binance Spot instrument')).toHaveValue('binance:spot:BTCUSDT')
  await expect(page.getByTestId('chart-panel').first()).not.toHaveAttribute('data-candle-count', '0')

  const chartOne = page.getByTestId('chart-panel').nth(0)
  const plot = chartOne.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  await page.getByLabel('Chart 1 drawing tool').selectOption('horizontal-line')
  await page.mouse.click(box!.x + box!.width * 0.4, box!.y + box!.height * 0.4)
  await expect(page.getByTestId('chart-panel').nth(1).getByTestId('drawing-chart-1-drawing-1')).toBeVisible()
  await expect(page.getByLabel('Drawing sharing')).toHaveValue('shared')

  await page.getByLabel('Drawing sharing').selectOption('local')
  await expect(chartOne.locator('.chart-plot')).toHaveAttribute('data-drawing-count', '0')
  await page.getByLabel('Chart 1 drawing tool').selectOption('horizontal-line')
  await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5)
  await expect(chartOne.getByTestId('drawing-chart-1-drawing-2')).toBeVisible()
  await expect(page.getByTestId('chart-panel').nth(1).locator('.chart-plot')).toHaveAttribute('data-drawing-count', '0')

  await page.getByLabel('Drawing sharing').selectOption('shared')
  await expect(page.getByTestId('chart-panel').nth(1).getByTestId('drawing-chart-1-drawing-1')).toBeVisible()
  await expect(page.getByTestId('chart-panel').nth(1).getByTestId('drawing-chart-1-drawing-2')).toHaveCount(0)
  await page.mouse.move(8, 8)
  await page.getByLabel('Data source').selectOption('okx')
  await expect(page.getByLabel('OKX Spot instrument')).toHaveValue('okx:spot:BTC-USDT')
  await expect(page.getByTestId('chart-panel').nth(1).locator('.chart-plot')).toHaveAttribute('data-drawing-count', '0')
})

test('keeps Bybit identity selected and does not fall back after history fails', async ({ page }) => {
  const historyRequests: string[] = []
  await page.route('**/api/status', (route) => route.fulfill({
    json: [
      { venue: 'binance', marketType: 'spot', status: 'available' },
      { venue: 'okx', marketType: 'spot', status: 'available' },
      { venue: 'bybit', marketType: 'spot', status: 'available', message: 'Bybit Spot available.' },
    ],
  }))
  await page.route('**/api/markets?*', async (route) => {
    const requestUrl = new URL(route.request().url())
    if (requestUrl.searchParams.get('venue') === 'bybit') {
      await route.fulfill({
        json: [{
          id: { venue: 'bybit', marketType: 'spot', symbol: 'BTCUSDT' },
          displayName: 'BTC/USDT',
          capabilities: { timeframes: ['15m', '1h', '4h', '1D', '3D', '1W', '1M'], history: true, streaming: true },
        }],
      })
      return
    }
    await route.fulfill({ json: [] })
  })
  await page.route('**/api/history?*', async (route) => {
    const requestUrl = new URL(route.request().url())
    historyRequests.push(requestUrl.searchParams.get('venue') ?? '')
    await route.fulfill({
      status: 429,
      json: { error: { code: 'rate_limited', message: 'Bybit Spot rate limited this request.' } },
    })
  })
  await page.goto('/')

  await page.getByLabel('Data source').selectOption('bybit')
  await expect(page.getByRole('alert')).toHaveText('Bybit Spot rate limited this request.')
  await expect(page.getByLabel('Bybit Spot instrument')).toHaveValue('bybit:spot:BTCUSDT')
  await expect(page.getByTestId('chart-panel')).toHaveCount(4)
  await expect.poll(() => historyRequests.length).toBe(4)
  expect(historyRequests.every((venue) => venue === 'bybit')).toBe(true)
  for (const panel of await page.getByTestId('chart-panel').all()) {
    await expect(panel.getByText('BTC/USDT', { exact: true })).toBeVisible()
    await expect(panel).toHaveAttribute('data-candle-count', '0')
  }
})

test('keeps unverified Vietnam equity updates blocked and offers daily timeframes only', async ({ page }) => {
  let historyRequests = 0
  const streamConnections: string[] = []
  page.on('websocket', (socket) => streamConnections.push(socket.url()))
  await page.route('**/api/status', (route) => route.fulfill({
    json: [{
      venue: 'ssi', marketType: 'equity', status: 'blocked',
      message: 'SSI equity updates require verified credentials, entitlement, data rights, board coverage, and adjustment convention.',
    }],
  }))
  await page.route('**/api/markets?*', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/history?*', (route) => {
    historyRequests += 1
    return route.fulfill({ json: [] })
  })
  await page.goto('/')
  await page.getByLabel('Data source').selectOption('ssi-equity')
  await expect(page.locator('.data-badge')).toContainText('data rights')
  await expect(page.getByLabel('Vietnam Equities (SSI) instrument')).toBeDisabled()
  await expect(page.getByLabel('Chart 1 timeframe').locator('option')).toHaveCount(4)
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('1D')
  expect(historyRequests).toBe(0)
  expect(streamConnections.filter((url) => url.includes('/api/stream'))).toEqual([])
})
