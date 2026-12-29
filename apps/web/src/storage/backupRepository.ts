import { marketKey, type MarketId } from '@finchart/domain'
import { isValidDrawing } from '../charts/drawingModel'
import { FinChartDatabase, localDatabase, type CategoryRecord, type ChartPresetRecord, type DrawingCollectionRecord, type WorkspaceSessionRecord } from './localDatabase'
import { isWorkspaceConfig } from './presetRepository'

export type FinChartBackup = {
  format: 'finchart-local-backup'
  schemaVersion: 1
  exportedAt: string
  categories: CategoryRecord[]
  presets: ChartPresetRecord[]
  session: WorkspaceSessionRecord | null
  drawings: DrawingCollectionRecord[]
}
export type ImportMode = 'merge' | 'replace'

function isMarketId(value: unknown): value is MarketId {
  if (!value || typeof value !== 'object') return false
  const market = value as Partial<MarketId>
  return typeof market.venue === 'string' && typeof market.marketType === 'string' && typeof market.symbol === 'string' && market.symbol.length > 0
}

function uniqueIds<T extends { id: string }>(items: T[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length
}

export function validateBackup(value: unknown): FinChartBackup {
  if (!value || typeof value !== 'object') throw new Error('Backup must be a JSON object.')
  const backup = value as Partial<FinChartBackup>
  if (backup.format !== 'finchart-local-backup' || backup.schemaVersion !== 1) throw new Error('Unsupported backup format or schema version.')
  if (typeof backup.exportedAt !== 'string' || !Number.isFinite(Date.parse(backup.exportedAt))) throw new Error('Backup export time is invalid.')
  if (!Array.isArray(backup.categories) || !Array.isArray(backup.presets) || !Array.isArray(backup.drawings) || !(backup.session === null || backup.session)) throw new Error('Backup sections are missing or invalid.')
  if (!uniqueIds(backup.categories) || !uniqueIds(backup.presets) || !uniqueIds(backup.drawings)) throw new Error('Backup contains duplicate record IDs.')
  for (const category of backup.categories) {
    if (!category || typeof category.id !== 'string' || !category.id || typeof category.name !== 'string' || !category.name.trim() || !Number.isFinite(category.position) || !Number.isFinite(category.updatedAt) || !Array.isArray(category.instruments) || !category.instruments.every(isMarketId)) throw new Error('Backup contains an invalid category.')
    if (new Set(category.instruments.map(marketKey)).size !== category.instruments.length) throw new Error('Backup contains duplicate category instruments.')
  }
  for (const preset of backup.presets) {
    if (!preset || typeof preset.id !== 'string' || !preset.id || typeof preset.name !== 'string' || !preset.name.trim() || preset.schemaVersion !== 1 || !Number.isFinite(preset.updatedAt) || !isWorkspaceConfig(preset.config)) throw new Error('Backup contains an invalid or unsupported preset.')
  }
  if (backup.session && (backup.session.id !== 'latest' || backup.session.schemaVersion !== 1 || !Number.isFinite(backup.session.updatedAt) || !isWorkspaceConfig(backup.session.config))) throw new Error('Backup contains an invalid or unsupported session.')
  for (const collection of backup.drawings) {
    if (!collection || typeof collection.id !== 'string' || !collection.id || collection.schemaVersion !== 1 || !isMarketId(collection.market) || (collection.scope !== 'shared' && collection.scope !== 'local') || (collection.scope === 'local' && !collection.chartId) || !Array.isArray(collection.drawings) || !collection.drawings.every(isValidDrawing) || !Number.isFinite(collection.updatedAt)) throw new Error('Backup contains an invalid or unsupported drawing collection.')
  }
  return backup as FinChartBackup
}

export class BackupRepository {
  constructor(private readonly database: FinChartDatabase = localDatabase) {}

  async exportBackup(): Promise<FinChartBackup> {
    const [categories, presets, session, drawings] = await this.database.transaction('r', this.database.categories, this.database.presets, this.database.workspace, this.database.drawings, async () => Promise.all([
      this.database.categories.toArray(), this.database.presets.toArray(), this.database.workspace.get('latest'), this.database.drawings.toArray(),
    ]))
    return { format: 'finchart-local-backup', schemaVersion: 1, exportedAt: new Date().toISOString(), categories, presets, session: session ?? null, drawings }
  }

  async importBackup(value: unknown, mode: ImportMode): Promise<FinChartBackup> {
    const backup = validateBackup(value)
    await this.database.transaction('rw', this.database.categories, this.database.presets, this.database.workspace, this.database.drawings, async () => {
      if (mode === 'replace') {
        await Promise.all([this.database.categories.clear(), this.database.presets.clear(), this.database.workspace.clear(), this.database.drawings.clear()])
      }
      await Promise.all([
        backup.categories.length ? this.database.categories.bulkPut(backup.categories) : Promise.resolve(),
        backup.presets.length ? this.database.presets.bulkPut(backup.presets) : Promise.resolve(),
        backup.session ? this.database.workspace.put(backup.session) : Promise.resolve(),
        backup.drawings.length ? this.database.drawings.bulkPut(backup.drawings) : Promise.resolve(),
      ])
    })
    return backup
  }
}
