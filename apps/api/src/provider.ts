import type {
  Candle,
  HistoryRequest,
  MarketId,
  MarketInstrument,
  MarketSourceStatus,
  Timeframe,
} from '@finchart/domain'
import { MarketDataError, marketKey } from '@finchart/domain'

export type MarketDataProvider = {
  id: string
  listMarkets(): MarketInstrument[]
  getHistory(request: HistoryRequest, signal: AbortSignal): Promise<Candle[]>
  subscribe(
    request: HistoryRequest,
    onCandle: (candle: Candle) => void,
    onError: (error: unknown) => void,
    signal: AbortSignal,
  ): Promise<() => void | Promise<void>>
  close?(): void | Promise<void>
  onRateLimit?(market: MarketId, retryAfterMs?: number): void
  onReconnect?(market: MarketId, timeframe: Timeframe): Promise<void>
  backfill?(request: HistoryRequest, from: number, to: number, signal: AbortSignal): Promise<Candle[]>
  getStatus?(): MarketSourceStatus
}

type RegisteredMarket = {
  provider: MarketDataProvider
  instrument: MarketInstrument
}

export class ProviderRegistry {
  private readonly markets = new Map<string, RegisteredMarket>()
  private readonly providers: MarketDataProvider[] = []

  register(provider: MarketDataProvider): void {
    for (const instrument of provider.listMarkets()) {
      const key = marketKey(instrument.id)
      if (this.markets.has(key)) {
        throw new Error(`Duplicate market registration: ${provider.id}`)
      }
      this.markets.set(key, { provider, instrument })
    }
    this.providers.push(provider)
  }

  listMarkets(filters: { venue?: string; marketType?: string; query?: string }): MarketInstrument[] {
    const query = filters.query?.toLocaleLowerCase()
    return [...this.markets.values()]
      .map(({ instrument }) => instrument)
      .filter(({ id, displayName }) =>
        (!filters.venue || id.venue === filters.venue)
        && (!filters.marketType || id.marketType === filters.marketType)
        && (!query || `${id.symbol} ${displayName}`.toLocaleLowerCase().includes(query)))
  }

  listSources(): MarketSourceStatus[] {
    return this.providers.map((provider) => provider.getStatus?.() ?? {
      venue: provider.id,
      marketType: 'spot',
      status: 'available',
    })
  }

  resolve(market: MarketId, timeframe: Timeframe, capability: 'history' | 'streaming'): RegisteredMarket {
    const registered = this.markets.get(marketKey(market))
    if (!registered) {
      throw new MarketDataError('market_not_found', 'Market was not found.', 404)
    }
    if (!registered.instrument.capabilities[capability]) {
      throw new MarketDataError('invalid_request', 'The provider does not support this operation.', 400)
    }
    if (!registered.instrument.capabilities.timeframes.includes(timeframe)) {
      throw new MarketDataError('unsupported_timeframe', 'Timeframe is not supported by this provider.', 400)
    }
    return registered
  }

  async close(): Promise<void> {
    await Promise.all(this.providers.map((provider) => provider.close?.()))
  }
}

type StreamEntry = {
  key: string
  provider: MarketDataProvider
  request: HistoryRequest
  controller: AbortController
  listeners: Map<string, { onCandle: (candle: Candle) => void; onError: (error: unknown) => void }>
  closed: boolean
  upstreamReleased: boolean
  ready: Promise<void>
  cancel?: () => void | Promise<void>
}

export class SubscriptionBroker {
  private readonly entries = new Map<string, StreamEntry>()

  constructor(private readonly registry: ProviderRegistry) {}

  async subscribe(
    id: string,
    request: HistoryRequest,
    onCandle: (candle: Candle) => void,
    onError: (error: unknown) => void,
  ): Promise<() => Promise<void>> {
    const { provider } = this.registry.resolve(request.market, request.timeframe, 'streaming')
    const key = `${marketKey(request.market)}:${request.timeframe}`
    let entry = this.entries.get(key)
    if (!entry) {
      entry = {
        key,
        provider,
        request,
        controller: new AbortController(),
        listeners: new Map(),
        closed: false,
        upstreamReleased: false,
        ready: Promise.resolve(),
      }
      this.entries.set(key, entry)
      const current = entry
      current.ready = provider.subscribe(
        request,
        (candle) => {
          if (current.closed) return
          if (!Number.isFinite(candle?.time) || !Number.isFinite(candle?.open) || !Number.isFinite(candle?.high)
            || !Number.isFinite(candle?.low) || !Number.isFinite(candle?.close) || !Number.isFinite(candle?.volume)
            || candle.volume < 0 || candle.high < Math.max(candle.open, candle.close, candle.low)
            || candle.low > Math.min(candle.open, candle.close) || typeof candle.isClosed !== 'boolean') {
            for (const listener of current.listeners.values()) listener.onError(new MarketDataError('provider_error', '', 502))
            return
          }
          for (const listener of current.listeners.values()) listener.onCandle(candle)
        },
        (error) => {
          if (!current.closed) for (const listener of current.listeners.values()) listener.onError(error)
        },
        current.controller.signal,
      ).then(async (cancel) => {
        current.cancel = cancel
        if (current.closed) await this.release(current)
      }).catch((error: unknown) => {
        current.closed = true
        if (this.entries.get(key) === current) this.entries.delete(key)
        throw error
      })
    }

    if (entry.listeners.has(id)) {
      throw new MarketDataError('invalid_request', 'Subscription identifier is already in use.', 400)
    }
    const current = entry
    current.listeners.set(id, { onCandle, onError })
    try {
      await current.ready
    } catch (error) {
      current.listeners.delete(id)
      throw error
    }
    return async () => this.remove(current, id)
  }

  async close(): Promise<void> {
    await Promise.all([...this.entries.values()].map(async (entry) => {
      entry.closed = true
      entry.controller.abort()
      entry.listeners.clear()
      try {
        await entry.ready
      } catch {
        return
      }
      await this.release(entry)
    }))
    this.entries.clear()
  }

  private async remove(entry: StreamEntry, id: string): Promise<void> {
    entry.listeners.delete(id)
    if (entry.listeners.size > 0 || entry.closed) return
    entry.closed = true
    this.entries.delete(entry.key)
    entry.controller.abort()
    try {
      await entry.ready
    } catch {
      return
    }
    await this.release(entry)
  }

  private async release(entry: StreamEntry): Promise<void> {
    if (entry.upstreamReleased) return
    entry.upstreamReleased = true
    await entry.cancel?.()
  }
}
