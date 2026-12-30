import { HistogramSeries, type IChartApi, type ISeriesApi, type SeriesType, type UTCTimestamp } from 'lightweight-charts'
import { IndicatorRenderer, type RenderableIndicator } from 'lightweight-charts-indicators/render'
import type { Bar, IndicatorResult } from 'oakscriptjs'
import type { Candle } from '@finchart/domain'
import { loadStandardIndicator, type StandardIndicatorModule } from './indicatorModules'

export type IndicatorKind = 'sma' | 'ema' | 'rsi' | 'macd' | 'bb' | 'atr' | 'volume'

export type IndicatorInstance = {
  id: string
  kind: IndicatorKind
  color: string
  length: number
  fastLength: number
  slowLength: number
  signalLength: number
  visible: boolean
}

export const INDICATOR_OPTIONS: ReadonlyArray<{ kind: IndicatorKind; label: string }> = [
  { kind: 'sma', label: 'SMA' },
  { kind: 'ema', label: 'EMA' },
  { kind: 'rsi', label: 'RSI' },
  { kind: 'macd', label: 'MACD' },
  { kind: 'bb', label: 'Bollinger Bands' },
  { kind: 'atr', label: 'ATR' },
  { kind: 'volume', label: 'Volume' },
]

export const INDICATOR_TOLERANCE = 1e-8

const loaderCache = new Map<Exclude<IndicatorKind, 'volume'>, Promise<StandardIndicatorModule>>()

function getIndicator(kind: Exclude<IndicatorKind, 'volume'>): Promise<StandardIndicatorModule> {
  const existing = loaderCache.get(kind)
  if (existing) return existing
  const loaded = loadStandardIndicator(kind)
  loaderCache.set(kind, loaded)
  return loaded
}

export function createIndicatorInstance(kind: IndicatorKind, id: string): IndicatorInstance {
  return {
    id,
    kind,
    color: kind === 'volume' ? '#7893bd' : '#69a7ff',
    length: kind === 'sma' || kind === 'ema' ? 9 : kind === 'bb' ? 20 : 14,
    fastLength: 12,
    slowLength: 26,
    signalLength: 9,
    visible: true,
  }
}

function toBars(candles: readonly Candle[], timeOffsetSeconds: number): Bar[] {
  return candles.map((candle) => ({
    time: candle.time + timeOffsetSeconds,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
    volume: candle.volume,
  }))
}

export async function calculateIndicator(
  instance: IndicatorInstance,
  candles: readonly Candle[],
): Promise<IndicatorResult | null> {
  if (instance.kind === 'volume') return null
  const indicator = await getIndicator(instance.kind)
  if (!indicator) throw new Error(`Indicator module not found: ${instance.kind}`)

  const inputs = instance.kind === 'sma' || instance.kind === 'ema'
    ? { len: instance.length }
    : instance.kind === 'rsi' || instance.kind === 'atr' || instance.kind === 'bb'
      ? { length: instance.length }
      : { fastLength: instance.fastLength, slowLength: instance.slowLength, signalLength: instance.signalLength }

  return indicator.calculate(toBars(candles, 0), inputs)
}

function renderableResult(result: IndicatorResult, indicator: StandardIndicatorModule): RenderableIndicator {
  return {
    overlay: result.metadata.overlay,
    plotConfig: indicator.plotConfig,
    hlineConfig: indicator.hlineConfig,
    fillConfig: indicator.fillConfig,
  }
}

type RenderResource = {
  paneIndex: number
  clear: () => void
  render: (instance: IndicatorInstance, candles: readonly Candle[], timeOffsetSeconds: number, isCurrent: () => boolean) => Promise<boolean>
}

