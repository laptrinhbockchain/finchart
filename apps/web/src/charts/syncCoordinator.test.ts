import { describe, expect, it } from 'vitest'
import { SyncCoordinator, type SyncEvent } from './syncCoordinator'

const chartIds = ['chart-1', 'chart-2', 'chart-3', 'chart-4']

describe('SyncCoordinator', () => {
  it('sends absolute range and crosshair events to every other chart', () => {
    const coordinator = new SyncCoordinator()

    for (const chartId of chartIds) {
      const received: SyncEvent[] = []
      coordinator.subscribe(chartId, (event) => received.push(event))

      for (const sourceId of chartIds) {
        coordinator.publishRange(sourceId, { from: 100, to: 200 })
        coordinator.publishCrosshair(sourceId, 150)
        expect(received.filter((event) => event.sourceId === sourceId)).toHaveLength(sourceId === chartId ? 0 : 2)
        received.length = 0
      }
    }
  })

  it('suppresses synchronous callbacks caused by applying a synchronized update', () => {
    const coordinator = new SyncCoordinator()
    const updates: SyncEvent[] = []

    coordinator.subscribe('chart-1', () => undefined)
    coordinator.subscribe('chart-2', (event) => {
      updates.push(event)
      expect(coordinator.isApplyingSynchronizedUpdate('chart-2')).toBe(true)
      coordinator.publishRange('chart-2', { from: 10, to: 20 })
    })

    coordinator.publishRange('chart-1', { from: 10, to: 20 })

    expect(updates).toHaveLength(1)
    expect(coordinator.isApplyingSynchronizedUpdate('chart-2')).toBe(false)
  })

  it('stops notifying a chart after unsubscribe', () => {
    const coordinator = new SyncCoordinator()
    const received: SyncEvent[] = []
    const unsubscribe = coordinator.subscribe('chart-2', (event) => received.push(event))
    unsubscribe()

    coordinator.publishRange('chart-1', { from: 1, to: 2 })

    expect(received).toHaveLength(0)
  })
})
