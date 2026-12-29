import type { ChartDrawing, DrawingAnchor } from './drawingModel'

export type Point = { x: number; y: number }
export type DrawingHit = { drawingId: string; anchorIndex: number | null }
export type PointProjector = (anchor: DrawingAnchor) => Point | null

export function distanceToSegment(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return Math.hypot(point.x - start.x, point.y - start.y)
  const ratio = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared))
  return Math.hypot(point.x - (start.x + ratio * dx), point.y - (start.y + ratio * dy))
}

export function distanceToRay(point: Point, origin: Point, directionPoint: Point): number {
  const dx = directionPoint.x - origin.x
  const dy = directionPoint.y - origin.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return Math.hypot(point.x - origin.x, point.y - origin.y)
  const ratio = Math.max(0, ((point.x - origin.x) * dx + (point.y - origin.y) * dy) / lengthSquared)
  return Math.hypot(point.x - (origin.x + ratio * dx), point.y - (origin.y + ratio * dy))
}

export function rayEndpoint(origin: Point, through: Point, width: number, height: number): Point | null {
  const dx = through.x - origin.x
  const dy = through.y - origin.y
  if (dx === 0 && dy === 0) return null
  const candidates = [
    dx > 0 ? (width - origin.x) / dx : dx < 0 ? -origin.x / dx : Infinity,
    dy > 0 ? (height - origin.y) / dy : dy < 0 ? -origin.y / dy : Infinity,
  ].filter((value) => value >= 0 && Number.isFinite(value))
  const ratio = Math.min(...candidates)
  if (!Number.isFinite(ratio)) return null
  return { x: origin.x + dx * ratio, y: origin.y + dy * ratio }
}

export function parallelChannelPoints(points: Point[]): [Point, Point, Point, Point] | null {
  const [first, second, offsetStart] = points
  if (!first || !second || !offsetStart) return null
  return [first, second, offsetStart, { x: second.x + offsetStart.x - first.x, y: second.y + offsetStart.y - first.y }]
}

export function arrowHeadPoints(start: Point, end: Point, length = 10): [Point, Point] {
  const angle = Math.atan2(end.y - start.y, end.x - start.x)
  return [
    { x: end.x - length * Math.cos(angle - Math.PI / 6), y: end.y - length * Math.sin(angle - Math.PI / 6) },
    { x: end.x - length * Math.cos(angle + Math.PI / 6), y: end.y - length * Math.sin(angle + Math.PI / 6) },
  ]
}

function distanceToPolyline(point: Point, points: Point[]): number {
  let distance = Infinity
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    if (previous && current) distance = Math.min(distance, distanceToSegment(point, previous, current))
  }
  return distance
}

function ellipseBoundary(points: Point[]): Point[] {
  const [first, second] = points
  if (!first || !second) return []
  const center = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
  const radiusX = Math.abs(second.x - first.x) / 2
  const radiusY = Math.abs(second.y - first.y) / 2
  return Array.from({ length: 49 }, (_, index) => {
    const angle = index / 48 * 2 * Math.PI
    return { x: center.x + radiusX * Math.cos(angle), y: center.y + radiusY * Math.sin(angle) }
  })
}

function bodyDistance(drawing: ChartDrawing, points: Point[], point: Point): number {
  const [first, second] = points
  const type = drawing.type
  if (!first) return Infinity
  if (type === 'horizontal-line') return Math.abs(point.y - first.y)
  if (type === 'vertical-line') return Math.abs(point.x - first.x)
  if (type === 'text') {
    const width = Math.max(12, (drawing.text?.length ?? 0) * 7)
    return point.x >= first.x && point.x <= first.x + width && point.y >= first.y - 14 && point.y <= first.y + 3 ? 0 : Infinity
  }
  if (type === 'rectangle') {
    if (!second) return Infinity
    const left = Math.min(first.x, second.x)
    const right = Math.max(first.x, second.x)
    const top = Math.min(first.y, second.y)
    const bottom = Math.max(first.y, second.y)
    const corners = [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }, { x: left, y: top }]
    return distanceToPolyline(point, corners)
  }
  if (type === 'ellipse') return distanceToPolyline(point, ellipseBoundary(points))
  if (type === 'polyline') return distanceToPolyline(point, points)
  if (type === 'parallel-channel') {
    const channel = parallelChannelPoints(points)
    return channel ? Math.min(distanceToSegment(point, channel[0], channel[1]), distanceToSegment(point, channel[2], channel[3])) : Infinity
  }
  if (!second) return Infinity
  if (type === 'ray') return distanceToRay(point, first, second)
  if (type === 'arrow') return Math.min(distanceToSegment(point, first, second), ...arrowHeadPoints(first, second).map((head) => distanceToSegment(point, head, second)))
  return distanceToSegment(point, first, second)
}

export function hitTestDrawing(
  drawings: readonly ChartDrawing[],
  point: Point,
  project: PointProjector,
  anchorRadius = 9,
  lineTolerance = 6,
): DrawingHit | null {
  for (const drawing of [...drawings].reverse()) {
    if (!drawing.visible) continue
    const projected = drawing.anchors.map(project)
    for (let index = 0; index < projected.length; index += 1) {
      const anchor = projected[index]
      if (anchor && Math.hypot(point.x - anchor.x, point.y - anchor.y) <= anchorRadius) return { drawingId: drawing.id, anchorIndex: index }
    }
    if (projected.every((item): item is Point => item !== null) && bodyDistance(drawing, projected, point) <= lineTolerance) {
      return { drawingId: drawing.id, anchorIndex: null }
    }
  }
  return null
}
