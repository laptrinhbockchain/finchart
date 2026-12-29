import { describe, expect, it, vi } from 'vitest'
import type { MarketId } from '@finchart/domain'
import { DrawingWorkspace } from './drawingWorkspace'
import type { ChartDrawing } from './drawingModel'

const binance: MarketId = { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' }
const okx: MarketId = { venue: 'okx', marketType: 'spot', symbol: 'BTCUSDT' }

function line(id: string, price = 100): ChartDrawing {
  return {
    id,
    type: 'horizontal-line',
    anchors: [{ time: 1, price }],
    style: { color: '#f3ba57', lineWidth: 2 },
    visible: true,
    locked: false,
  }
}

describe('DrawingWorkspace', () => {
  it('shares Binance BTC/USDT and isolates OKX BTC/USDT', () => {
    const workspace = new DrawingWorkspace()
    const chartOne = vi.fn()
    const chartTwo = vi.fn()
    const otherVenue = vi.fn()
    workspace.subscribe(binance, 'chart-1', chartOne)
    workspace.subscribe(binance, 'chart-2', chartTwo)
    workspace.subscribe(okx, 'chart-3', otherVenue)

    expect(workspace.isSharingEnabled(binance)).toBe(true)
    expect(workspace.add(binance, 'chart-1', line('shared-line'))).toBe(true)
    expect(workspace.getDrawings(binance, 'chart-2')).toHaveLength(1)
    expect(workspace.getDrawings(okx, 'chart-3')).toHaveLength(0)
    expect(chartOne).toHaveBeenCalledTimes(1)
    expect(chartTwo).toHaveBeenCalledTimes(1)
    expect(otherVenue).not.toHaveBeenCalled()
  })

  it('keeps shared and local edits separate across toggles and undo', () => {
    const workspace = new DrawingWorkspace()
    workspace.add(binance, 'chart-1', line('shared-line'))
    workspace.setSharingEnabled(binance, false)
    expect(workspace.getDrawings(binance, 'chart-1')).toEqual([])
    expect(workspace.getDrawings(binance, 'chart-2')).toEqual([])

    expect(workspace.add(binance, 'chart-1', line('local-line'))).toBe(true)
    expect(workspace.update(binance, 'chart-1', 'local-line', { anchors: [{ time: 2, price: 105 }] })).toBe(true)
    expect(workspace.getDrawings(binance, 'chart-2')).toEqual([])
    expect(workspace.undo(binance, 'chart-1')).toBe(true)
    expect(workspace.getDrawings(binance, 'chart-1')[0]?.anchors[0]?.price).toBe(100)

    workspace.setSharingEnabled(binance, true)
    expect(workspace.getDrawings(binance, 'chart-2').map((drawing) => drawing.id)).toEqual(['shared-line'])
    workspace.setSharingEnabled(binance, false)
    expect(workspace.getDrawings(binance, 'chart-1').map((drawing) => drawing.id)).toEqual(['local-line'])
    expect(workspace.getDrawings(binance, 'chart-2')).toEqual([])
  })

  it('notifies only the affected chart for local edits', () => {
    const workspace = new DrawingWorkspace()
    const chartOne = vi.fn()
    const chartTwo = vi.fn()
    workspace.subscribe(binance, 'chart-1', chartOne)
    workspace.subscribe(binance, 'chart-2', chartTwo)
    workspace.setSharingEnabled(binance, false)
    chartOne.mockClear()
    chartTwo.mockClear()

    workspace.add(binance, 'chart-1', line('local-line'))
    expect(chartOne).toHaveBeenCalledTimes(1)
    expect(chartTwo).not.toHaveBeenCalled()
  })

  it('round-trips shared and local drawing collections by venue and chart', () => {
    const workspace = new DrawingWorkspace()
    workspace.add(binance, 'chart-1', line('shared'))
    workspace.setSharingEnabled(binance, false)
    workspace.add(binance, 'chart-1', line('local-one'))
    workspace.add(binance, 'chart-2', line('local-two'))
    workspace.add(okx, 'chart-3', line('okx-shared'))

    const restored = new DrawingWorkspace()
    restored.restoreCollections(workspace.exportCollections())
    restored.setSharingEnabled(binance, false)
    expect(restored.getDrawings(binance, 'chart-1').map((drawing) => drawing.id)).toEqual(['local-one'])
    expect(restored.getDrawings(binance, 'chart-2').map((drawing) => drawing.id)).toEqual(['local-two'])
    restored.setSharingEnabled(binance, true)
    expect(restored.getDrawings(binance, 'chart-1').map((drawing) => drawing.id)).toEqual(['shared'])
    expect(restored.getDrawings(okx, 'chart-3').map((drawing) => drawing.id)).toEqual(['okx-shared'])
  })
})
