import { describe, expect, it, vi } from 'vitest'
import type { MarketId } from '@finchart/domain'
import { DrawingWorkspace } from './drawingWorkspace'
import type { ChartDrawing } from './drawingModel'

const binance: MarketId = { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' }
const okx: MarketId = { venue: 'okx', marketType: 'spot', symbol: 'BTCUSDT' }

function line(id: string, price = 100): ChartDrawing {
  return { id, type: 'horizontal-line', anchors: [{ time: 1, price }], style: { color: '#f3ba57', lineWidth: 2 }, visible: true, locked: false }
}

describe('DrawingWorkspace', () => {
  it('keeps drawings and notifications local to their chart and venue', () => {
    const workspace = new DrawingWorkspace()
    const chartOne = vi.fn()
    const chartTwo = vi.fn()
    const otherVenue = vi.fn()
    workspace.subscribe(binance, 'chart-1', chartOne)
    workspace.subscribe(binance, 'chart-2', chartTwo)
    workspace.subscribe(okx, 'chart-3', otherVenue)

    expect(workspace.add(binance, 'chart-1', line('line-one'))).toBe(true)
    expect(workspace.getDrawings(binance, 'chart-1')).toHaveLength(1)
    expect(workspace.getDrawings(binance, 'chart-2')).toHaveLength(0)
    expect(workspace.getDrawings(okx, 'chart-3')).toHaveLength(0)
    expect(chartOne).toHaveBeenCalledOnce()
    expect(chartTwo).not.toHaveBeenCalled()
    expect(otherVenue).not.toHaveBeenCalled()
  })

  it('updates, removes, and undoes only the owning chart collection', () => {
    const workspace = new DrawingWorkspace()
    workspace.add(binance, 'chart-1', line('line-one'))
    workspace.updateAnchor(binance, 'chart-1', 'line-one', 0, { time: 2, price: 105 })
    expect(workspace.getDrawings(binance, 'chart-2')).toEqual([])
    expect(workspace.undo(binance, 'chart-1')).toBe(true)
    expect(workspace.getDrawings(binance, 'chart-1')[0]?.anchors[0]?.price).toBe(100)
    expect(workspace.remove(binance, 'chart-1', 'line-one')).toBe(true)
    expect(workspace.getDrawings(binance, 'chart-1')).toEqual([])
  })

  it('restores legacy shared collections into chart-1 and exports them as local', () => {
    const workspace = new DrawingWorkspace()
    workspace.restoreCollections([{ id: 'legacy', schemaVersion: 1, market: binance, scope: 'shared', drawings: [line('legacy-line')], updatedAt: 1 }])
    expect(workspace.getDrawings(binance, 'chart-1').map((drawing) => drawing.id)).toEqual(['legacy-line'])
    expect(workspace.getDrawings(binance, 'chart-2')).toEqual([])
    expect(workspace.exportCollections().map((record) => record.scope)).toEqual(['local'])
  })
})
