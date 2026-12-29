import { marketKey, type MarketId } from '@finchart/domain'
import { FinChartDatabase, localDatabase, type CategoryRecord } from './localDatabase'

export class CategoryRepository {
  constructor(private readonly database: FinChartDatabase = localDatabase) {}

  list(): Promise<CategoryRecord[]> {
    return this.database.categories.orderBy('position').toArray()
  }

  async create(name: string): Promise<CategoryRecord> {
    const normalizedName = name.trim()
    if (!normalizedName) throw new Error('Enter a category name.')
    const categories = await this.list()
    const category: CategoryRecord = {
      id: crypto.randomUUID(),
      name: normalizedName,
      position: categories.length === 0 ? 0 : categories[categories.length - 1]!.position + 1,
      instruments: [],
      updatedAt: Date.now(),
    }
    await this.database.categories.add(category)
    return category
  }

  async rename(id: string, name: string): Promise<boolean> {
    const normalizedName = name.trim()
    if (!normalizedName) throw new Error('Enter a category name.')
    return this.update(id, (category) => ({ ...category, name: normalizedName }))
  }

  async remove(id: string): Promise<boolean> {
    const category = await this.database.categories.get(id)
    if (!category) return false
    await this.database.categories.delete(id)
    const categories = await this.list()
    await this.database.categories.bulkPut(categories.map((item, position) => ({ ...item, position })))
    return true
  }

  async moveCategory(id: string, direction: -1 | 1): Promise<boolean> {
    const categories = await this.list()
    const index = categories.findIndex((category) => category.id === id)
    const targetIndex = index + direction
    if (index < 0 || targetIndex < 0 || targetIndex >= categories.length) return false
    const moved = categories[index]!
    const displaced = categories[targetIndex]!
    await this.database.transaction('rw', this.database.categories, async () => {
      await this.database.categories.update(moved.id, { position: displaced.position })
      await this.database.categories.update(displaced.id, { position: moved.position })
    })
    return true
  }

  async addInstrument(categoryId: string, market: MarketId): Promise<boolean> {
    return this.update(categoryId, (category) => {
      if (category.instruments.some((item) => marketKey(item) === marketKey(market))) return category
      return { ...category, instruments: [...category.instruments, { ...market }] }
    }, true)
  }

  async removeInstrument(categoryId: string, market: MarketId): Promise<boolean> {
    return this.update(categoryId, (category) => ({
      ...category,
      instruments: category.instruments.filter((item) => marketKey(item) !== marketKey(market)),
    }))
  }

  async moveInstrument(categoryId: string, market: MarketId, direction: -1 | 1): Promise<boolean> {
    const category = await this.database.categories.get(categoryId)
    if (!category) return false
    const index = category.instruments.findIndex((item) => marketKey(item) === marketKey(market))
    const targetIndex = index + direction
    if (index < 0 || targetIndex < 0 || targetIndex >= category.instruments.length) return false
    const instruments = [...category.instruments]
    ;[instruments[index], instruments[targetIndex]] = [instruments[targetIndex]!, instruments[index]!]
    return this.update(categoryId, (current) => ({ ...current, instruments }))
  }

  private async update(id: string, transform: (category: CategoryRecord) => CategoryRecord, reportDuplicate = false): Promise<boolean> {
    const category = await this.database.categories.get(id)
    if (!category) return false
    const updated = transform(category)
    if (updated === category) return false
    if (reportDuplicate && updated.instruments.length === category.instruments.length) return false
    updated.updatedAt = Date.now()
    await this.database.categories.put(updated)
    return true
  }
}
