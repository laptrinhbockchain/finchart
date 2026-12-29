import { describe, expect, it } from 'vitest'
import { arrowHeadPoints, hitTestDrawing, distanceToRay, distanceToSegment, parallelChannelPoints, rayEndpoint } from './drawingGeometry'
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

  it('validates channel, area, text, and variable-length polyline anchors', () => {
    expect(isValidDrawing(drawing({ type: 'parallel-channel', anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }, { time: 10, price: 120 }] }))).toBe(true)
    expect(isValidDrawing(drawing({ type: 'parallel-channel', anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }, { time: 15, price: 105 }] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'rectangle', anchors: [{ time: 10, price: 100 }, { time: 10, price: 110 }] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'ellipse', anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }] }))).toBe(true)
    expect(isValidDrawing(drawing({ type: 'ellipse', anchors: [{ time: 10, price: 100 }, { time: 20, price: 100 }] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'arrow', anchors: [{ time: 10, price: 100 }, { time: 10, price: 100 }] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'polyline', anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }, { time: 30, price: 105 }] }))).toBe(true)
    expect(isValidDrawing(drawing({ type: 'text', anchors: [{ time: 10, price: 100 }] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'text', anchors: [{ time: 10, price: 100 }], text: 'Support' }))).toBe(true)
  })

  it('preserves the channel offset when moving its first baseline anchor', () => {
    const history = new DrawingHistory()
    history.add(drawing({ type: 'parallel-channel', anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }, { time: 10, price: 120 }] }))
    expect(history.updateAnchor('drawing-1', 0, { time: 12, price: 103 })).toBe(true)
    expect(history.drawings[0]?.anchors).toEqual([{ time: 12, price: 103 }, { time: 20, price: 110 }, { time: 12, price: 123 }])
  })

  it('validates financial drawing anchors, levels, and position direction', () => {
    expect(isValidDrawing(drawing({ type: 'fib-retracement', anchors: [{ time: 10, price: 100 }, { time: 20, price: 200 }], levels: [0, 0.5, 1] }))).toBe(true)
    expect(isValidDrawing(drawing({ type: 'fib-retracement', anchors: [{ time: 10, price: 100 }, { time: 20, price: 200 }], levels: [0.5, 0.5] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'fib-extension', anchors: [{ time: 10, price: 100 }, { time: 20, price: 100 }, { time: 30, price: 150 }], levels: [1.618] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'long-position', anchors: [{ time: 10, price: 100 }, { time: 20, price: 90 }, { time: 30, price: 120 }] }))).toBe(true)
    expect(isValidDrawing(drawing({ type: 'long-position', anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }, { time: 30, price: 120 }] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'short-position', anchors: [{ time: 10, price: 100 }, { time: 20, price: 110 }, { time: 30, price: 80 }] }))).toBe(true)
    expect(isValidDrawing(drawing({ type: 'time-measure', anchors: [{ time: 10, price: 100 }, { time: 10, price: 110 }] }))).toBe(false)
    expect(isValidDrawing(drawing({ type: 'price-measure', anchors: [{ time: 10, price: 100 }, { time: 20, price: 100 }] }))).toBe(false)
  })

  it('copies and undoes Fibonacci level edits and protects them when locked', () => {
    const history = new DrawingHistory()
    const fib = drawing({ type: 'fib-retracement', anchors: [{ time: 10, price: 100 }, { time: 20, price: 200 }], levels: [0, 0.5, 1] })
    expect(history.add(fib)).toBe(true)
    const levels = [0.25, 0.75]
    expect(history.update('drawing-1', { levels })).toBe(true)
    levels[0] = 0.9
    expect(history.drawings[0]?.levels).toEqual([0.25, 0.75])
    expect(history.update('drawing-1', { locked: true })).toBe(true)
    expect(history.update('drawing-1', { levels: [0.5] })).toBe(false)
    expect(history.undo()).toBe(true)
    expect(history.drawings[0]?.locked).toBe(false)
    expect(history.drawings[0]?.levels).toEqual([0.25, 0.75])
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

  it('projects channel edges and arrowheads and hits shape boundaries', () => {
    expect(parallelChannelPoints([{ x: 1, y: 2 }, { x: 8, y: 4 }, { x: 2, y: 10 }])).toEqual([
      { x: 1, y: 2 }, { x: 8, y: 4 }, { x: 2, y: 10 }, { x: 9, y: 12 },
    ])
    expect(arrowHeadPoints({ x: 0, y: 0 }, { x: 10, y: 0 })).toHaveLength(2)

    const project = (anchor: { time: number; price: number }) => ({ x: anchor.time, y: anchor.price })
    const rectangle = drawing({ type: 'rectangle', anchors: [{ time: 0, price: 0 }, { time: 20, price: 20 }] })
    const ellipse = drawing({ type: 'ellipse', anchors: [{ time: 0, price: 0 }, { time: 20, price: 20 }] })
    const polyline = drawing({ type: 'polyline', anchors: [{ time: 0, price: 0 }, { time: 10, price: 10 }, { time: 20, price: 0 }] })
    const text = drawing({ type: 'text', anchors: [{ time: 2, price: 8 }], text: 'Note' })
    const arrow = drawing({ type: 'arrow', anchors: [{ time: 0, price: 0 }, { time: 20, price: 0 }] })
    const channel = drawing({ type: 'parallel-channel', anchors: [{ time: 0, price: 0 }, { time: 20, price: 0 }, { time: 0, price: 10 }] })
    expect(hitTestDrawing([rectangle], { x: 20, y: 10 }, project)).toEqual({ drawingId: 'drawing-1', anchorIndex: null })
    expect(hitTestDrawing([ellipse], { x: 20, y: 10 }, project)).toEqual({ drawingId: 'drawing-1', anchorIndex: null })
    expect(hitTestDrawing([polyline], { x: 15, y: 5 }, project, 4)).toEqual({ drawingId: 'drawing-1', anchorIndex: null })
    expect(hitTestDrawing([text], { x: 15, y: 1 }, project)).toEqual({ drawingId: 'drawing-1', anchorIndex: null })
    expect(hitTestDrawing([arrow], { x: 10, y: 0 }, project, 2)).toEqual({ drawingId: 'drawing-1', anchorIndex: null })
    expect(hitTestDrawing([channel], { x: 10, y: 10 }, project, 2)).toEqual({ drawingId: 'drawing-1', anchorIndex: null })
  })
})
