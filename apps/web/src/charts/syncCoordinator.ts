export type TimeRange = {
  from: number
  to: number
}

export type SyncEvent =
  | { type: 'range'; sourceId: string; transactionId: number; range: TimeRange }
  | { type: 'crosshair'; sourceId: string; transactionId: number; timestamp: number | null }

export type SyncListener = (event: SyncEvent) => void

export class SyncCoordinator {
  private readonly listeners = new Map<string, SyncListener>()
  private readonly applyingTo = new Set<string>()
  private nextTransactionId = 1

  subscribe(chartId: string, listener: SyncListener): () => void {
    this.listeners.set(chartId, listener)
    return () => {
      if (this.listeners.get(chartId) === listener) this.listeners.delete(chartId)
    }
  }

  publishRange(sourceId: string, range: TimeRange): void {
    this.publish({ type: 'range', sourceId, transactionId: this.nextTransactionId++, range })
  }

  publishCrosshair(sourceId: string, timestamp: number | null): void {
    this.publish({ type: 'crosshair', sourceId, transactionId: this.nextTransactionId++, timestamp })
  }

  isApplyingSynchronizedUpdate(chartId: string): boolean {
    return this.applyingTo.has(chartId)
  }

  private publish(event: SyncEvent): void {
    if (this.applyingTo.has(event.sourceId)) return

    for (const [targetId, listener] of this.listeners) {
      if (targetId === event.sourceId) continue

      this.applyingTo.add(targetId)
      try {
        listener(event)
      } finally {
        this.applyingTo.delete(targetId)
      }
    }
  }
}
