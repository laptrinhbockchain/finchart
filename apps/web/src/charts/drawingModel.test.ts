import { describe, expect, it } from 'vitest'
import { hitTestDrawing, distanceToRay, distanceToSegment, rayEndpoint } from './drawingGeometry'
import { DrawingHistory, isValidDrawing, type ChartDrawing } from './drawingModel'

function drawing(overrides: Partial<ChartDrawing> = {}): ChartDrawing {
  return {
    id: 'drawing-1',
    type: 'trend-line',
    anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }],
    style: { color: '#f3ba57', lineWidth: 2 },
    visible: true,
    locked: false,
    ...overrides,
  }
}

describe('drawing model', () => {
  it('validates required anchors and finite domain coordinates', () => {
    expect(isValidDrawing(drawing())).toBe(true)
    expect(isValidDrawing(drawing({ type: 'horizontal-line', anchors: [{ time: 10, price: 100 }] }))).toBe(true)
    expect(isValidDrawing(drawing({ anchors: [{ time: 10, price: Number.NaN }, { time: 20, price: 110 }] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'vertical-line', anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }] }))).toBe(false)
    expect(JSON.parse(JSON.stringify(drawing()))).toEqual(drawing())
  })

  it('keeps edits immutable, prevents locked anchor changes, and undoes mutations', () => {
    const history = new DrawingHistory()
    expect(history.add(drawing())).toBe(true)
    expect(history.update('drawing-1', { style: { color: '#ffffff', lineWidth: 2 } })).toBe(true)
    expect(history.update('drawing-1', { locked: true })).toBe(true)
    const beforeLockedEdit = JSON.stringify(history.drawings)
    expect(history.updateAnchor('drawing-1', 0, { time: 15, price: 105 })).toBe(false)
    expect(JSON.stringify(history.drawings)).toBe(beforeLockedEdit)
    expect(history.update('drawing-1', { visible: false })).toBe(true)
    expect(history.undo()).toBe(true)
    expect(history.drawings[0]?.visible).toBe(true)
    expect(history.remove('drawing-1')).toBe(true)
    expect(history.undo()).toBe(true)
    expect(history.drawings).toHaveLength(1)
  })
})

describe('drawing geometry', () => {
  it('measures line segments and rays in screen coordinates', () => {
    expect(distanceToSegment({ x: 4, y: 2 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(2)
    expect(distanceToSegment({ x: 4, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0 })).toBe(0)
    expect(distanceToRay({ x: -2, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(2)
    expect(rayEndpoint({ x: 5, y: 5 }, { x: 8, y: 7 }, 20, 20)).toEqual({ x: 20, y: 15 })
  })

  it('hits visible anchors before line bodies and skips hidden drawings', () => {
    const first = drawing()
    const hidden = drawing({ id: 'hidden', visible: false })
    const project = (anchor: { time: number; price: number }) => ({ x: anchor.time * 10, y: anchor.price })

    expect(hitTestDrawing([first, hidden], { x: 100, y: 100 }, project)).toEqual({ drawingId: 'drawing-1', anchorIndex: 0 })
    expect(hitTestDrawing([first], { x: 150, y: 105 }, project)).toEqual({ drawingId: 'drawing-1', anchorIndex: null })
    expect(hitTestDrawing([hidden], { x: 100, y: 100 }, project)).toBeNull()
  })
})
