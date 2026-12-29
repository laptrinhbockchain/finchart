export const DEFAULT_RETRACEMENT_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1] as const
export const DEFAULT_EXTENSION_LEVELS = [0.618, 1, 1.618, 2.618] as const
export const DRAWING_TYPES = ['trend-line', 'horizontal-line', 'vertical-line', 'ray', 'parallel-channel', 'rectangle', 'ellipse', 'polyline', 'arrow', 'text', 'fib-retracement', 'fib-extension', 'long-position', 'short-position', 'price-measure', 'time-measure'] as const
export type DrawingType = typeof DRAWING_TYPES[number]

export type DrawingAnchor = { time: number; price: number }
export type DrawingStyle = { color: string; lineWidth: number }

export type ChartDrawing = {
  id: string
  type: DrawingType
  anchors: DrawingAnchor[]
  style: DrawingStyle
  visible: boolean
  locked: boolean
  text?: string
  levels?: number[]
}

export function requiredAnchorCount(type: DrawingType): number {
  if (type === 'horizontal-line' || type === 'vertical-line' || type === 'text') return 1
  if (type === 'parallel-channel' || type === 'fib-extension' || type === 'long-position' || type === 'short-position') return 3
  return 2
}

export function isValidDrawing(drawing: ChartDrawing): boolean {
  const anchorCount = drawing.anchors.length
  if (!drawing.id) return false
  if (drawing.type === 'polyline' ? anchorCount < 2 : anchorCount !== requiredAnchorCount(drawing.type)) return false
  if (!drawing.anchors.every((anchor) => Number.isFinite(anchor.time) && Number.isFinite(anchor.price))) return false
  if (!Number.isFinite(drawing.style.lineWidth) || drawing.style.lineWidth < 1 || !drawing.style.color) return false
  if (drawing.type === 'text' && !drawing.text?.trim()) return false
  if (drawing.type === 'fib-retracement' || drawing.type === 'fib-extension') {
    const levels = drawing.levels
    if (!levels?.length || !levels.every(Number.isFinite) || new Set(levels).size !== levels.length) return false
    if (drawing.anchors[0]?.price === drawing.anchors[1]?.price) return false
  }
  if (drawing.type === 'long-position' || drawing.type === 'short-position') {
    const [entry, stop, target] = drawing.anchors
    if (!entry || !stop || !target || entry.price === stop.price || entry.price === target.price || (entry.time === stop.time && entry.time === target.time)) return false
    if (drawing.type === 'long-position' ? !(stop.price < entry.price && target.price > entry.price) : !(stop.price > entry.price && target.price < entry.price)) return false
  }
  if (drawing.type === 'time-measure') {
    if (drawing.anchors[0]?.time === drawing.anchors[1]?.time) return false
  }
  if (drawing.type === 'price-measure' && drawing.anchors[0]?.price === drawing.anchors[1]?.price) return false
  if (drawing.type === 'parallel-channel') {
    const [first, second, width] = drawing.anchors
    if (!first || !second || !width || (first.time === second.time && first.price === second.price)) return false
    const cross = (second.time - first.time) * (width.price - first.price) - (second.price - first.price) * (width.time - first.time)
    if (cross === 0) return false
  } else if (drawing.type === 'rectangle' || drawing.type === 'ellipse') {
    const [first, second] = drawing.anchors
    if (first?.time === second?.time || first?.price === second?.price) return false
  } else if (drawing.type === 'arrow' || drawing.type === 'trend-line' || drawing.type === 'ray') {
    const [first, second] = drawing.anchors
    if (first?.time === second?.time && first?.price === second?.price) return false
  } else if (drawing.type === 'polyline') {
    const first = drawing.anchors[0]
    if (drawing.anchors.every((anchor) => anchor.time === first?.time && anchor.price === first?.price)) return false
  }
  return true
}

function cloneDrawings(drawings: readonly ChartDrawing[]): ChartDrawing[] {
  return drawings.map((drawing) => ({
    ...drawing,
    anchors: drawing.anchors.map((anchor) => ({ ...anchor })),
    style: { ...drawing.style },
    ...(drawing.levels ? { levels: [...drawing.levels] } : {}),
  }))
}

export class DrawingHistory {
  private current: ChartDrawing[] = []
  private past: ChartDrawing[][] = []

  get drawings(): readonly ChartDrawing[] {
    return this.current
  }

  get canUndo(): boolean {
    return this.past.length > 0
  }

  restore(drawings: readonly ChartDrawing[]): boolean {
    if (drawings.some((drawing) => !isValidDrawing(drawing)) || new Set(drawings.map((drawing) => drawing.id)).size !== drawings.length) return false
    this.current = cloneDrawings(drawings)
    this.past = []
    return true
  }

  add(drawing: ChartDrawing): boolean {
    if (!isValidDrawing(drawing) || this.current.some((item) => item.id === drawing.id)) return false
    this.save()
    this.current = [...this.current, cloneDrawings([drawing])[0]!]
    return true
  }

  update(id: string, patch: Partial<Pick<ChartDrawing, 'anchors' | 'style' | 'visible' | 'locked' | 'text' | 'levels'>>): boolean {
    const existing = this.current.find((drawing) => drawing.id === id)
    if (!existing) return false
    if (existing.locked && ('anchors' in patch || 'style' in patch || 'text' in patch || 'levels' in patch)) return false
    const updated = { ...existing, ...patch, anchors: patch.anchors?.map((anchor) => ({ ...anchor })) ?? existing.anchors, style: patch.style ? { ...patch.style } : existing.style, levels: patch.levels ? [...patch.levels] : existing.levels }
    if (!isValidDrawing(updated)) return false
    this.save()
    this.current = this.current.map((drawing) => drawing.id === id ? updated : drawing)
    return true
  }

  updateAnchor(id: string, index: number, anchor: DrawingAnchor): boolean {
    const drawing = this.current.find((item) => item.id === id)
    if (!drawing || drawing.locked || index < 0 || index >= drawing.anchors.length) return false
    const anchors = drawing.anchors.map((item, itemIndex) => itemIndex === index ? { ...anchor } : item)
    if (drawing.type === 'parallel-channel' && index === 0) {
      const oldAnchor = drawing.anchors[0]!
      const widthAnchor = drawing.anchors[2]!
      anchors[2] = {
        time: widthAnchor.time + anchor.time - oldAnchor.time,
        price: widthAnchor.price + anchor.price - oldAnchor.price,
      }
    }
    return this.update(id, { anchors })
  }

  remove(id: string): boolean {
    if (!this.current.some((drawing) => drawing.id === id)) return false
    this.save()
    this.current = this.current.filter((drawing) => drawing.id !== id)
    return true
  }

  undo(): boolean {
    const previous = this.past.pop()
    if (!previous) return false
    this.current = previous
    return true
  }

  private save(): void {
    this.past.push(cloneDrawings(this.current))
  }
}
