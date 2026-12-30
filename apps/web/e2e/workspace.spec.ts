import { expect, test, type Page } from '@playwright/test'
import { createFixture, FIXTURE_END, FIXTURE_GAP_INDEX } from '../src/charts/fixtures'
import { findCandleAtTimestamp } from '../src/charts/candleMapping'
import { getBucketEnd } from '../src/charts/timeframes'

async function management(page: Page, open = true) {
  const dialog = page.getByRole('dialog', { name: 'Workspace management' })
  if (open && !await dialog.isVisible()) await page.getByRole('button', { name: 'Management' }).click()
  if (!open && await dialog.isVisible()) await page.getByRole('button', { name: 'Back to charts' }).click()
}

async function selectSource(page: Page, source: string) {
  const wasOpen = await page.getByRole('dialog', { name: 'Workspace management' }).isVisible()
  await management(page)
  await page.getByLabel('Data source').selectOption(source)
  if (!wasOpen) await management(page, false)
}

async function expectSymbol(page: Page, venue: string, symbol: string) {
  await expect(page.getByLabel('Symbol')).toHaveValue(JSON.stringify([venue, 'spot', symbol]))
}

const toolLabels: Record<string, string> = {
  select: 'Select', 'trend-line': 'Trend line', 'horizontal-line': 'Horizontal line',
  'vertical-line': 'Vertical line', ray: 'Ray', 'parallel-channel': 'Parallel channel',
  rectangle: 'Rectangle', ellipse: 'Ellipse', polyline: 'Polyline', arrow: 'Arrow', text: 'Text',
  'fib-retracement': 'Fibonacci retracement', 'fib-extension': 'Fibonacci extension',
  'long-position': 'Long position', 'short-position': 'Short position',
  'price-measure': 'Price measurement', 'time-measure': 'Time measurement',
}
async function selectTool(page: Page, tool: string) {
  await page.getByRole('button', { name: 'Chart 1 drawing tool: ' + toolLabels[tool], exact: true }).click()
}
async function addIndicator(page: Page, chart: number, kind: string, period?: string) {
  await page.getByRole('button', { name: `Chart ${chart} Add Indicator` }).click()
  const dialog = page.getByRole('dialog', { name: 'Add Indicator' })
  await dialog.getByLabel(`Chart ${chart} indicator type`).selectOption(kind)
  if (period) await dialog.getByLabel('Period').fill(period)
  await dialog.getByRole('button', { name: 'Add', exact: true }).click()
}
async function indicatorPeriod(page: Page, chart: number, kind: string, period: string) {
  await page.getByRole('button', { name: `Settings Chart ${chart} ${kind}` }).click()
  const dialog = page.getByRole('dialog', { name: 'Indicator settings' })
  await dialog.getByLabel('Period').fill(period)
  await dialog.getByRole('button', { name: 'Apply' }).click()
}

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

test('saves named layouts explicitly and restores the latest workspace session', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Remove chart 4' }).click()
  await addIndicator(page, 1, 'sma', '3')
  page.once('dialog', (dialog) => dialog.accept('Compact'))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByLabel('Layout').locator('option', { hasText: 'Compact' })).toHaveCount(1)
  await page.getByLabel('Chart 1 timeframe').selectOption('4h')
  await page.getByLabel('Chart 1 price display').selectOption('line')
  await page.getByLabel('Layout').selectOption({ label: 'Working session' })
  page.once('dialog', (dialog) => dialog.accept('Wide'))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByLabel('Layout').locator('option', { hasText: 'Wide' })).toHaveCount(1)
  await page.getByLabel('Layout').selectOption({ label: 'Compact' })
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('15m')
  await expect(page.getByLabel('Chart 1 price display')).toHaveValue('candlestick')
  await expect(page.getByTestId('chart-panel')).toHaveCount(3)
  await expect(page.getByTestId('indicator-chart-1-indicator-1')).toBeVisible()
  await page.getByLabel('Chart 1 timeframe').selectOption('1D')
  await page.getByLabel('Layout').selectOption({ label: 'Wide' })
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('4h')
  await expect(page.getByLabel('Chart 1 price display')).toHaveValue('line')
  await page.getByLabel('Layout').selectOption({ label: 'Compact' })
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('15m')
  await page.getByLabel('Chart 1 timeframe').selectOption('1D')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.waitForTimeout(800)
  await page.reload()
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('1D')
  await expect(page.getByLabel('Layout').locator('option', { hasText: 'Wide' })).toHaveCount(1)
  await page.getByLabel('Layout').selectOption({ label: 'Wide' })
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('4h')
})

