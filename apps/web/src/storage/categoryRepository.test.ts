import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { MarketId } from '@finchart/domain'
import { CategoryRepository } from './categoryRepository'
import { FinChartDatabase } from './localDatabase'

const binance: MarketId = { venue: 'binance', marketType: 'spot', symbol: 'BTCUSDT' }
const okx: MarketId = { venue: 'okx', marketType: 'spot', symbol: 'BTC-USDT' }
const eth: MarketId = { venue: 'binance', marketType: 'spot', symbol: 'ETHUSDT' }
let nextDatabaseId = 0

describe('CategoryRepository', () => {
  let database: FinChartDatabase
  let repository: CategoryRepository

  beforeEach(() => {
    database = new FinChartDatabase(`finchart-test-${nextDatabaseId++}`)
    repository = new CategoryRepository(database)
  })

  afterEach(async () => {
    await database.delete()
  })

  it('creates, renames, reorders, and deletes categories without changing memberships', async () => {
    const first = await repository.create('  Core  ')
    const second = await repository.create('Watch')
    await repository.addInstrument(first.id, binance)
    expect(await repository.rename(first.id, 'Main')).toBe(true)
    expect(await repository.moveCategory(second.id, -1)).toBe(true)
    expect((await repository.list()).map((category) => category.name)).toEqual(['Watch', 'Main'])
    expect(await repository.remove(second.id)).toBe(true)
    expect((await repository.list()).map((category) => category.name)).toEqual(['Main'])
    expect((await repository.list())[0]?.instruments).toEqual([binance])
  })

  it('keeps memberships independent and distinguishes venues', async () => {
    const first = await repository.create('First')
    const second = await repository.create('Second')
    expect(await repository.addInstrument(first.id, binance)).toBe(true)
    expect(await repository.addInstrument(first.id, binance)).toBe(false)
    expect(await repository.addInstrument(first.id, okx)).toBe(true)
    expect(await repository.addInstrument(second.id, binance)).toBe(true)
    expect((await repository.list())[0]?.instruments).toEqual([binance, okx])

    expect(await repository.removeInstrument(first.id, binance)).toBe(true)
    const categories = await repository.list()
    expect(categories[0]?.instruments).toEqual([okx])
    expect(categories[1]?.instruments).toEqual([binance])
  })

  it('reorders category memberships and preserves an empty category', async () => {
    const category = await repository.create('Order')
    await repository.addInstrument(category.id, binance)
    await repository.addInstrument(category.id, eth)
    expect(await repository.moveInstrument(category.id, eth, -1)).toBe(true)
    expect((await repository.list())[0]?.instruments).toEqual([eth, binance])
    expect(await repository.moveInstrument(category.id, eth, -1)).toBe(false)
    await repository.removeInstrument(category.id, eth)
    await repository.removeInstrument(category.id, binance)
    expect((await repository.list())[0]?.instruments).toEqual([])
  })

  it('rejects blank category names', async () => {
    await expect(repository.create('   ')).rejects.toThrow('Enter a category name.')
  })
})
