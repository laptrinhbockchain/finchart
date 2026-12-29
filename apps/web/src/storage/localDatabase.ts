import Dexie, { type Table } from 'dexie'
import type { MarketId } from '@finchart/domain'

export type CategoryRecord = {
  id: string
  name: string
  position: number
  instruments: MarketId[]
  updatedAt: number
}

export class FinChartDatabase extends Dexie {
  categories!: Table<CategoryRecord, string>

  constructor(name = 'finchart-local') {
    super(name)
    this.version(1).stores({ categories: 'id, position' })
  }
}

export const localDatabase = new FinChartDatabase()