function createLibraryResource(chart: IChartApi, mainSeries: ISeriesApi<SeriesType>, paneIndex: number): RenderResource {
  let renderer: IndicatorRenderer | null = null
  let active = true
  const resource: RenderResource = {
    paneIndex,
    clear() {
      active = false
      renderer?.clear()
      renderer = null
    },
    async render(instance, candles, timeOffsetSeconds, isCurrent) {
      if (instance.kind === 'volume') return false
      const loaded = await getIndicator(instance.kind)
      if (!active || !isCurrent()) return false
      const bars = toBars(candles, timeOffsetSeconds)
      const result = loaded.calculate(bars, instance.kind === 'sma' || instance.kind === 'ema'
        ? { len: instance.length }
        : instance.kind === 'rsi' || instance.kind === 'atr' || instance.kind === 'bb'
          ? { length: instance.length }
          : { fastLength: instance.fastLength, slowLength: instance.slowLength, signalLength: instance.signalLength }) as IndicatorResult
      const entry = renderableResult(result, loaded)
      resource.paneIndex = entry.overlay ? 0 : paneIndex
      if (!renderer) renderer = new IndicatorRenderer(chart, { mainSeries, paneIndex })
      const plots = Object.fromEntries(Object.keys(result.plots).map((plotId) => [plotId, { color: instance.color }]))
      renderer.render(entry, result, bars, { plots, reuseSeries: true })
      return Object.values(result.plots).some((points) => points.some((point) => point.value !== null && Number.isFinite(point.value)))
    },
  }
  return resource
}

function createVolumeResource(chart: IChartApi, paneIndex: number): RenderResource {
  let series: ISeriesApi<'Histogram'> | null = null
  let active = true
  return {
    paneIndex,
    clear() {
      active = false
      const paneIndex = series ? chart.panes().findIndex((pane) => pane.getSeries().some((candidate) => candidate === series)) : -1
      if (series) chart.removeSeries(series)
      series = null
      if (paneIndex !== null && paneIndex > 0 && chart.panes().length > 1) chart.removePane(paneIndex)
    },
    async render(instance, candles, timeOffsetSeconds, isCurrent) {
      if (!isCurrent()) return false
      if (!active) return false
      if (!series) {
        chart.addPane()
        series = chart.addSeries(HistogramSeries, { color: instance.color, priceLineVisible: false, lastValueVisible: false }, paneIndex)
      }
      series.applyOptions({ color: instance.color })
      series.setData(candles.map((candle) => ({ time: (candle.time + timeOffsetSeconds) as UTCTimestamp, value: candle.volume, color: candle.close >= candle.open ? '#43c9a5' : '#f07885' })))
      return candles.length > 0
    },
  }
}

export class ChartIndicatorController {
  private readonly resources = new Map<string, RenderResource>()
  private generation = 0
  private disposed = false

  constructor(private readonly chart: IChartApi, private readonly mainSeries: ISeriesApi<SeriesType>) {}

  async update(instances: readonly IndicatorInstance[], candles: readonly Candle[], timeOffsetSeconds: number): Promise<Record<string, boolean>> {
    const generation = ++this.generation
    const visible = instances.filter((instance) => instance.visible)
    const visibleIds = new Set(visible.map((instance) => instance.id))
    for (const [id, resource] of this.resources) {
      if (!visibleIds.has(id)) {
        resource.clear()
        this.resources.delete(id)
      }
    }

    const results = await Promise.all(visible.map(async (instance) => {
      if (this.disposed || generation !== this.generation) return [instance.id, false] as const
      let resource = this.resources.get(instance.id)
      if (!resource) {
        const paneIndex = this.chart.panes().length
        resource = instance.kind === 'volume'
          ? createVolumeResource(this.chart, paneIndex)
          : createLibraryResource(this.chart, this.mainSeries, paneIndex)
        this.resources.set(instance.id, resource)
      }
      const available = await resource.render(instance, candles, timeOffsetSeconds, () => !this.disposed && generation === this.generation)
      return [instance.id, available] as const
    }))
    if (this.disposed || generation !== this.generation) return {}
    return Object.fromEntries(results)
  }

  getPaneElement(id: string): HTMLElement | null {
    const resource = this.resources.get(id)
    return resource ? this.chart.panes()[resource.paneIndex]?.getHTMLElement() ?? null : null
  }

  dispose(): void {
    this.disposed = true
    this.generation += 1
    for (const resource of this.resources.values()) resource.clear()
    this.resources.clear()
  }
}

export function chartTimeOffset(calendar: 'UTC' | 'Asia/Ho_Chi_Minh'): number {
  return calendar === 'Asia/Ho_Chi_Minh' ? 7 * 3600 : 0
}
