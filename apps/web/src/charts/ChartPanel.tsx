import { useEffect, useRef, useState } from 'react'
import {
  CandlestickSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts'
import type { Candle } from '@finchart/domain'
import type { MarketCalendar } from '@finchart/domain'
import { findCandleAtTimestamp } from './candleMapping'
import { INITIAL_VISIBLE_RANGE, SAMPLE_CANDLES, SAMPLE_SYMBOL } from './fixtures'
import { mapVisibleRangeToHistory } from './rangeMapping'
import { type SyncCoordinator, type TimeRange } from './syncCoordinator'
import { TIMEFRAMES, type Timeframe } from './timeframes'
import { ChartIndicatorController, createIndicatorInstance, INDICATOR_OPTIONS, type IndicatorInstance, type IndicatorKind, chartTimeOffset } from './indicatorAdapter'

type ChartPanelProps = {
  id: string
  index: number
  timeframe: Timeframe
  coordinator: SyncCoordinator
  onTimeframeChange: (timeframe: Timeframe) => void
  onRemove: () => void
  canRemove: boolean
  candles?: readonly Candle[]
  symbol?: string
  availableTimeframes?: readonly Timeframe[]
  calendar?: MarketCalendar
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

export function ChartPanel({ id, index, timeframe, coordinator, onTimeframeChange, onRemove, canRemove, candles, symbol, availableTimeframes = TIMEFRAMES, calendar = 'UTC' }: ChartPanelProps) {
  const plotRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const indicatorControllerRef = useRef<ChartIndicatorController | null>(null)
  const nextIndicatorId = useRef(1)
  const timeframeRef = useRef(timeframe)
  const calendarRef = useRef(calendar)
  const candlesRef = useRef<readonly Candle[]>(candles ?? SAMPLE_CANDLES[timeframe])
  const visibleRangeRef = useRef<TimeRange | null>(INITIAL_VISIBLE_RANGE)
  const synchronizedRangeRef = useRef<TimeRange | null>(null)
  const [visibleRange, setVisibleRange] = useState<TimeRange | null>(INITIAL_VISIBLE_RANGE)
  const [crosshairTime, setCrosshairTime] = useState<number | null>(null)
  const [historyLimited, setHistoryLimited] = useState(false)
  const [indicators, setIndicators] = useState<IndicatorInstance[]>([])
  const [indicatorAvailability, setIndicatorAvailability] = useState<Record<string, boolean>>({})
  const [indicatorToAdd, setIndicatorToAdd] = useState<IndicatorKind>('sma')
  timeframeRef.current = timeframe
  calendarRef.current = calendar
  candlesRef.current = candles ?? SAMPLE_CANDLES[timeframe]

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
    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#43c9a5',
      downColor: '#f07885',
      borderUpColor: '#43c9a5',
      borderDownColor: '#f07885',
      wickUpColor: '#43c9a5',
      wickDownColor: '#f07885',
    })

    chartRef.current = chart
    seriesRef.current = series
    const indicatorController = new ChartIndicatorController(chart, series)
    indicatorControllerRef.current = indicatorController
    series.setData(candlesRef.current.map((candle) => ({
      time: toChartTime(candle.time, calendar),
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    })))
    chart.timeScale().setVisibleRange(toChartRange(INITIAL_VISIBLE_RANGE, calendarRef.current))

    const onVisibleRange = (range: { from: Time; to: Time } | null) => {
      if (!range) return
      const absoluteRange = { from: toSourceTime(toTimestamp(range.from), calendarRef.current), to: toSourceTime(toTimestamp(range.to), calendarRef.current) }
      const synchronizedRange = synchronizedRangeRef.current
      if (synchronizedRange) {
        synchronizedRangeRef.current = null
        if (Math.abs(absoluteRange.from - synchronizedRange.from) < 1 && Math.abs(absoluteRange.to - synchronizedRange.to) < 1) return
      }
      visibleRangeRef.current = absoluteRange
      setVisibleRange(absoluteRange)
      const mapping = mapVisibleRangeToHistory(candlesRef.current, timeframeRef.current, absoluteRange)
      setHistoryLimited(mapping.limitedBefore || mapping.limitedAfter)
      if (!coordinator.isApplyingSynchronizedUpdate(id)) coordinator.publishRange(id, absoluteRange)
    }

    const onCrosshairMove = (parameter: { time?: Time }) => {
      const timestamp = parameter.time === undefined ? null : toSourceTime(toTimestamp(parameter.time), calendarRef.current)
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
        if (!mapping.range) return
        visibleRangeRef.current = mapping.range
        setVisibleRange(mapping.range)
        synchronizedRangeRef.current = mapping.range
        chart.timeScale().setVisibleRange(toChartRange(mapping.range, calendarRef.current))
        return
      }

      if (event.timestamp === null) {
        chart.clearCrosshairPosition()
        setCrosshairTime(null)
        return
      }

      const candle = findCandleAtTimestamp(candles, currentTimeframe, event.timestamp)
      if (!candle) {
        chart.clearCrosshairPosition()
        setCrosshairTime(null)
        return
      }

      chart.setCrosshairPosition(candle.close, toChartTime(candle.time, calendarRef.current), series)
      setCrosshairTime(candle.time)
    })

    return () => {
      indicatorController.dispose()
      indicatorControllerRef.current = null
      unsubscribe()
      chart.timeScale().unsubscribeVisibleTimeRangeChange(onVisibleRange)
      chart.unsubscribeCrosshairMove(onCrosshairMove)
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
    }
  }, [coordinator, id])

  useEffect(() => {
    const currentCandles = candles ?? SAMPLE_CANDLES[timeframe]
    candlesRef.current = currentCandles
    seriesRef.current?.setData(currentCandles.map((candle) => ({
      time: toChartTime(candle.time, calendarRef.current),
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    })))
    const requested = visibleRangeRef.current ?? INITIAL_VISIBLE_RANGE
    const mapping = mapVisibleRangeToHistory(currentCandles, timeframe, requested)
    setHistoryLimited(mapping.limitedBefore || mapping.limitedAfter)
    if (mapping.range) {
      visibleRangeRef.current = mapping.range
      setVisibleRange(mapping.range)
      chartRef.current?.timeScale().setVisibleRange(toChartRange(mapping.range, calendar))
    }
  }, [candles, calendar, timeframe])

  useEffect(() => {
    const controller = indicatorControllerRef.current
    if (!controller) return
    void controller.update(indicators, candlesRef.current, chartTimeOffset(calendarRef.current)).then((availability) => {
      if (indicatorControllerRef.current === controller) setIndicatorAvailability(availability)
    })
  }, [indicators, candles, calendar, timeframe])

  function addIndicator() {
    const indicatorId = `${id}-indicator-${nextIndicatorId.current++}`
    setIndicators((current) => [...current, createIndicatorInstance(indicatorToAdd, indicatorId)])
  }

  function updateIndicator(id: string, patch: Partial<IndicatorInstance>) {
    setIndicators((current) => current.map((indicator) => indicator.id === id ? { ...indicator, ...patch } : indicator))
  }

  function removeIndicator(id: string) {
    setIndicators((current) => current.filter((indicator) => indicator.id !== id))
    setIndicatorAvailability((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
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
      <div
        className="chart-plot"
        ref={plotRef}
        role="img"
        aria-label={`${displaySymbol} ${timeframe} candlestick chart`}
      />
      <div className="chart-indicators" data-testid={`chart-${index}-indicators`}>
        <div className="chart-indicators__add">
          <label>
            <span>Add indicator</span>
            <select aria-label={`Chart ${index} indicator to add`} value={indicatorToAdd} onChange={(event) => setIndicatorToAdd(event.target.value as IndicatorKind)}>
              {INDICATOR_OPTIONS.map((option) => <option key={option.kind} value={option.kind}>{option.label}</option>)}
            </select>
          </label>
          <button type="button" onClick={addIndicator}>Add</button>
        </div>
        {indicators.map((indicator) => {
          const label = INDICATOR_OPTIONS.find((option) => option.kind === indicator.kind)?.label ?? indicator.kind
          return (
            <div className="chart-indicator" key={indicator.id} data-testid={`indicator-${indicator.id}`} data-kind={indicator.kind} data-visible={indicator.visible} data-output-ready={indicatorAvailability[indicator.id] ?? false}>
              <strong>{label}</strong>
              {indicator.kind === 'macd' ? <>
                <label><span>Fast</span><input aria-label={`Chart ${index} ${label} fast length`} type="number" min="1" value={indicator.fastLength} onChange={(event) => updateIndicator(indicator.id, { fastLength: Math.max(1, Number(event.target.value)) })} /></label>
                <label><span>Slow</span><input aria-label={`Chart ${index} ${label} slow length`} type="number" min="1" value={indicator.slowLength} onChange={(event) => updateIndicator(indicator.id, { slowLength: Math.max(1, Number(event.target.value)) })} /></label>
                <label><span>Signal</span><input aria-label={`Chart ${index} ${label} signal length`} type="number" min="1" value={indicator.signalLength} onChange={(event) => updateIndicator(indicator.id, { signalLength: Math.max(1, Number(event.target.value)) })} /></label>
              </> : indicator.kind !== 'volume' && <label><span>Length</span><input aria-label={`Chart ${index} ${label} length`} type="number" min="1" value={indicator.length} onChange={(event) => updateIndicator(indicator.id, { length: Math.max(1, Number(event.target.value)) })} /></label>}
              <label><span>Color</span><input aria-label={`Chart ${index} ${label} color`} type="color" value={indicator.color} onChange={(event) => updateIndicator(indicator.id, { color: event.target.value })} /></label>
              {!indicatorAvailability[indicator.id] && indicator.visible && <span className="chart-indicator__status" role="status">Waiting for history</span>}
              <button type="button" aria-label={`${indicator.visible ? 'Hide' : 'Show'} Chart ${index} ${label}`} onClick={() => updateIndicator(indicator.id, { visible: !indicator.visible })}>{indicator.visible ? 'Hide' : 'Show'}</button>
              <button type="button" aria-label={`Remove Chart ${index} ${label}`} onClick={() => removeIndicator(indicator.id)}>Remove</button>
            </div>
          )
        })}
      </div>
      {historyLimited && <p className="history-limit">Showing available {symbol ?? 'sample'} history</p>}
    </section>
  )
}
