import { marketKey, type MarketId } from '@finchart/domain'
import { DrawingHistory, type ChartDrawing } from './drawingModel'

type Subscriber = { marketKey: string; chartId: string; callback: () => void }

export class DrawingWorkspace {
  private sharedHistories = new Map<string, DrawingHistory>()
  private localHistories = new Map<string, DrawingHistory>()
  private sharingByMarket = new Map<string, boolean>()
  private subscribers = new Set<Subscriber>()

  isSharingEnabled(market: MarketId): boolean {
    return this.sharingByMarket.get(marketKey(market)) ?? true
  }

  setSharingEnabled(market: MarketId, enabled: boolean): void {
    const key = marketKey(market)
    if (this.isSharingEnabled(market) === enabled) return
    this.sharingByMarket.set(key, enabled)
    this.notify(key)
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
    if (this.isSharingEnabled(market)) this.notify(key)
    else this.notify(key, chartId)
    return true
  }

  private history(market: MarketId, chartId: string): DrawingHistory {
    const key = marketKey(market)
    const histories = this.isSharingEnabled(market) ? this.sharedHistories : this.localHistories
    const historyKey = this.isSharingEnabled(market) ? key : JSON.stringify([key, chartId])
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
  }
}
