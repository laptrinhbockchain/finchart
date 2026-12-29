import type { ChartDrawing, DrawingAnchor, DrawingType } from './drawingModel'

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

function bodyDistance(type: DrawingType, points: Point[], point: Point): number {
  const [first, second] = points
  if (!first) return Infinity
  if (type === 'horizontal-line') return Math.abs(point.y - first.y)
  if (type === 'vertical-line') return Math.abs(point.x - first.x)
  if (!second) return Infinity
  return type === 'ray' ? distanceToRay(point, first, second) : distanceToSegment(point, first, second)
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
    if (projected.every((item): item is Point => item !== null) && bodyDistance(drawing.type, projected, point) <= lineTolerance) {
      return { drawingId: drawing.id, anchorIndex: null }
    }
  }
  return null
}
