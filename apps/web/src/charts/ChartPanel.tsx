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
  const timeframeRef = useRef(timeframe)
  const calendarRef = useRef(calendar)
  const candlesRef = useRef<readonly Candle[]>(candles ?? SAMPLE_CANDLES[timeframe])
  const visibleRangeRef = useRef<TimeRange | null>(INITIAL_VISIBLE_RANGE)
  const synchronizedRangeRef = useRef<TimeRange | null>(null)
  const [visibleRange, setVisibleRange] = useState<TimeRange | null>(INITIAL_VISIBLE_RANGE)
  const [crosshairTime, setCrosshairTime] = useState<number | null>(null)
  const [historyLimited, setHistoryLimited] = useState(false)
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
      {historyLimited && <p className="history-limit">Showing available {symbol ?? 'sample'} history</p>}
    </section>
  )
}
