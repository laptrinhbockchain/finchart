import { marketKey, type MarketId } from '@finchart/domain'
import { DrawingHistory, type ChartDrawing } from './drawingModel'
import type { DrawingCollectionRecord } from '../storage/localDatabase'

type Subscriber = { marketKey: string; chartId: string; callback: () => void }

export class DrawingWorkspace {
  private localHistories = new Map<string, DrawingHistory>()
  private subscribers = new Set<Subscriber>()
  private changeListeners = new Set<() => void>()

  subscribeChanges(callback: () => void): () => void {
    this.changeListeners.add(callback)
    return () => this.changeListeners.delete(callback)
  }

  exportCollections(): DrawingCollectionRecord[] {
    const records: DrawingCollectionRecord[] = []
    for (const [key, history] of this.localHistories) {
      if (history.drawings.length === 0) continue
      const [marketKeyValue, chartId] = JSON.parse(key) as [string, string]
      const [venue, marketType, symbol] = JSON.parse(marketKeyValue) as [MarketId['venue'], MarketId['marketType'], string]
      const market: MarketId = { venue, marketType, symbol }
      records.push({ id: JSON.stringify([marketKeyValue, 'local', chartId]), schemaVersion: 1, market, scope: 'local', chartId, drawings: [...history.drawings], updatedAt: Date.now() })
    }
    return records
  }

  restoreCollections(records: readonly DrawingCollectionRecord[]): void {
    this.localHistories.clear()
    for (const record of records) {
      if (record.schemaVersion !== 1) continue
      const key = marketKey(record.market)
      if (record.scope === 'shared') {
        const history = new DrawingHistory()
        if (history.restore(record.drawings)) this.localHistories.set(JSON.stringify([key, 'chart-1']), history)
      } else if (record.chartId) {
        const history = new DrawingHistory()
        if (history.restore(record.drawings)) this.localHistories.set(JSON.stringify([key, record.chartId]), history)
      }
    }
    for (const listener of this.changeListeners) listener()
  }

  restoreMarketCollections(market: MarketId, records: readonly DrawingCollectionRecord[]): void {
    const key = marketKey(market)
    const others = this.exportCollections().filter((record) => marketKey(record.market) !== key)
    this.restoreCollections([...others, ...records.filter((record) => marketKey(record.market) === key)])
    this.notify(key)
  }

  isSharingEnabled(market: MarketId): boolean {
    void market
    return false
  }

  setSharingEnabled(market: MarketId, enabled: boolean): void {
    void market
    void enabled
  }

  getDrawings(market: MarketId, chartId: string): readonly ChartDrawing[] {
    return this.history(market, chartId).drawings
  }

  canUndo(market: MarketId, chartId: string): boolean {
    return this.history(market, chartId).canUndo
  }

  add(market: MarketId, chartId: string, drawing: ChartDrawing): boolean {
    return this.mutate(market, chartId, (history) => history.add(drawing))
  }

  update(market: MarketId, chartId: string, id: string, patch: Parameters<DrawingHistory['update']>[1]): boolean {
    return this.mutate(market, chartId, (history) => history.update(id, patch))
  }

  updateAnchor(market: MarketId, chartId: string, id: string, index: number, anchor: ChartDrawing['anchors'][number]): boolean {
    return this.mutate(market, chartId, (history) => history.updateAnchor(id, index, anchor))
  }

  remove(market: MarketId, chartId: string, id: string): boolean {
    return this.mutate(market, chartId, (history) => history.remove(id))
  }

  undo(market: MarketId, chartId: string): boolean {
    return this.mutate(market, chartId, (history) => history.undo())
  }

  subscribe(market: MarketId, chartId: string, callback: () => void): () => void {
    const subscriber = { marketKey: marketKey(market), chartId, callback }
    this.subscribers.add(subscriber)
    return () => this.subscribers.delete(subscriber)
  }

  private mutate(market: MarketId, chartId: string, operation: (history: DrawingHistory) => boolean): boolean {
    if (!operation(this.history(market, chartId))) return false
    const key = marketKey(market)
    this.notify(key, chartId)
    return true
  }

  private history(market: MarketId, chartId: string): DrawingHistory {
    const key = marketKey(market)
    const histories = this.localHistories
    const historyKey = JSON.stringify([key, chartId])
    let history = histories.get(historyKey)
    if (!history) {
      history = new DrawingHistory()
      histories.set(historyKey, history)
    }
    return history
  }

  private notify(key: string, chartId?: string): void {
    for (const subscriber of this.subscribers) {
      if (subscriber.marketKey === key && (chartId === undefined || subscriber.chartId === chartId)) subscriber.callback()
    }
    for (const listener of this.changeListeners) listener()
  }
}
