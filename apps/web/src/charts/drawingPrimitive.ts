import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  SeriesType,
  Time,
  UTCTimestamp,
} from 'lightweight-charts'
import type { ChartDrawing, DrawingAnchor } from './drawingModel'
import { arrowHeadPoints, parallelChannelPoints, rayEndpoint, type Point } from './drawingGeometry'
import { calculateFibonacciExtension, calculateFibonacciRetracement, calculatePositionRange, calculatePriceMeasurement, calculateTimeMeasurement } from './drawingCalculations'

function formatValue(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value)
}

function formatPercent(value: number | null): string {
  return value === null ? 'n/a' : `${value.toFixed(2)}%`
}

function chartOffset(calendar: 'UTC' | 'Asia/Ho_Chi_Minh'): number {
  return calendar === 'Asia/Ho_Chi_Minh' ? 7 * 3600 : 0
}

class DrawingPaneRenderer implements IPrimitivePaneRenderer {
  constructor(private readonly primitive: DrawingPrimitive) {}

  draw(target: Parameters<NonNullable<IPrimitivePaneRenderer['draw']>>[0]): void {
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      for (const drawing of this.primitive.drawings) {
        if (!drawing.visible) continue
        const points = drawing.anchors.map((anchor) => this.primitive.project(anchor))
        const first = points[0]
        if (!first) continue
        context.save()
        context.strokeStyle = drawing.style.color
        context.fillStyle = drawing.style.color
        context.lineWidth = drawing.style.lineWidth
        context.lineCap = 'round'
        context.setLineDash([])
        if (drawing.type === 'text') {
          context.font = '12px sans-serif'
          context.textBaseline = 'bottom'
          context.fillText(drawing.text ?? '', first.x, first.y)
        } else if (drawing.type === 'fib-retracement' || drawing.type === 'fib-extension') {
          const levels = drawing.type === 'fib-retracement'
            ? calculateFibonacciRetracement(drawing.anchors, drawing.levels ?? [])
            : calculateFibonacciExtension(drawing.anchors, drawing.levels ?? [])
          const levelStart = drawing.type === 'fib-extension' ? points[2] : first
          if (levels && levelStart) {
            context.font = '10px sans-serif'
            context.textBaseline = 'middle'
            for (const level of levels) {
              const projected = this.primitive.project({ time: drawing.anchors[0]!.time, price: level.price })
              if (!projected) continue
              const lineEnd = drawing.type === 'fib-extension' ? mediaSize.width - 4 : points[1]?.x ?? mediaSize.width
              context.beginPath()
              context.moveTo(levelStart.x, projected.y)
              context.lineTo(lineEnd, projected.y)
              context.stroke()
              context.fillText(`${formatValue(level.ratio * 100)}% · ${formatValue(level.price)} price`, Math.max(levelStart.x, lineEnd - 128), projected.y - 7)
            }
          }
        } else if (drawing.type === 'long-position' || drawing.type === 'short-position') {
          const [entry, stop, target] = drawing.anchors
          const position = entry && stop && target
            ? calculatePositionRange(drawing.type === 'long-position' ? 'long' : 'short', entry.price, stop.price, target.price)
            : null
          const projected = points.every((item): item is Point => item !== null) ? points as Point[] : null
          if (position && projected && entry && stop && target) {
            const startX = Math.min(projected[0]!.x, projected[1]!.x, projected[2]!.x)
            const endX = Math.max(projected[0]!.x, projected[1]!.x, projected[2]!.x)
            const width = Math.max(8, endX - startX)
            const entryY = projected[0]!.y
            const stopY = projected[1]!.y
            const targetY = projected[2]!.y
            const riskTop = Math.min(entryY, stopY)
            const riskHeight = Math.abs(entryY - stopY)
            const rewardTop = Math.min(entryY, targetY)
            const rewardHeight = Math.abs(entryY - targetY)
            context.fillStyle = 'rgba(228, 92, 108, 0.18)'
            context.fillRect(startX, riskTop, width, riskHeight)
            context.fillStyle = 'rgba(27, 155, 114, 0.18)'
            context.fillRect(startX, rewardTop, width, rewardHeight)
            context.strokeRect(startX, riskTop, width, riskHeight)
            context.strokeRect(startX, rewardTop, width, rewardHeight)
            context.font = '10px sans-serif'
            context.textBaseline = 'top'
            context.fillStyle = drawing.style.color
            context.fillText(`Risk ${formatValue(position.risk)} price (${formatPercent(position.riskPercent)})`, startX + 4, riskTop + 3)
            context.fillText(`Reward ${formatValue(position.reward)} price (${formatPercent(position.rewardPercent)}) · R/R ${formatValue(position.rewardRisk)}`, startX + 4, rewardTop + 3)
          }
        } else if (drawing.type === 'price-measure' || drawing.type === 'time-measure') {
          const second = points[1]
          const firstAnchor = drawing.anchors[0]
          const secondAnchor = drawing.anchors[1]
          if (second && firstAnchor && secondAnchor) {
            context.beginPath()
            context.moveTo(first.x, first.y)
            context.lineTo(second.x, second.y)
            context.stroke()
            context.font = '10px sans-serif'
            context.textBaseline = 'top'
            const measurement = drawing.type === 'price-measure'
              ? calculatePriceMeasurement(firstAnchor.price, secondAnchor.price)
              : calculateTimeMeasurement(firstAnchor.time, secondAnchor.time)
            const label = drawing.type === 'price-measure' && measurement && 'delta' in measurement
              ? `Price Δ ${formatValue(measurement.delta)} · Distance ${formatValue(measurement.distance)} price · ${formatPercent(measurement.percent)}`
              : measurement && 'label' in measurement ? `Elapsed ${measurement.label}` : null
            if (label) context.fillText(label, second.x + 5, second.y + 5)
          }
        } else if (drawing.type === 'horizontal-line') {
          context.beginPath()
          context.moveTo(0, first.y)
          context.lineTo(mediaSize.width, first.y)
          context.stroke()
        } else if (drawing.type === 'vertical-line') {
          context.beginPath()
          context.moveTo(first.x, 0)
          context.lineTo(first.x, mediaSize.height)
          context.stroke()
        } else if (drawing.type === 'rectangle' || drawing.type === 'ellipse') {
          const second = points[1]
          if (second) {
            const x = Math.min(first.x, second.x)
            const y = Math.min(first.y, second.y)
            const width = Math.abs(second.x - first.x)
            const height = Math.abs(second.y - first.y)
            context.beginPath()
            if (drawing.type === 'rectangle') context.rect(x, y, width, height)
            else context.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2)
            context.stroke()
          }
        } else if (drawing.type === 'polyline') {
          if (points.length > 1 && points.every((point): point is Point => point !== null)) {
            context.beginPath()
            context.moveTo(points[0]!.x, points[0]!.y)
            for (const point of points.slice(1)) context.lineTo(point!.x, point!.y)
            context.stroke()
          }
        } else if (drawing.type === 'parallel-channel') {
          const channel = points.every((point): point is Point => point !== null) ? parallelChannelPoints(points) : null
          if (channel) {
            context.beginPath()
            context.moveTo(channel[0].x, channel[0].y)
            context.lineTo(channel[1].x, channel[1].y)
            context.moveTo(channel[2].x, channel[2].y)
            context.lineTo(channel[3].x, channel[3].y)
            context.stroke()
          }
        } else {
          const second = points[1]
          if (second) {
            const end = drawing.type === 'ray' ? rayEndpoint(first, second, mediaSize.width, mediaSize.height) ?? second : second
            context.beginPath()
            context.moveTo(first.x, first.y)
            context.lineTo(end.x, end.y)
            if (drawing.type === 'arrow') {
              for (const head of arrowHeadPoints(first, second)) {
                context.moveTo(second.x, second.y)
                context.lineTo(head.x, head.y)
              }
            }
            context.stroke()
          }
        }
        if (this.primitive.selectedId === drawing.id && !drawing.locked) {
          for (const point of points) {
            if (!point) continue
            context.beginPath()
            context.fillStyle = '#10182a'
            context.strokeStyle = drawing.style.color
            context.lineWidth = 2
            context.arc(point.x, point.y, 4, 0, 2 * Math.PI)
            context.fill()
            context.stroke()
          }
        }
        context.restore()
      }
    })
  }
}

