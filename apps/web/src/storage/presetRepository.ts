import { FinChartDatabase, localDatabase, type ChartPresetRecord, type WorkspaceConfig, type WorkspaceSessionRecord } from './localDatabase'
import { marketKey } from '@finchart/domain'
import { isValidDrawing } from '../charts/drawingModel'

const TIMEFRAMES = new Set(['15m', '1h', '4h', '1D', '3D', '1W', '1M'])
const INDICATORS = new Set(['sma', 'ema', 'rsi', 'macd', 'bb', 'atr', 'volume'])

function validIndicator(value: WorkspaceConfig['charts'][number]['indicators'][number]): boolean {
  return !!value && typeof value.id === 'string' && !!value.id && INDICATORS.has(value.kind)
    && typeof value.visible === 'boolean' && /^#[\da-f]{6}$/i.test(value.color)
    && [value.length, value.fastLength, value.slowLength, value.signalLength].every((length) => Number.isSafeInteger(length) && length >= 1)
}

export function isWorkspaceConfig(value: unknown): value is WorkspaceConfig {
  if (!value || typeof value !== 'object') return false
  const config = value as Partial<WorkspaceConfig>
  const baseValid = (config.schemaVersion === 1 || config.schemaVersion === 2)
    && !!config.market && typeof config.market.symbol === 'string' && typeof config.market.venue === 'string' && typeof config.market.marketType === 'string'
    && Array.isArray(config.charts) && config.charts.length >= 1 && config.charts.length <= 4
    && config.charts.every((chart) => !!chart && typeof chart.id === 'string' && TIMEFRAMES.has(chart.timeframe) && Array.isArray(chart.indicators))
    && typeof config.drawingSharing === 'boolean' && !!config.drawingReferences
  if (!baseValid) return false
  if (config.schemaVersion === 1) return true
  return !!config.market && Array.isArray(config.charts)
    && new Set(config.charts.map((chart) => chart.id)).size === config.charts.length
    && config.charts.every((chart) => ['candlestick', 'line', 'area'].includes(chart.priceDisplay ?? '')
      && chart.indicators.every(validIndicator) && new Set(chart.indicators.map((indicator) => indicator.id)).size === chart.indicators.length)
    && (config.visibleRange === null || (!!config.visibleRange && Number.isFinite(config.visibleRange.from)
      && Number.isFinite(config.visibleRange.to) && config.visibleRange.from < config.visibleRange.to))
    && Array.isArray(config.drawingSnapshots) && config.drawingSnapshots.every((record) =>
      !!record && record.schemaVersion === 1 && typeof record.id === 'string' && !!record.market
      && marketKey(record.market) === marketKey(config.market!)
      && (record.scope === 'shared' || (record.scope === 'local' && typeof record.chartId === 'string'))
      && Number.isFinite(record.updatedAt) && Array.isArray(record.drawings) && record.drawings.every(isValidDrawing))
}

export class PresetRepository {
  constructor(private readonly database: FinChartDatabase = localDatabase) {}

  async list(): Promise<ChartPresetRecord[]> {
    return (await this.database.presets.orderBy('name').toArray()).filter((record) => record.schemaVersion === 1 && isWorkspaceConfig(record.config))
  }

  async get(id: string): Promise<ChartPresetRecord | undefined> {
    const record = await this.database.presets.get(id)
    return record?.schemaVersion === 1 && isWorkspaceConfig(record.config) ? record : undefined
  }

  async save(name: string, config: WorkspaceConfig, id: string = crypto.randomUUID()): Promise<ChartPresetRecord> {
    const normalized = name.trim()
    if (!normalized) throw new Error('Enter a preset name.')
    if (!isWorkspaceConfig(config)) throw new Error('Invalid workspace configuration.')
    const record: ChartPresetRecord = { id, name: normalized, schemaVersion: 1, updatedAt: Date.now(), config: structuredClone(config) }
    await this.database.presets.put(record)
    return record
  }

  async rename(id: string, name: string): Promise<boolean> {
    const record = await this.get(id)
    if (!record) return false
    const normalized = name.trim()
    if (!normalized) throw new Error('Enter a preset name.')
    await this.database.presets.put({ ...record, name: normalized, updatedAt: Date.now() })
    return true
  }

  async duplicate(id: string, name: string): Promise<ChartPresetRecord | undefined> {
    const record = await this.get(id)
    return record ? this.save(name, record.config) : undefined
  }

  async remove(id: string): Promise<boolean> {
    if (!(await this.database.presets.get(id))) return false
    await this.database.presets.delete(id)
    return true
  }

  async saveSession(config: WorkspaceConfig): Promise<WorkspaceSessionRecord> {
    if (!isWorkspaceConfig(config)) throw new Error('Invalid workspace configuration.')
    const record: WorkspaceSessionRecord = { id: 'latest', schemaVersion: 1, updatedAt: Date.now(), config: structuredClone(config) }
    await this.database.workspace.put(record)
    return record
  }

  async loadSession(): Promise<WorkspaceConfig | undefined> {
    const record = await this.database.workspace.get('latest')
    return record?.schemaVersion === 1 && isWorkspaceConfig(record.config) ? record.config : undefined
  }
}