test('previews backup imports, supports cancel, and explicitly replaces local settings', async ({ page }) => {
  await page.goto('/')
  await management(page)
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
  await expect(page.getByLabel('Layout')).toBeFocused()
  await management(page)
  const sourceSelect = page.getByLabel('Data source')
  await sourceSelect.focus()
  await expect(sourceSelect).toBeFocused()
  const focusOutline = await sourceSelect.evaluate((element) => ({ style: getComputedStyle(element).outlineStyle, width: getComputedStyle(element).outlineWidth }))
  expect(focusOutline.style).not.toBe('none')
  expect(Number.parseFloat(focusOutline.width)).toBeGreaterThan(0)
  const columns = await page.locator('.chart-grid').evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length)
  expect(columns).toBe(1)
  await page.getByLabel('Import backup file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{broken') })
  await expect(page.getByRole('alert')).toContainText('backup')
  await management(page, false)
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

  await addIndicator(page, 1, 'sma')
  await indicatorPeriod(page, 1, 'SMA', '3')
  const firstIndicator = page.getByTestId('indicator-chart-1-indicator-1')
  await expect(firstIndicator).toHaveAttribute('data-output-ready', 'true')

  await addIndicator(page, 2, 'ema')
  await indicatorPeriod(page, 2, 'EMA', '5')
  const secondIndicator = page.getByTestId('indicator-chart-2-indicator-1')
  await expect(secondIndicator).toHaveAttribute('data-output-ready', 'true')

  await indicatorPeriod(page, 1, 'SMA', '7')
  await page.getByRole('button', { name: 'Settings Chart 2 EMA' }).click()
  await expect(page.getByRole('dialog', { name: 'Indicator settings' }).getByLabel('Period')).toHaveValue('5')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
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
  await addIndicator(page, 1, 'volume')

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
  await management(page)
  const categoryPanel = page.locator('.category-manager')
  await categoryPanel.locator('summary').click()
  await expect(categoryPanel.getByText('No categories yet.', { exact: false })).toBeVisible()
  await categoryPanel.getByLabel('New category name').fill('Core')
  await categoryPanel.getByRole('button', { name: 'Create category' }).click()
  await categoryPanel.getByLabel('New category name').fill('Watch')
  await categoryPanel.getByRole('button', { name: 'Create category' }).click()
  await expect(categoryPanel.getByLabel('Selected category')).toHaveValue(/.+/)

  await selectSource(page, 'binance')
  await expectSymbol(page, 'binance', 'BTCUSDT')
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
  await selectSource(page, 'okx')
  await expectSymbol(page, 'okx', 'BTC-USDT')
  await categoryPanel.getByLabel('Search instruments').fill('BTC')
  await categoryPanel.getByRole('button', { name: 'Add okx BTC-USDT to Watch' }).click()
  await page.mouse.move(8, 8)
  await selectSource(page, 'binance')
  await expectSymbol(page, 'binance', 'BTCUSDT')
  await categoryPanel.locator('.category-manager__members li').filter({ hasText: 'okx' }).getByRole('button', { name: 'Open' }).click()
  await expectSymbol(page, 'okx', 'BTC-USDT')
  await management(page)

  await categoryPanel.getByLabel('Selected category').selectOption({ label: 'Main' })
  await categoryPanel.getByLabel('New category name').fill('Temporary')
  await categoryPanel.getByRole('button', { name: 'Create category' }).click()
  await categoryPanel.getByRole('button', { name: 'Delete category Temporary' }).click()
  await expect(categoryPanel.getByLabel('Selected category').locator('option')).toHaveCount(2)

  const watchId = await categoryPanel.getByLabel('Selected category').locator('option', { hasText: 'Watch' }).getAttribute('value')
  await page.reload()
  await management(page)
  await expect(categoryPanel.locator('summary')).toBeVisible()
  await categoryPanel.locator('summary').click()
  await categoryPanel.getByLabel('Selected category').selectOption(watchId!)
  await expect(categoryPanel.locator('.category-manager__members li')).toHaveCount(2)
  await expect(categoryPanel.locator('.category-manager__members')).toContainText('binance spot · BTCUSDT')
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
  await selectTool(page, 'trend-line')

  const firstAnchor = { x: box!.x + box!.width * 0.3, y: box!.y + box!.height * 0.32 }
  const secondAnchor = { x: box!.x + box!.width * 0.45, y: box!.y + box!.height * 0.43 }
  await page.mouse.click(firstAnchor.x, firstAnchor.y)
  await page.mouse.click(secondAnchor.x, secondAnchor.y)

  const row = panel.getByTestId('drawing-chart-1-drawing-1')
  await expect(row).toBeVisible()
  const anchorsBeforeDrag = await row.getAttribute('data-anchors')
  const visibleRangeBeforeDrag = await panel.getAttribute('data-visible-range')
  await selectTool(page, 'select')
  const currentBox = (await plot.boundingBox())!
  firstAnchor.x = currentBox.x + (firstAnchor.x - box!.x) / box!.width * currentBox.width
  firstAnchor.y = currentBox.y + (firstAnchor.y - box!.y) / box!.height * currentBox.height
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

  await selectTool(page, 'horizontal-line')
  await page.mouse.click(anchor.x, anchor.y)
  await expect(panel.getByTestId('drawing-chart-1-drawing-1')).toBeVisible()
  await selectTool(page, 'vertical-line')
  await page.mouse.click(anchor.x + 40, anchor.y)
  await expect(panel.getByTestId('drawing-chart-1-drawing-2')).toBeVisible()
  await selectTool(page, 'ray')
  await page.mouse.click(anchor.x, anchor.y)
  await expect(plot).toHaveAttribute('data-drawing-count', '2')
  await page.keyboard.press('Escape')
  await expect(plot).toHaveAttribute('data-drawing-count', '2')
  await expect(page.getByRole('button', { name: 'Chart 1 drawing tool: Select', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('removes drawing primitives with their chart', async ({ page }) => {
  await page.goto('/')
  const panels = page.getByTestId('chart-panel')
  const chartId = await panels.nth(0).getAttribute('data-chart-id')
  const plot = panels.nth(0).locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  await selectTool(page, 'horizontal-line')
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
    await selectTool(page, tool)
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
      await selectTool(page, 'select')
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

  await selectTool(page, 'text')
  const textPoint = await freshPoint(0.62, 0.38)
  await page.mouse.click(textPoint.x, textPoint.y)
  const textRow = panel.locator('.chart-drawing').filter({ has: page.getByLabel('Chart 1 Text annotation 3 content') })
  await expect(textRow).toBeVisible()
  await page.getByLabel('Chart 1 Text annotation 3 content').fill('Resistance')
  await expect(textRow).toHaveAttribute('data-text', 'Resistance')
  const textAnchors = await textRow.getAttribute('data-anchors')
  await page.getByLabel('Chart 1 timeframe').selectOption('3D')
  await expect(textRow).toHaveAttribute('data-anchors', textAnchors!)

  await selectTool(page, 'polyline')
  for (const [x, y] of [[0.2, 0.7], [0.35, 0.58], [0.5, 0.68]]) {
    const current = await freshPoint(x!, y!)
    await page.mouse.click(current.x, current.y)
  }
  await page.keyboard.press('Enter')
  const polyline = panel.locator('.chart-drawing').filter({ has: page.getByRole('button', { name: /Select Chart 1 Polyline/ }) })
  await expect(polyline).toBeVisible()
  await expect(polyline).toHaveAttribute('data-anchors', /,.*,.*,/)
  await selectTool(page, 'polyline')
  const pointAfterFinish = await freshPoint(0.3, 0.75)
  await page.mouse.click(pointAfterFinish.x, pointAfterFinish.y)
  await page.keyboard.press('Escape')
  await expect(plot).toHaveAttribute('data-drawing-count', '4')
  await expect(page.getByRole('button', { name: 'Chart 1 drawing tool: Select', exact: true })).toHaveAttribute('aria-pressed', 'true')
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
  await selectTool(page, 'parallel-channel')
  for (const anchor of [first, second, width]) await page.mouse.click(anchor.x, anchor.y)

  const row = panel.getByTestId('drawing-chart-1-drawing-1')
  await expect(row).toBeVisible()
  const before = JSON.parse((await row.getAttribute('data-anchors'))!) as Array<{ time: number; price: number }>
  await selectTool(page, 'select')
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
  await selectTool(page, 'fib-retracement')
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

  await selectTool(page, 'fib-extension')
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

  await selectTool(page, 'long-position')
  for (const [x, y] of [[0.25, 0.48], [0.42, 0.62], [0.62, 0.32]]) await page.mouse.click(point(x!, y!).x, point(x!, y!).y)
  const longPosition = panel.getByTestId('drawing-chart-1-drawing-1')
  await expect(longPosition).toBeVisible()
  await expect(longPosition.getByTestId('drawing-summary-chart-1-drawing-1')).toContainText('Risk')
  await expect(longPosition.getByTestId('drawing-summary-chart-1-drawing-1')).toContainText('R/R')

  await selectTool(page, 'short-position')
  for (const [x, y] of [[0.3, 0.48], [0.48, 0.34], [0.66, 0.65]]) await page.mouse.click(point(x!, y!).x, point(x!, y!).y)
  const shortPosition = panel.getByTestId('drawing-chart-1-drawing-2')
  await expect(shortPosition).toBeVisible()
  await expect(shortPosition.getByTestId('drawing-summary-chart-1-drawing-2')).toContainText('Reward')

  await selectTool(page, 'price-measure')
  await page.mouse.click(point(0.2, 0.35).x, point(0.2, 0.35).y)
  await page.mouse.click(point(0.65, 0.55).x, point(0.65, 0.55).y)
  await expect(panel.getByTestId('drawing-summary-chart-1-drawing-3')).toContainText('Distance')

  await selectTool(page, 'time-measure')
  await page.mouse.click(point(0.7, 0.4).x, point(0.7, 0.4).y)
  await page.mouse.click(point(0.25, 0.6).x, point(0.25, 0.6).y)
  await expect(panel.getByTestId('drawing-summary-chart-1-drawing-4')).toContainText('Elapsed')
  await expect(panel.getByTestId('drawing-summary-chart-1-drawing-4')).toContainText(/\d+[dhms]/)

  const priceMeasure = panel.getByTestId('drawing-chart-1-drawing-3')
  const priceAnchors = await priceMeasure.getAttribute('data-anchors')
  await page.getByLabel('Chart 1 Price measurement 3 color').fill('#aabbcc')
  await page.getByRole('button', { name: 'Lock Chart 1 Price measurement 3' }).click()
  await selectTool(page, 'select')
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

  await selectSource(page, 'binance')
  await expect(page.getByRole('alert')).toHaveText('Binance Spot rate limited this request.')
  await expectSymbol(page, 'binance', 'BTCUSDT')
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

  await selectSource(page, 'okx')
  await expect(page.getByRole('alert')).toHaveText('OKX Spot rate limited this request.')
  await expectSymbol(page, 'okx', 'BTC-USDT')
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
  await selectSource(page, 'binance')
  await expectSymbol(page, 'binance', 'BTCUSDT')
  await expect(page.getByTestId('chart-panel').first()).not.toHaveAttribute('data-candle-count', '0')

  const chartOne = page.getByTestId('chart-panel').nth(0)
  const plot = chartOne.locator('.chart-plot')
  const box = await plot.boundingBox()
  expect(box).not.toBeNull()
  await selectTool(page, 'horizontal-line')
  await page.mouse.click(box!.x + box!.width * 0.4, box!.y + box!.height * 0.4)
  await expect(page.getByTestId('chart-panel').nth(1).getByTestId('drawing-chart-1-drawing-1')).toBeVisible()
  await management(page)
  await expect(page.getByLabel('Drawing sharing')).toHaveValue('shared')

  await page.getByLabel('Drawing sharing').selectOption('local')
  await management(page, false)
  await expect(chartOne.locator('.chart-plot')).toHaveAttribute('data-drawing-count', '0')
  await selectTool(page, 'horizontal-line')
  await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5)
  await expect(chartOne.getByTestId('drawing-chart-1-drawing-2')).toBeVisible()
  await expect(page.getByTestId('chart-panel').nth(1).locator('.chart-plot')).toHaveAttribute('data-drawing-count', '0')

  await management(page)
  await page.getByLabel('Drawing sharing').selectOption('shared')
  await management(page, false)
  await expect(page.getByTestId('chart-panel').nth(1).getByTestId('drawing-chart-1-drawing-1')).toBeVisible()
  await expect(page.getByTestId('chart-panel').nth(1).getByTestId('drawing-chart-1-drawing-2')).toHaveCount(0)
  await page.mouse.move(8, 8)
  await selectSource(page, 'okx')
  await expectSymbol(page, 'okx', 'BTC-USDT')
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

  await selectSource(page, 'bybit')
  await expect(page.getByRole('alert')).toHaveText('Bybit Spot rate limited this request.')
  await expectSymbol(page, 'bybit', 'BTCUSDT')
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
  await selectSource(page, 'ssi-equity')
  await expect(page.locator('.data-badge')).toContainText('data rights')
  await expect(page.getByLabel('Symbol')).toBeDisabled()
  await expect(page.getByLabel('Chart 1 timeframe').locator('option')).toHaveCount(4)
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('1D')
  expect(historyRequests).toBe(0)
  expect(streamConnections.filter((url) => url.includes('/api/stream'))).toEqual([])
})

test('restores independent layout drawings and retains indicators across price displays', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await addIndicator(page, 1, 'sma', '5')
  await selectTool(page, 'horizontal-line')
  const panel = page.getByTestId('chart-panel').first()
  const box = (await panel.locator('.chart-plot').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.4)
  const drawing = panel.getByTestId('drawing-chart-1-drawing-1')
  await expect(drawing).toBeVisible()
  await page.getByLabel('Chart 1 price display').selectOption('area')
  await expect(panel.getByRole('img', { name: 'BTC/USDT 15m area chart' })).toBeVisible()
  await expect(panel.getByTestId('indicator-chart-1-indicator-1')).toHaveAttribute('data-output-ready', 'true')
  await expect(drawing).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept('With drawing'))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByLabel('Layout').locator('option', { hasText: 'With drawing' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Delete Chart 1 Horizontal line 1' }).click()
  await expect(drawing).toHaveCount(0)
  await page.getByLabel('Chart 1 price display').selectOption('line')
  await page.getByLabel('Layout').selectOption({ label: 'Working session' })
  page.once('dialog', (dialog) => dialog.accept('Without drawing'))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByLabel('Layout').locator('option', { hasText: 'Without drawing' })).toHaveCount(1)
  await page.getByLabel('Layout').selectOption({ label: 'With drawing' })
  await expect(drawing).toBeVisible()
  await expect(page.getByLabel('Chart 1 price display')).toHaveValue('area')
  await page.getByRole('button', { name: 'Delete Chart 1 Horizontal line 1' }).click()
  await page.getByLabel('Layout').selectOption({ label: 'Without drawing' })
  await expect(drawing).toHaveCount(0)
  await page.getByLabel('Layout').selectOption({ label: 'With drawing' })
  await expect(drawing).toBeVisible()
  expect(errors).toEqual([])
})

test('validates indicator settings and keeps the chart usable at different viewport sizes', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 950 })
  await page.goto('/')
  await addIndicator(page, 2, 'ema', '5')
  await page.getByRole('button', { name: 'Settings Chart 2 EMA' }).click()
  const dialog = page.getByRole('dialog', { name: 'Indicator settings' })
  await dialog.getByLabel('Period').fill('0')
  await dialog.getByRole('button', { name: 'Apply' }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Period')).toBeFocused()
  await dialog.getByLabel('Period').fill('8')
  await dialog.getByRole('button', { name: 'Apply' }).click()
  await page.getByRole('button', { name: 'Settings Chart 2 EMA' }).click()
  await expect(dialog.getByLabel('Period')).toHaveValue('8')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Add chart' })).toBeVisible()
  await page.getByRole('button', { name: 'Chart 1 drawing tool: Select', exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Chart 1 drawing tool: Trend line', exact: true })).toBeFocused()
})

test('shows empty categories and preserves the current-source fallback', async ({ page }) => {
  await page.goto('/')
  await management(page)
  const categories = page.locator('.category-manager')
  await categories.locator('summary').click()
  await categories.getByLabel('New category name').fill('Empty')
  await categories.getByRole('button', { name: 'Create category' }).click()
  await expect(categories.getByLabel('Selected category')).toHaveValue(/.+/)
  await management(page, false)
  await page.getByLabel('Chart category').selectOption({ label: 'Empty' })
  await expect(page.getByLabel('Symbol')).toBeDisabled()
  await page.getByLabel('Chart category').selectOption('')
  await expectSymbol(page, 'sample', 'BTC/USDT')
})

test('restores the saved visible time range after zooming', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('chart-panel').first()
  const box = (await panel.locator('.chart-plot').boundingBox())!
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5)
  const initial = await panel.getAttribute('data-visible-range')
  await page.mouse.wheel(0, -300)
  await expect.poll(() => panel.getAttribute('data-visible-range')).not.toBe(initial)
  await page.waitForTimeout(900)
  const savedRange = (await panel.getAttribute('data-visible-range'))!.split(':').map(Number)
  page.once('dialog', (dialog) => dialog.accept('Zoomed'))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByLabel('Layout').locator('option', { hasText: 'Zoomed' })).toHaveCount(1)
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5)
  await page.mouse.wheel(0, 500)
  await expect.poll(() => panel.getAttribute('data-visible-range')).not.toBe(savedRange.join(':'))
  await page.getByLabel('Layout').selectOption({ label: 'Working session' })
  await page.getByLabel('Layout').selectOption({ label: 'Zoomed' })
  await expect.poll(async () => {
    const range = (await panel.getAttribute('data-visible-range'))!.split(':').map(Number)
    return Math.max(Math.abs(range[0]! - savedRange[0]!), Math.abs(range[1]! - savedRange[1]!))
  }).toBeLessThanOrEqual(900)
})

