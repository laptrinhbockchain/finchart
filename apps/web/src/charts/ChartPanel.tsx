import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react'
import {
  CandlestickSeries,
  LineSeries,
  AreaSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts'
import { marketKey, type Candle, type MarketId } from '@finchart/domain'
import type { MarketCalendar } from '@finchart/domain'
import { findCandleAtTimestamp } from './candleMapping'
import { INITIAL_VISIBLE_RANGE, SAMPLE_CANDLES, SAMPLE_SYMBOL } from './fixtures'
import { mapVisibleRangeToHistory } from './rangeMapping'
import { type SyncCoordinator, type TimeRange } from './syncCoordinator'
import { TIMEFRAMES, type Timeframe } from './timeframes'
import { ChartIndicatorController, createIndicatorInstance, INDICATOR_OPTIONS, type IndicatorInstance, chartTimeOffset } from './indicatorAdapter'
import { DrawingPrimitive } from './drawingPrimitive'
import { hitTestDrawing } from './drawingGeometry'
import {
  DEFAULT_EXTENSION_LEVELS,
  DEFAULT_RETRACEMENT_LEVELS,
  requiredAnchorCount,
  type ChartDrawing,
  type DrawingAnchor,
  type DrawingType,
} from './drawingModel'
import {
  calculateFibonacciExtension,
  calculateFibonacciRetracement,
  calculatePositionRange,
  calculatePriceMeasurement,
  calculateTimeMeasurement,
} from './drawingCalculations'
import type { DrawingWorkspace } from './drawingWorkspace'
import type { PriceDisplay, VisibleRange } from '../storage/localDatabase'
import { IndicatorDialog } from './IndicatorDialog'
import { DrawingToolbar } from './DrawingToolbar'

type DrawingTool = 'select' | DrawingType
type DrawingDrag = { drawingId: string; anchorIndex: number; pointerId: number }

const DRAWING_TOOL_LABELS: Record<DrawingTool, string> = {
  select: 'Select',
  'trend-line': 'Trend line',
  'horizontal-line': 'Horizontal line',
  'vertical-line': 'Vertical line',
  ray: 'Ray',
  'parallel-channel': 'Parallel channel',
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
  polyline: 'Polyline',
  arrow: 'Arrow',
  text: 'Text',
  'fib-retracement': 'Fibonacci retracement',
  'fib-extension': 'Fibonacci extension',
  'long-position': 'Long position',
  'short-position': 'Short position',
  'price-measure': 'Price measurement',
  'time-measure': 'Time measurement',
}

function requiredAnchorCountForTool(tool: DrawingTool): number {
  return tool === 'select' ? 0 : requiredAnchorCount(tool)
}

function formatValue(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value)
}

function formatPercent(value: number | null): string {
  return value === null ? 'n/a' : `${value.toFixed(2)}%`
}

function drawingSummary(drawing: ChartDrawing): string {
  if (drawing.type === 'fib-retracement' || drawing.type === 'fib-extension') {
    const levels = drawing.type === 'fib-retracement'
      ? calculateFibonacciRetracement(drawing.anchors, drawing.levels ?? [])
      : calculateFibonacciExtension(drawing.anchors, drawing.levels ?? [])
    return levels?.map((level) => `${formatValue(level.ratio * 100)}%: ${formatValue(level.price)} price`).join(' · ') ?? 'Invalid levels'
  }
  if (drawing.type === 'long-position' || drawing.type === 'short-position') {
    const [entry, stop, target] = drawing.anchors
    const position = entry && stop && target ? calculatePositionRange(drawing.type === 'long-position' ? 'long' : 'short', entry.price, stop.price, target.price) : null
    return position ? `Risk ${formatValue(position.risk)} price (${formatPercent(position.riskPercent)}) · Reward ${formatValue(position.reward)} price (${formatPercent(position.rewardPercent)}) · R/R ${formatValue(position.rewardRisk)}` : 'Invalid position range'
  }
  if (drawing.type === 'price-measure') {
    const [first, second] = drawing.anchors
    const measurement = first && second ? calculatePriceMeasurement(first.price, second.price) : null
    return measurement ? `Price Δ ${formatValue(measurement.delta)} · Distance ${formatValue(measurement.distance)} price · ${formatPercent(measurement.percent)}` : 'Invalid price measurement'
  }
  if (drawing.type === 'time-measure') {
    const [first, second] = drawing.anchors
    const measurement = first && second ? calculateTimeMeasurement(first.time, second.time) : null
    return measurement ? `Elapsed ${measurement.label}` : 'Invalid time measurement'
  }
  return ''
}

