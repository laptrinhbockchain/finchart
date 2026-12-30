import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { MarketId } from '@finchart/domain'
import { CategoryRepository } from './categoryRepository'
import { BackupRepository } from './backupRepository'
import { FinChartDatabase, type WorkspaceConfig } from './localDatabase'
import { PresetRepository } from './presetRepository'

const market: MarketId = { venue: 'sample', marketType: 'spot', symbol: 'BTC/USDT' }
const config: WorkspaceConfig = { schemaVersion: 1, market, charts: [{ id: 'chart-1', timeframe: '15m', indicators: [] }], drawingSharing: true, drawingReferences: { sharedId: 'shared', localIdsByChart: {} } }
let nextDatabaseId = 0

describe('BackupRepository', () => {
  let database: FinChartDatabase
  let backups: BackupRepository
  let categories: CategoryRepository
  let presets: PresetRepository
  beforeEach(() => {
    database = new FinChartDatabase(`finchart-backup-test-${nextDatabaseId++}`)
    backups = new BackupRepository(database)
    categories = new CategoryRepository(database)
    presets = new PresetRepository(database)
  })
  afterEach(async () => { await database.delete() })

  it('exports and restores all supported local settings', async () => {
    const category = await categories.create('Watch')
    await categories.addInstrument(category.id, market)
    await presets.save('Default', config, 'preset-1')
    await presets.saveSession(config)
    await database.drawings.put({ id: 'drawings-1', schemaVersion: 1, market, scope: 'shared', drawings: [], updatedAt: 1 })
    const backup = await backups.exportBackup()
    expect(backup).toMatchObject({ format: 'finchart-local-backup', schemaVersion: 1, categories: [{ id: category.id, name: 'Watch', instruments: [market] }], presets: [{ id: 'preset-1' }], session: { id: 'latest' }, drawings: [{ id: 'drawings-1' }] })
    expect(JSON.stringify(backup)).not.toMatch(/credential|api.?key|candle|browser.?profile/i)

    await database.categories.clear()
    await database.presets.clear()
    await database.workspace.clear()
    await database.drawings.clear()
    await backups.importBackup(backup, 'replace')
    expect((await categories.list()).map((item) => item.name)).toEqual(['Watch'])
    expect((await presets.list()).map((item) => item.name)).toEqual(['Default'])
    expect(await presets.loadSession()).toEqual(config)
    expect(await database.drawings.get('drawings-1')).toBeDefined()
  })

  it('round-trips v2 layouts alongside legacy presets', async () => {
    const layout: WorkspaceConfig = {
      ...config, schemaVersion: 2,
      charts: [{ ...config.charts[0]!, priceDisplay: 'area' }],
      visibleRange: { from: 100, to: 200 },
      drawingSnapshots: [{ id: 'shared-snapshot', schemaVersion: 1, market, scope: 'shared', drawings: [], updatedAt: 1 }],
    }
    await presets.save('Legacy', config, 'legacy')
    await presets.save('Area', layout, 'area')
    const backup = await backups.exportBackup()
    await backups.importBackup(JSON.parse(JSON.stringify(backup)), 'replace')
    expect((await presets.get('area'))?.config).toEqual(layout)
    expect((await presets.get('legacy'))?.config).toEqual(config)
  })

  it('merges with documented same-ID replacement and replaces all stores in replace mode', async () => {
    await categories.create('Current')
    await presets.save('Old name', config, 'same-preset')
    const backup = {
      format: 'finchart-local-backup', schemaVersion: 1, exportedAt: new Date().toISOString(),
      categories: [{ id: 'incoming-category', name: 'Incoming', position: 0, instruments: [], updatedAt: 1 }],
      presets: [{ id: 'same-preset', name: 'Incoming preset', schemaVersion: 1, updatedAt: 1, config }],
      session: null, drawings: [],
    }
    await backups.importBackup(backup, 'merge')
    expect((await categories.list()).map((item) => item.name)).toEqual(['Current', 'Incoming'])
    expect((await presets.get('same-preset'))?.name).toBe('Incoming preset')

    await backups.importBackup(backup, 'replace')
    expect((await categories.list()).map((item) => item.name)).toEqual(['Incoming'])
    expect(await presets.loadSession()).toBeUndefined()
  })

  it('rejects corrupt and unsupported backups without changing stored data', async () => {
    await categories.create('Keep me')
    const before = await backups.exportBackup()
    await expect(backups.importBackup({ ...before, schemaVersion: 2 }, 'replace')).rejects.toThrow('Unsupported backup format or schema version.')
    await expect(backups.importBackup({ ...before, categories: [{ ...before.categories[0], name: '' }] }, 'replace')).rejects.toThrow('Backup contains an invalid category.')
    expect((await backups.exportBackup()).categories).toEqual(before.categories)
  })
})