class DrawingPaneView implements IPrimitivePaneView {
  private readonly paneRenderer: DrawingPaneRenderer

  constructor(primitive: DrawingPrimitive) {
    this.paneRenderer = new DrawingPaneRenderer(primitive)
  }

  renderer(): IPrimitivePaneRenderer {
    return this.paneRenderer
  }
}

export class DrawingPrimitive implements ISeriesPrimitive<Time> {
  private drawingList: readonly ChartDrawing[] = []
  private selectedDrawingId: string | null = null
  private chart: IChartApi | null = null
  private requestUpdate: (() => void) | null = null
  private readonly view = new DrawingPaneView(this)

  constructor(
    private readonly series: ISeriesApi<SeriesType>,
    private readonly getCalendar: () => 'UTC' | 'Asia/Ho_Chi_Minh',
  ) {}

  get drawings(): readonly ChartDrawing[] {
    return this.drawingList
  }

  get selectedId(): string | null {
    return this.selectedDrawingId
  }

  setDrawings(drawings: readonly ChartDrawing[], selectedId: string | null): void {
    this.drawingList = drawings
    this.selectedDrawingId = selectedId
    this.updateAllViews()
  }

  project(anchor: DrawingAnchor): Point | null {
    if (!this.chart) return null
    const offset = chartOffset(this.getCalendar())
    const time = this.chart.timeScale().timeToCoordinate((anchor.time + offset) as UTCTimestamp)
    const price = this.series.priceToCoordinate(anchor.price)
    if (time === null || price === null) return null
    return { x: time, y: price }
  }

  attached(parameters: { chart: IChartApi; requestUpdate: () => void }): void {
    this.chart = parameters.chart
    this.requestUpdate = parameters.requestUpdate
  }

  detached(): void {
    this.chart = null
    this.requestUpdate = null
  }

  updateAllViews(): void {
    this.requestUpdate?.()
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return [this.view]
  }
}