function parseLevels(value: string): number[] | null {
  const parts = value.split(',').map((part) => part.trim())
  if (parts.length === 0 || parts.some((part) => part === '')) return null
  const levels = parts.map(Number)
  return levels.every(Number.isFinite) && new Set(levels).size === levels.length ? levels : null
}

type ChartPanelProps = {
  id: string
  index: number
  marketId: MarketId
  drawingWorkspace: DrawingWorkspace
  timeframe: Timeframe
  coordinator: SyncCoordinator
  onTimeframeChange: (timeframe: Timeframe) => void
  onRemove: () => void
  canRemove: boolean
  candles?: readonly Candle[]
  symbol?: string
  availableTimeframes?: readonly Timeframe[]
  calendar?: MarketCalendar
  indicators: IndicatorInstance[]
  onIndicatorsChange: (indicators: IndicatorInstance[]) => void
  priceDisplay: PriceDisplay
  onPriceDisplayChange: (display: PriceDisplay) => void
  rangeRestore: { range: VisibleRange } | null
  onRangeChange: (range: VisibleRange) => void
}

function toTimestamp(time: Time): number {
  if (typeof time === 'number') return time
  if (typeof time === 'string') return Date.parse(`${time}T00:00:00Z`) / 1000
  return Date.UTC(time.year, time.month - 1, time.day) / 1000
}

function toChartTime(timestamp: number, calendar: MarketCalendar): UTCTimestamp {
  return (timestamp + (calendar === 'Asia/Ho_Chi_Minh' ? 7 * 3600 : 0)) as UTCTimestamp
}

function toSourceTime(timestamp: number, calendar: MarketCalendar): number {
  return timestamp - (calendar === 'Asia/Ho_Chi_Minh' ? 7 * 3600 : 0)
}

function toChartRange(range: TimeRange, calendar: MarketCalendar) {
  return { from: toChartTime(range.from, calendar), to: toChartTime(range.to, calendar) }
}

function seriesData(candles: readonly Candle[], calendar: MarketCalendar, display: PriceDisplay) {
  return display === 'candlestick'
    ? candles.map((candle) => ({ time: toChartTime(candle.time, calendar), open: candle.open, high: candle.high, low: candle.low, close: candle.close }))
    : candles.map((candle) => ({ time: toChartTime(candle.time, calendar), value: candle.close }))
}

