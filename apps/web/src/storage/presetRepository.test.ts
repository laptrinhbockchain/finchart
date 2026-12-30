import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CategoryRepository } from './categoryRepository'
import { FinChartDatabase } from './localDatabase'
import { PresetRepository } from './presetRepository'

let nextDatabaseId = 0
const config = {
  schemaVersion: 1 as const,
  market: { venue: 'sample' as const, marketType: 'spot' as const, symbol: 'BTC/USDT' },
  charts: [{ id: 'chart-1', timeframe: '15m' as const, indicators: [] }],
  drawingSharing: true,
  drawingReferences: { sharedId: 'shared', localIdsByChart: { 'chart-1': 'local' } },
}

describe('PresetRepository', () => {
  let database: FinChartDatabase
  let repository: PresetRepository
  beforeEach(() => {
    database = new FinChartDatabase(`finchart-preset-test-${nextDatabaseId++}`)
    repository = new PresetRepository(database)
  })
  afterEach(async () => { await database.delete() })

  it('keeps category rows through the v2 schema and manages independent presets and session', async () => {
    const category = await new CategoryRepository(database).create('Saved category')
    const first = await repository.save('Morning', config)
    const second = await repository.duplicate(first.id, 'Evening')
    expect(second?.id).not.toBe(first.id)
    expect(await repository.rename(first.id, 'Opening')).toBe(true)
    await repository.save('Opening', { ...config, drawingSharing: false }, first.id)
    await repository.saveSession(config)
    expect((await repository.get(first.id))?.config.drawingSharing).toBe(false)
    expect(await repository.loadSession()).toEqual(config)
    expect(await repository.remove(first.id)).toBe(true)
    expect((await repository.list()).map((item) => item.name)).toEqual(['Evening'])
    expect(await database.categories.get(category.id)).toBeDefined()
  })

  it('keeps explicit v2 layout snapshots independent of session edits and validates their fields', async () => {
    const layout = {
      ...config, schemaVersion: 2 as const,
      charts: [{ ...config.charts[0]!, priceDisplay: 'line' as const }],
      visibleRange: { from: 100, to: 200 },
      drawingSnapshots: [],
    }
    const saved = await repository.save('Line layout', layout)
    layout.visibleRange.to = 300
    await repository.saveSession(layout)
    expect((await repository.get(saved.id))?.config.visibleRange).toEqual({ from: 100, to: 200 })
    expect((await repository.loadSession())?.visibleRange).toEqual({ from: 100, to: 300 })
    await expect(repository.save('Invalid range', { ...layout, visibleRange: { from: 300, to: 100 } })).rejects.toThrow()
    await expect(repository.save('Invalid display', { ...layout, charts: [{ ...layout.charts[0]!, priceDisplay: 'invalid' as never }] })).rejects.toThrow()
    await expect(repository.save('Wrong market', { ...layout, drawingSnapshots: [{
      id: 'bad', schemaVersion: 1, market: { ...config.market, symbol: 'ETH/USDT' },
      scope: 'shared', drawings: [], updatedAt: 1,
    }] })).rejects.toThrow()
    expect((await repository.get(saved.id))?.config.schemaVersion).toBe(2)
  })

  it('does not apply malformed or unsupported records', async () => {
    await database.workspace.put({ id: 'latest', schemaVersion: 2, updatedAt: Date.now(), config } as never)
    await database.presets.put({ id: 'future', name: 'Future', schemaVersion: 2, updatedAt: Date.now(), config } as never)
    expect(await repository.loadSession()).toBeUndefined()
    expect(await repository.get('future')).toBeUndefined()
    await expect(repository.save('Bad', { ...config, charts: [] })).rejects.toThrow('Invalid workspace configuration.')
  })

  it('upgrades an existing v1 category database without losing records', async () => {
    const name = `finchart-v1-upgrade-${nextDatabaseId++}`
    const versionOne = new Dexie(name)
    versionOne.version(1).stores({ categories: 'id, position' })
    await versionOne.open()
    await versionOne.table('categories').put({ id: 'legacy', name: 'Legacy', position: 0, instruments: [], updatedAt: 1 })
    versionOne.close()

    const upgraded = new FinChartDatabase(name)
    await upgraded.open()
    expect(await upgraded.categories.get('legacy')).toMatchObject({ id: 'legacy', name: 'Legacy' })
    await upgraded.delete()
  })
})
