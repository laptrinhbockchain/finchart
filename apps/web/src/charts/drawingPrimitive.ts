import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  Time,
  UTCTimestamp,
} from 'lightweight-charts'
import type { ChartDrawing, DrawingAnchor } from './drawingModel'
import { rayEndpoint, type Point } from './drawingGeometry'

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
        context.lineWidth = drawing.style.lineWidth
        context.lineCap = 'round'
        context.setLineDash([])
        if (drawing.type === 'horizontal-line') {
          context.beginPath()
          context.moveTo(0, first.y)
          context.lineTo(mediaSize.width, first.y)
          context.stroke()
        } else if (drawing.type === 'vertical-line') {
          context.beginPath()
          context.moveTo(first.x, 0)
          context.lineTo(first.x, mediaSize.height)
          context.stroke()
        } else {
          const second = points[1]
          if (second) {
            const end = drawing.type === 'ray' ? rayEndpoint(first, second, mediaSize.width, mediaSize.height) ?? second : second
            context.beginPath()
            context.moveTo(first.x, first.y)
            context.lineTo(end.x, end.y)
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
    private readonly series: ISeriesApi<'Candlestick'>,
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