test('opens a legacy preset from backup with default price display', async ({ page }) => {
  await page.goto('/')
  await management(page)
  const config = {
    schemaVersion: 1, market: { venue: 'sample', marketType: 'spot', symbol: 'BTC/USDT' },
    charts: [{ id: 'chart-1', timeframe: '1D', indicators: [] }],
    drawingSharing: true, drawingReferences: { sharedId: 'shared', localIdsByChart: {} },
  }
  const backup = {
    format: 'finchart-local-backup', schemaVersion: 1, exportedAt: new Date().toISOString(),
    categories: [], drawings: [], session: null,
    presets: [{ id: 'legacy', name: 'Legacy', schemaVersion: 1, updatedAt: 1, config }],
  }
  await page.getByLabel('Import backup file').setInputFiles({
    name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Import backup', exact: true }).click()
  await expect(page.getByText('Backup imported using merge mode.')).toBeVisible()
  await management(page, false)
  await page.getByLabel('Layout').selectOption({ label: 'Legacy' })
  await expect(page.getByTestId('chart-panel')).toHaveCount(1)
  await expect(page.getByLabel('Chart 1 timeframe')).toHaveValue('1D')
  await expect(page.getByLabel('Chart 1 price display')).toHaveValue('candlestick')
  await page.getByLabel('Chart 1 price display').selectOption('line')
  await page.getByLabel('Layout').selectOption({ label: 'Working session' })
  await page.getByLabel('Layout').selectOption({ label: 'Legacy' })
  await expect(page.getByLabel('Chart 1 price display')).toHaveValue('candlestick')
})
