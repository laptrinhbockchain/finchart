import type { DrawingAnchor } from './drawingModel'

export type FibonacciLevel = { ratio: number; price: number }
export type PositionDirection = 'long' | 'short'
export type PositionCalculation = {
  risk: number
  reward: number
  riskPercent: number | null
  rewardPercent: number | null
  rewardRisk: number
}
export type PriceMeasurement = { delta: number; distance: number; percent: number | null }
export type TimeMeasurement = { seconds: number; label: string }

function finiteAnchors(anchors: readonly DrawingAnchor[]): boolean {
  return anchors.every((anchor) => Number.isFinite(anchor.time) && Number.isFinite(anchor.price))
}

function validLevels(levels: readonly number[]): boolean {
  return levels.length > 0 && levels.every(Number.isFinite) && new Set(levels).size === levels.length
}

export function calculateFibonacciRetracement(anchors: readonly DrawingAnchor[], levels: readonly number[]): FibonacciLevel[] | null {
  if (anchors.length !== 2 || !finiteAnchors(anchors) || anchors[0]!.price === anchors[1]!.price || !validLevels(levels)) return null
  const [first, second] = anchors
  const result = levels.map((ratio) => ({ ratio, price: first!.price + (second!.price - first!.price) * ratio }))
  return result.every((level) => Number.isFinite(level.price)) ? result : null
}

export function calculateFibonacciExtension(anchors: readonly DrawingAnchor[], levels: readonly number[]): FibonacciLevel[] | null {
  if (anchors.length !== 3 || !finiteAnchors(anchors) || anchors[0]!.price === anchors[1]!.price || !validLevels(levels)) return null
  const [start, end, pullback] = anchors
  const result = levels.map((ratio) => ({ ratio, price: pullback!.price + (end!.price - start!.price) * ratio }))
  return result.every((level) => Number.isFinite(level.price)) ? result : null
}

export function calculatePositionRange(
  direction: PositionDirection,
  entry: number,
  stop: number,
  target: number,
): PositionCalculation | null {
  if (![entry, stop, target].every(Number.isFinite)) return null
  if (direction === 'long' ? !(stop < entry && target > entry) : !(stop > entry && target < entry)) return null
  const risk = Math.abs(entry - stop)
  const reward = Math.abs(target - entry)
  if (risk === 0) return null
  const result = {
    risk,
    reward,
    riskPercent: entry === 0 ? null : risk / Math.abs(entry) * 100,
    rewardPercent: entry === 0 ? null : reward / Math.abs(entry) * 100,
    rewardRisk: reward / risk,
  }
  return [result.risk, result.reward, result.rewardRisk, result.riskPercent, result.rewardPercent].every((value) => value === null || Number.isFinite(value)) ? result : null
}

export function calculatePriceMeasurement(first: number, second: number): PriceMeasurement | null {
  if (![first, second].every(Number.isFinite)) return null
  const delta = second - first
  const percent = first === 0 ? null : delta / Math.abs(first) * 100
  return Number.isFinite(delta) && (percent === null || Number.isFinite(percent)) ? { delta, distance: Math.abs(delta), percent } : null
}

export function formatElapsedTime(seconds: number): string | null {
  if (!Number.isFinite(seconds)) return null
  let remaining = Math.floor(Math.abs(seconds))
  const days = Math.floor(remaining / 86_400)
  remaining %= 86_400
  const hours = Math.floor(remaining / 3_600)
  remaining %= 3_600
  const minutes = Math.floor(remaining / 60)
  const restSeconds = remaining % 60
  const parts = [
    days > 0 ? `${days}d` : '',
    hours > 0 ? `${hours}h` : '',
    minutes > 0 ? `${minutes}m` : '',
    restSeconds > 0 || !days && !hours && !minutes ? `${restSeconds}s` : '',
  ].filter(Boolean)
  return parts.join(' ')
}

export function calculateTimeMeasurement(first: number, second: number): TimeMeasurement | null {
  if (![first, second].every(Number.isFinite)) return null
  const seconds = Math.abs(second - first)
  const label = formatElapsedTime(seconds)
  return label === null ? null : { seconds, label }
}
