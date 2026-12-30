import Dexie, { type Table } from 'dexie'
import type { MarketId } from '@finchart/domain'
import type { ChartDrawing } from '../charts/drawingModel'
import type { IndicatorInstance } from '../charts/indicatorAdapter'
import type { Timeframe } from '../charts/timeframes'

export type CategoryRecord = {
  id: string
  name: string
  position: number
  instruments: MarketId[]
  updatedAt: number
}

export type PriceDisplay = 'candlestick' | 'line' | 'area'
export type VisibleRange = { from: number; to: number }

export type WorkspaceConfig = {
  schemaVersion: 1 | 2
  market: MarketId
  charts: { id: string; timeframe: Timeframe; indicators: IndicatorInstance[]; priceDisplay?: PriceDisplay }[]
  drawingSharing: boolean
  drawingReferences: { sharedId: string; localIdsByChart: Record<string, string> }
  visibleRange?: VisibleRange | null
  drawingSnapshots?: DrawingCollectionRecord[]
  activeLayoutId?: string
}
export type ChartPresetRecord = { id: string; name: string; schemaVersion: 1; updatedAt: number; config: WorkspaceConfig }
export type WorkspaceSessionRecord = { id: 'latest'; schemaVersion: 1; updatedAt: number; config: WorkspaceConfig }
export type DrawingCollectionRecord = { id: string; schemaVersion: 1; market: MarketId; scope: 'shared' | 'local'; chartId?: string; drawings: ChartDrawing[]; updatedAt: number }

export class FinChartDatabase extends Dexie {
  categories!: Table<CategoryRecord, string>
  presets!: Table<ChartPresetRecord, string>
  workspace!: Table<WorkspaceSessionRecord, string>
  drawings!: Table<DrawingCollectionRecord, string>

  constructor(name = 'finchart-local') {
    super(name)
    this.version(1).stores({ categories: 'id, position' })
    this.version(2).stores({ categories: 'id, position', presets: 'id, name, updatedAt', workspace: 'id, updatedAt', drawings: 'id, scope, updatedAt' })
  }
}

export const localDatabase = new FinChartDatabase()