export function ChartPanel({ id, index, marketId, drawingWorkspace, timeframe, coordinator, onTimeframeChange, onRemove, canRemove, candles, symbol, availableTimeframes = TIMEFRAMES, calendar = 'UTC', indicators, onIndicatorsChange, priceDisplay, onPriceDisplayChange, rangeRestore, onRangeChange }: ChartPanelProps) {
  const plotRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<SeriesType> | null>(null)
  const indicatorControllerRef = useRef<ChartIndicatorController | null>(null)
  const drawingPrimitiveRef = useRef<DrawingPrimitive | null>(null)
  const nextDrawingId = useRef(1)
  const drawingDragRef = useRef<DrawingDrag | null>(null)
  const nextIndicatorId = useRef(1)
  const timeframeRef = useRef(timeframe)
  const calendarRef = useRef(calendar)
  const candlesRef = useRef<readonly Candle[]>(candles ?? SAMPLE_CANDLES[timeframe])
  const visibleRangeRef = useRef<TimeRange | null>(INITIAL_VISIBLE_RANGE)
  const synchronizedRangeRef = useRef<TimeRange | null>(null)
  const applyingSynchronizedRangeRef = useRef(false)
  const synchronizedCrosshairRef = useRef<number | null | undefined>(undefined)
  const [visibleRange, setVisibleRange] = useState<TimeRange | null>(INITIAL_VISIBLE_RANGE)
  const [crosshairTime, setCrosshairTime] = useState<number | null>(null)
  const [historyLimited, setHistoryLimited] = useState(false)
  const [indicatorAvailability, setIndicatorAvailability] = useState<Record<string, boolean>>({})
  const [indicatorDialog, setIndicatorDialog] = useState<IndicatorInstance | null>(null)
  const [addingIndicator, setAddingIndicator] = useState(false)
  const appliedRestore = useRef<typeof rangeRestore>(null)
  const rangeChangeRef = useRef(onRangeChange)
  rangeChangeRef.current = onRangeChange
  const drawings = useSyncExternalStore(
    (callback) => drawingWorkspace.subscribe(marketId, id, callback),
    () => drawingWorkspace.getDrawings(marketId, id),
    () => drawingWorkspace.getDrawings(marketId, id),
  )
  const sharingEnabled = drawingWorkspace.isSharingEnabled(marketId)
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('select')
  const [pendingDrawingAnchors, setPendingDrawingAnchors] = useState<DrawingAnchor[]>([])
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null)
  const [drawingStatus, setDrawingStatus] = useState('')
  const [levelDrafts, setLevelDrafts] = useState<Record<string, string>>({})
  const activeMarketKey = marketKey(marketId)
  timeframeRef.current = timeframe
  calendarRef.current = calendar
  candlesRef.current = candles ?? SAMPLE_CANDLES[timeframe]

  useEffect(() => {
    setSelectedDrawingId(null)
    setPendingDrawingAnchors([])
    setDrawingTool('select')
  }, [activeMarketKey, sharingEnabled])

  useEffect(() => {
    if (!plotRef.current) return

    const chart = createChart(plotRef.current, {
      autoSize: true,
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: true },
      layout: {
        background: { color: '#10182a' },
        textColor: '#aab6cf',
        fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
      },
      grid: {
        vertLines: { color: '#1c2940' },
        horzLines: { color: '#1c2940' },
      },
      rightPriceScale: { borderColor: '#27354c' },
      timeScale: { borderColor: '#27354c', timeVisible: true },
      crosshair: { vertLine: { color: '#8199c4' }, horzLine: { color: '#8199c4' } },
    })
    const series = (priceDisplay === 'line' ? chart.addSeries(LineSeries, { color: '#69a7ff' })
      : priceDisplay === 'area' ? chart.addSeries(AreaSeries, { lineColor: '#69a7ff', topColor: '#69a7ff66', bottomColor: '#69a7ff08' })
        : chart.addSeries(CandlestickSeries, {
          upColor: '#43c9a5', downColor: '#f07885', borderUpColor: '#43c9a5',
          borderDownColor: '#f07885', wickUpColor: '#43c9a5', wickDownColor: '#f07885',
        })) as ISeriesApi<SeriesType>

    chartRef.current = chart
    seriesRef.current = series
    const indicatorController = new ChartIndicatorController(chart, series)
    indicatorControllerRef.current = indicatorController
    const drawingPrimitive = new DrawingPrimitive(series, () => calendarRef.current)
    drawingPrimitiveRef.current = drawingPrimitive
    series.attachPrimitive(drawingPrimitive)
    series.setData(seriesData(candlesRef.current, calendar, priceDisplay))
    if (chart.timeScale().getVisibleRange()) {
      chart.timeScale().setVisibleRange(toChartRange(visibleRangeRef.current ?? INITIAL_VISIBLE_RANGE, calendarRef.current))
    }

    const onVisibleRange = (range: { from: Time; to: Time } | null) => {
      if (!range) return
      if (applyingSynchronizedRangeRef.current) return
      const absoluteRange = { from: toSourceTime(toTimestamp(range.from), calendarRef.current), to: toSourceTime(toTimestamp(range.to), calendarRef.current) }
      const synchronizedRange = synchronizedRangeRef.current
      if (synchronizedRange) {
        synchronizedRangeRef.current = null
        if (Math.abs(absoluteRange.from - synchronizedRange.from) < 1 && Math.abs(absoluteRange.to - synchronizedRange.to) < 1) return
      }
      visibleRangeRef.current = absoluteRange
      setVisibleRange(absoluteRange)
      rangeChangeRef.current(absoluteRange)
      const mapping = mapVisibleRangeToHistory(candlesRef.current, timeframeRef.current, absoluteRange)
      setHistoryLimited(mapping.limitedBefore || mapping.limitedAfter)
      if (!coordinator.isApplyingSynchronizedUpdate(id)) coordinator.publishRange(id, absoluteRange)
    }

    const onCrosshairMove = (parameter: { time?: Time }) => {
      const timestamp = parameter.time === undefined ? null : toSourceTime(toTimestamp(parameter.time), calendarRef.current)
      if (timestamp === synchronizedCrosshairRef.current) return
      synchronizedCrosshairRef.current = undefined
      setCrosshairTime(timestamp)
      if (!coordinator.isApplyingSynchronizedUpdate(id)) coordinator.publishCrosshair(id, timestamp)
    }

    chart.timeScale().subscribeVisibleTimeRangeChange(onVisibleRange)
    chart.subscribeCrosshairMove(onCrosshairMove)

    const unsubscribe = coordinator.subscribe(id, (event) => {
      const currentTimeframe = timeframeRef.current
      const candles = candlesRef.current

      if (event.type === 'range') {
        const mapping = mapVisibleRangeToHistory(candles, currentTimeframe, event.range)
        setHistoryLimited(mapping.limitedBefore || mapping.limitedAfter)
        // Other charts can publish while this series is still loading its data.
        if (!mapping.range || !chart.timeScale().getVisibleRange()) return
        visibleRangeRef.current = mapping.range
        setVisibleRange(mapping.range)
        synchronizedRangeRef.current = mapping.range
        applyingSynchronizedRangeRef.current = true
        chart.timeScale().setVisibleRange(toChartRange(mapping.range, calendarRef.current))
        applyingSynchronizedRangeRef.current = false
        const appliedRange = chart.timeScale().getVisibleRange()
        if (appliedRange) {
          synchronizedRangeRef.current = {
            from: toSourceTime(toTimestamp(appliedRange.from), calendarRef.current),
            to: toSourceTime(toTimestamp(appliedRange.to), calendarRef.current),
          }
        }
        return
      }

      if (event.timestamp === null) {
        synchronizedCrosshairRef.current = null
        chart.clearCrosshairPosition()
        setCrosshairTime(null)
        return
      }

      const candle = findCandleAtTimestamp(candles, currentTimeframe, event.timestamp)
      if (!candle || !chart.timeScale().getVisibleRange()) {
        synchronizedCrosshairRef.current = null
        chart.clearCrosshairPosition()
        setCrosshairTime(null)
        return
      }

      synchronizedCrosshairRef.current = candle.time
      chart.setCrosshairPosition(candle.close, toChartTime(candle.time, calendarRef.current), series)
      setCrosshairTime(candle.time)
    })

    return () => {
      indicatorController.dispose()
      indicatorControllerRef.current = null
      series.detachPrimitive(drawingPrimitive)
      drawingPrimitiveRef.current = null
      unsubscribe()
      chart.timeScale().unsubscribeVisibleTimeRangeChange(onVisibleRange)
      chart.unsubscribeCrosshairMove(onCrosshairMove)
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
    }
  }, [coordinator, id, priceDisplay])

  useEffect(() => {
    drawingPrimitiveRef.current?.setDrawings(drawings, selectedDrawingId)
  }, [drawings, selectedDrawingId, timeframe, calendar, priceDisplay])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('dialog, input, select, textarea')) return
      if (event.key === 'Escape') {
        if (pendingDrawingAnchors.length > 0) setDrawingStatus('Drawing canceled')
        setPendingDrawingAnchors([])
        setDrawingTool('select')
        drawingDragRef.current = null
      } else if (event.key === 'Enter' && drawingTool === 'polyline') {
        if (pendingDrawingAnchors.length < 2) {
          setDrawingStatus('Add at least two points to finish the polyline')
          return
        }
        createDrawing('polyline', pendingDrawingAnchors)
        setPendingDrawingAnchors([])
        setDrawingTool('select')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawingTool, pendingDrawingAnchors])

  useEffect(() => {
    const currentCandles = candles ?? SAMPLE_CANDLES[timeframe]
    candlesRef.current = currentCandles
    seriesRef.current?.setData(seriesData(currentCandles, calendar, priceDisplay))
    const requested = visibleRangeRef.current ?? INITIAL_VISIBLE_RANGE
    const mapping = mapVisibleRangeToHistory(currentCandles, timeframe, requested)
    setHistoryLimited(mapping.limitedBefore || mapping.limitedAfter)
    if (mapping.range) {
      visibleRangeRef.current = mapping.range
      setVisibleRange(mapping.range)
      const timeScale = chartRef.current?.timeScale()
      if (timeScale?.getVisibleRange()) timeScale.setVisibleRange(toChartRange(mapping.range, calendar))
    }
  }, [candles, calendar, timeframe, priceDisplay])

  useEffect(() => {
    if (!rangeRestore || appliedRestore.current === rangeRestore) return
    const mapping = mapVisibleRangeToHistory(candlesRef.current, timeframe, rangeRestore.range)
    const scale = chartRef.current?.timeScale()
    if (!mapping.range || !scale?.getVisibleRange()) return
    appliedRestore.current = rangeRestore
    visibleRangeRef.current = mapping.range
    synchronizedRangeRef.current = mapping.range
    applyingSynchronizedRangeRef.current = true
    scale.setVisibleRange(toChartRange(mapping.range, calendar))
    applyingSynchronizedRangeRef.current = false
    setVisibleRange(mapping.range)
  }, [rangeRestore, candles, timeframe, calendar, priceDisplay])

  useEffect(() => {
    const controller = indicatorControllerRef.current
    if (!controller) return
    void controller.update(indicators, candlesRef.current, chartTimeOffset(calendarRef.current)).then((availability) => {
      if (indicatorControllerRef.current === controller) setIndicatorAvailability(availability)
    })
  }, [indicators, candles, calendar, timeframe, priceDisplay])

  function openAddIndicator() {
    let indicatorId: string
    do { indicatorId = `${id}-indicator-${nextIndicatorId.current++}` } while (indicators.some((indicator) => indicator.id === indicatorId))
    setAddingIndicator(true)
    setIndicatorDialog(createIndicatorInstance('sma', indicatorId))
  }

  function updateIndicator(id: string, patch: Partial<IndicatorInstance>) {
    onIndicatorsChange(indicators.map((indicator) => indicator.id === id ? { ...indicator, ...patch } : indicator))
  }

  function removeIndicator(id: string) {
    onIndicatorsChange(indicators.filter((indicator) => indicator.id !== id))
    setIndicatorAvailability((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  function selectDrawingTool(tool: DrawingTool) {
    setDrawingTool(tool)
    setPendingDrawingAnchors([])
    setDrawingStatus(tool === 'select' ? '' : tool === 'polyline' ? 'Add points; press Enter to finish or Escape to cancel' : `Place ${requiredAnchorCountForTool(tool)} anchor${requiredAnchorCountForTool(tool) === 1 ? '' : 's'} for ${DRAWING_TOOL_LABELS[tool]}; press Escape to cancel`)
  }

  function refreshDrawings(status?: string) {
    if (status !== undefined) setDrawingStatus(status)
  }

  function anchorFromPointer(event: ReactPointerEvent<HTMLDivElement>): DrawingAnchor | null {
    const chart = chartRef.current
    const series = seriesRef.current
    const bounds = plotRef.current?.getBoundingClientRect()
    if (!chart || !series || !bounds) return null
    const x = event.clientX - bounds.left
    const y = event.clientY - bounds.top
    const chartTime = chart.timeScale().coordinateToTime(x)
    const price = series.coordinateToPrice(y)
    if (chartTime === null || price === null) return null
    return { time: toSourceTime(toTimestamp(chartTime), calendarRef.current), price }
  }

  function pointerPoint(event: ReactPointerEvent<HTMLDivElement>) {
    const bounds = plotRef.current?.getBoundingClientRect()
    return bounds ? { x: event.clientX - bounds.left, y: event.clientY - bounds.top } : null
  }

  function createDrawing(type: DrawingType, anchors: DrawingAnchor[], options: { text?: string } = {}) {
    const next: ChartDrawing = {
      id: `${id}-drawing-${nextDrawingId.current++}`,
      type,
      anchors,
      style: { color: '#f3ba57', lineWidth: 2 },
      visible: true,
      locked: false,
      ...(options.text ? { text: options.text } : {}),
      ...(type === 'fib-retracement' ? { levels: [...DEFAULT_RETRACEMENT_LEVELS] } : {}),
      ...(type === 'fib-extension' ? { levels: [...DEFAULT_EXTENSION_LEVELS] } : {}),
    }
    if (drawingWorkspace.add(marketId, id, next)) {
      setSelectedDrawingId(next.id)
      refreshDrawings(`Added ${DRAWING_TOOL_LABELS[type]}`)
    }
  }

  function onDrawingPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const point = pointerPoint(event)
    if (!point) return
    if (drawingTool !== 'select') {
      const anchor = anchorFromPointer(event)
      if (!anchor) return
      event.preventDefault()
      event.stopPropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      if (drawingTool === 'polyline') {
        setPendingDrawingAnchors((current) => [...current, anchor])
        setDrawingStatus(`Polyline point ${pendingDrawingAnchors.length + 1}; press Enter to finish or Escape to cancel`)
        return
      }
      if (drawingTool === 'horizontal-line' || drawingTool === 'vertical-line') {
        createDrawing(drawingTool, [anchor])
        return
      }
      if (drawingTool === 'text') {
        createDrawing('text', [anchor], { text: 'Text' })
        return
      }
      if (pendingDrawingAnchors.length + 1 < requiredAnchorCountForTool(drawingTool)) {
        setPendingDrawingAnchors((current) => [...current, anchor])
        setDrawingStatus(`Place anchor ${pendingDrawingAnchors.length + 2} of ${requiredAnchorCountForTool(drawingTool)} for ${DRAWING_TOOL_LABELS[drawingTool]}`)
        return
      }
      createDrawing(drawingTool, [...pendingDrawingAnchors, anchor])
      setPendingDrawingAnchors([])
      return
    }

    const hit = hitTestDrawing(drawings, point, (anchor) => drawingPrimitiveRef.current?.project(anchor) ?? null)
    setSelectedDrawingId(hit?.drawingId ?? null)
    if (!hit) return
    event.preventDefault()
    event.stopPropagation()
    if (hit.anchorIndex === null) return
    const drawing = drawings.find((item) => item.id === hit.drawingId)
    if (!drawing || drawing.locked) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingDragRef.current = { drawingId: hit.drawingId, anchorIndex: hit.anchorIndex, pointerId: event.pointerId }
  }

  function onDrawingPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = drawingDragRef.current
    if (drag && drag.pointerId === event.pointerId) {
      const anchor = anchorFromPointer(event)
      event.preventDefault()
      event.stopPropagation()
      if (anchor && drawingWorkspace.updateAnchor(marketId, id, drag.drawingId, drag.anchorIndex, anchor)) refreshDrawings('Anchor moved')
      return
    }
    if (drawingTool !== 'select' && pendingDrawingAnchors.length > 0) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  function onDrawingPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = drawingDragRef.current
    if (drag?.pointerId === event.pointerId) {
      drawingDragRef.current = null
      event.preventDefault()
      event.stopPropagation()
    } else if (drawingTool !== 'select') {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  function updateDrawing(drawingId: string, patch: Partial<Pick<ChartDrawing, 'anchors' | 'style' | 'visible' | 'locked' | 'text' | 'levels'>>): boolean {
    if (!drawingWorkspace.update(marketId, id, drawingId, patch)) return false
    refreshDrawings()
    return true
  }

  function applyDrawingLevels(drawingId: string) {
    const levels = parseLevels(levelDrafts[drawingId] ?? '')
    if (!levels || !updateDrawing(drawingId, { levels })) return
    setLevelDrafts((current) => {
      const next = { ...current }
      delete next[drawingId]
      return next
    })
  }

  function undoDrawing() {
    if (!drawingWorkspace.undo(marketId, id)) return
    const stillExists = drawingWorkspace.getDrawings(marketId, id).some((drawing) => drawing.id === selectedDrawingId)
    if (!stillExists) setSelectedDrawingId(null)
    refreshDrawings('Drawing change undone')
  }

  const displaySymbol = symbol ?? SAMPLE_SYMBOL
  const displayedCandles = candles ?? SAMPLE_CANDLES[timeframe]

  return (
    <section
      className="chart-panel"
      data-testid="chart-panel"
      data-chart-id={id}
      data-timeframe={timeframe}
      data-visible-range={visibleRange ? `${visibleRange.from}:${visibleRange.to}` : ''}
      data-synced-crosshair-time={crosshairTime ?? ''}
      data-history-limited={historyLimited}
      data-candle-count={displayedCandles.length}
    >
      <header className="chart-panel__header">
        <div className="chart-panel__identity">
          <span className="chart-panel__name">Chart {index}</span>
          <span className="chart-panel__symbol">{displaySymbol}</span>
        </div>
        <label className="chart-panel__timeframe">
          <span>Timeframe</span>
          <select
            aria-label={`Chart ${index} timeframe`}
            value={timeframe}
            onChange={(event) => onTimeframeChange(event.target.value as Timeframe)}
          >
            {availableTimeframes.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <select aria-label={`Chart ${index} price display`} value={priceDisplay} onChange={(event) => onPriceDisplayChange(event.target.value as PriceDisplay)}>
          <option value="candlestick">Candlestick</option>
          <option value="line">Line</option>
          <option value="area">Area</option>
        </select>
        <button type="button" className="chart-action" title="Add Indicator" aria-label={`Chart ${index} Add Indicator`} onClick={openAddIndicator}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 17l5-6 4 3 5-8 4 3M17 16v6m-3-3h6" /></svg>
          Indicators
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label={`Remove chart ${index}`}
          disabled={!canRemove}
          onClick={onRemove}
        >
          ×
        </button>
      </header>
      <div className="chart-drawing-tools">
        <button type="button" aria-label={`Undo Chart ${index} drawing`} disabled={!drawingWorkspace.canUndo(marketId, id)} onClick={undoDrawing}>Undo</button>
        <span role="status" aria-live="polite">{drawingStatus}</span>
      </div>
      <div className="chart-plot-row">
        <DrawingToolbar chartIndex={index} tool={drawingTool} labels={DRAWING_TOOL_LABELS} onSelect={selectDrawingTool} />
      <div
        className="chart-plot"
        ref={plotRef}
        role="img"
        aria-label={`${displaySymbol} ${timeframe} ${priceDisplay} chart`}
        data-drawing-count={drawings.length}
        onPointerDownCapture={drawingTool !== 'select' || drawings.length > 0 ? onDrawingPointerDown : undefined}
        onPointerMoveCapture={drawingTool !== 'select' || drawings.length > 0 ? onDrawingPointerMove : undefined}
        onPointerUpCapture={drawingTool !== 'select' || drawings.length > 0 ? onDrawingPointerUp : undefined}
        onPointerCancelCapture={drawingTool !== 'select' || drawings.length > 0 ? () => { drawingDragRef.current = null } : undefined}
      />
      </div>
      <div className="chart-indicators" data-testid={`chart-${index}-indicators`}>
        {indicators.map((indicator) => {
          const label = INDICATOR_OPTIONS.find((option) => option.kind === indicator.kind)?.label ?? indicator.kind
          return (
            <div className="chart-indicator" key={indicator.id} data-testid={`indicator-${indicator.id}`} data-kind={indicator.kind} data-visible={indicator.visible} data-output-ready={indicatorAvailability[indicator.id] ?? false}>
              <strong>{label}</strong>
              <button type="button" aria-label={`Settings Chart ${index} ${label}`} title="Indicator settings" onClick={() => {
                setAddingIndicator(false)
                setIndicatorDialog(indicator)
              }}>⚙ Settings</button>
              {!indicatorAvailability[indicator.id] && indicator.visible && <span className="chart-indicator__status" role="status">Waiting for history</span>}
              <button type="button" aria-label={`${indicator.visible ? 'Hide' : 'Show'} Chart ${index} ${label}`} onClick={() => updateIndicator(indicator.id, { visible: !indicator.visible })}>{indicator.visible ? 'Hide' : 'Show'}</button>
              <button type="button" aria-label={`Remove Chart ${index} ${label}`} onClick={() => removeIndicator(indicator.id)}>Remove</button>
            </div>
          )
        })}
      </div>
      {drawings.length > 0 && <div className="chart-drawings" data-testid={`chart-${index}-drawings`}>
        {drawings.map((drawing, drawingIndex) => {
          const label = `${DRAWING_TOOL_LABELS[drawing.type]} ${drawingIndex + 1}`
          return <div className={`chart-drawing${selectedDrawingId === drawing.id ? ' chart-drawing--selected' : ''}`} key={drawing.id} data-testid={`drawing-${drawing.id}`} data-anchors={JSON.stringify(drawing.anchors)} data-locked={drawing.locked} data-visible={drawing.visible} data-text={drawing.text} data-levels={drawing.levels?.join(',')}>
            <button type="button" aria-label={`Select Chart ${index} ${label}`} onClick={() => setSelectedDrawingId(drawing.id)}>{label}</button>
            {drawing.type === 'text' && <label><span>Text</span><input aria-label={`Chart ${index} Text annotation ${drawingIndex + 1} content`} type="text" value={drawing.text ?? ''} disabled={drawing.locked} onChange={(event) => updateDrawing(drawing.id, { text: event.target.value })} /></label>}
            {(drawing.type === 'fib-retracement' || drawing.type === 'fib-extension') && <>
              <label><span>Levels</span><input aria-label={`Chart ${index} ${label} levels`} type="text" value={levelDrafts[drawing.id] ?? drawing.levels?.join(', ') ?? ''} disabled={drawing.locked} onChange={(event) => setLevelDrafts((current) => ({ ...current, [drawing.id]: event.target.value }))} /></label>
              <button type="button" aria-label={`Apply Chart ${index} ${label} levels`} disabled={drawing.locked || !parseLevels(levelDrafts[drawing.id] ?? drawing.levels?.join(', ') ?? '')} onClick={() => applyDrawingLevels(drawing.id)}>Apply levels</button>
            </>}
            {drawing.type.endsWith('position') || drawing.type.endsWith('measure') || drawing.type.startsWith('fib-') ? <span className="chart-drawing__summary" data-testid={`drawing-summary-${drawing.id}`} role="status">{drawingSummary(drawing)}</span> : null}
            <label><span>Color</span><input aria-label={`Chart ${index} ${label} color`} type="color" value={drawing.style.color} disabled={drawing.locked} onChange={(event) => updateDrawing(drawing.id, { style: { ...drawing.style, color: event.target.value } })} /></label>
            <button type="button" aria-label={`${drawing.locked ? 'Unlock' : 'Lock'} Chart ${index} ${label}`} onClick={() => updateDrawing(drawing.id, { locked: !drawing.locked })}>{drawing.locked ? 'Unlock' : 'Lock'}</button>
            <button type="button" aria-label={`${drawing.visible ? 'Hide' : 'Show'} Chart ${index} ${label}`} onClick={() => updateDrawing(drawing.id, { visible: !drawing.visible })}>{drawing.visible ? 'Hide' : 'Show'}</button>
            <button type="button" aria-label={`Delete Chart ${index} ${label}`} onClick={() => {
              drawingWorkspace.remove(marketId, id, drawing.id)
              if (selectedDrawingId === drawing.id) setSelectedDrawingId(null)
              refreshDrawings('Drawing deleted')
            }}>Delete</button>
          </div>
        })}
      </div>}
      {indicatorDialog && <IndicatorDialog chartIndex={index} initial={indicatorDialog} adding={addingIndicator}
        onClose={() => setIndicatorDialog(null)} onApply={(indicator) => {
          if (addingIndicator) onIndicatorsChange([...indicators, indicator])
          else updateIndicator(indicator.id, indicator)
        }} />}
      {historyLimited && <p className="history-limit">Showing available {symbol ?? 'sample'} history</p>}
    </section>
  )
}
