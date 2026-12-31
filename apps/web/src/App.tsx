import { useEffect, useMemo, useRef, useState } from 'react'
import { marketKey, type Candle, type MarketId, type MarketInstrument, type MarketSourceStatus, type Timeframe } from '@finchart/domain'
import { CategoryManager } from './categories/CategoryManager'
import { WatchlistPanel } from './categories/WatchlistPanel'
import { SymbolPicker, type SymbolOption } from './categories/SymbolPicker'
import { ChartPanel } from './charts/ChartPanel'
import { DrawingToolbar, type DrawingTool } from './charts/DrawingToolbar'
import { DrawingWorkspace } from './charts/drawingWorkspace'
import { SyncCoordinator } from './charts/syncCoordinator'
import { TIMEFRAMES } from './charts/timeframes'
import { PresetRepository } from './storage/presetRepository'
import { localDatabase, type CategoryRecord, type PriceDisplay, type VisibleRange, type WorkspaceConfig } from './storage/localDatabase'
import { CategoryRepository } from './storage/categoryRepository'
import { INITIAL_VISIBLE_RANGE } from './charts/fixtures'
import { type IndicatorInstance } from './charts/indicatorAdapter'
import { binanceCandleCache, loadBinanceHistory } from './storage/binanceCandleCache'
import { historyEdgesForRange, HistoryPager, isHistoryPageCurrent, mergeHistoryPage, type HistoryEdge } from './storage/historyPagination'

type ChartSlot = { id: string; timeframe: Timeframe; indicators: IndicatorInstance[]; priceDisplay?: PriceDisplay }
type Source = 'sample' | 'binance' | 'okx' | 'bybit' | 'ssi-equity'
type StreamCandle = { type: 'candle'; subscriptionId: string; timeframe: Timeframe; candle: Candle }
type StreamError = { type: 'error'; error?: { message?: string } }

const INITIAL_CHARTS: ChartSlot[] = [
  { id: 'chart-1', timeframe: '15m', indicators: [] },
  { id: 'chart-2', timeframe: '1h', indicators: [] },
  { id: 'chart-3', timeframe: '4h', indicators: [] },
  { id: 'chart-4', timeframe: '1D', indicators: [] },
]

const API_BASE_URL = 'http://127.0.0.1:3001'
const EQUITY_TIMEFRAMES: Timeframe[] = ['1D', '3D', '1W', '1M']
const LAST_CATEGORY_KEY = 'finchart:last-category'
const LAST_WATCHLIST_KEY = 'finchart:last-watchlist'
const DEFAULT_CATEGORY = 'source:binance'
const SOURCE_CATEGORIES: { value: string; label: string; source: Source }[] = [
  { value: 'source:binance', label: 'Binance Spot', source: 'binance' },
  { value: 'source:okx', label: 'OKX Spot', source: 'okx' },
  { value: 'source:bybit', label: 'Bybit Spot', source: 'bybit' },
  { value: 'source:ssi-equity', label: 'Vietnam Equities (SSI)', source: 'ssi-equity' },
  { value: 'source:sample', label: 'Sample data', source: 'sample' },
]

function readLastCategory(): string {
  try { return localStorage.getItem(LAST_CATEGORY_KEY) || DEFAULT_CATEGORY } catch { return DEFAULT_CATEGORY }
}

function sourceForCategory(value: string): Source | undefined {
  return SOURCE_CATEGORIES.find((category) => category.value === value)?.source
}

function readLastWatchlist(): string {
  try { return localStorage.getItem(LAST_WATCHLIST_KEY) ?? '' } catch { return '' }
}

function idForMarket(market: MarketInstrument): string {
  return `${market.id.venue}:${market.id.marketType}:${market.id.symbol}`
}

function parseError(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') return undefined
  const error = (value as { error?: { message?: unknown } }).error
  return typeof error?.message === 'string' ? error.message : undefined
}

async function fetchMarketHistory(market: MarketId, timeframe: Timeframe, limit: number, from: number | undefined, signal: AbortSignal, to?: number): Promise<Candle[]> {
  const params = new URLSearchParams({
    venue: market.venue,
    marketType: market.marketType,
    symbol: market.symbol,
    timeframe,
    limit: String(limit),
  })
  if (from !== undefined) params.set('from', String(from))
  if (to !== undefined) params.set('to', String(to))
  const response = await fetch(`${API_BASE_URL}/api/history?${params}`, { signal })
  const payload = await response.json() as unknown
  if (!response.ok) throw new Error(parseError(payload) ?? 'Market history is unavailable.')
  return payload as Candle[]
}

function App() {
  const [charts, setCharts] = useState(INITIAL_CHARTS)
  const [workspaceReady, setWorkspaceReady] = useState(false)
  const [managementOpen, setManagementOpen] = useState(false)
  const [categories, setCategories] = useState<CategoryRecord[]>([])
  const [categoriesReady, setCategoriesReady] = useState(false)
  const [categorySelection, setCategorySelection] = useState(readLastCategory)
  const [selectedWatchlistId, setSelectedWatchlistId] = useState(readLastWatchlist)
  const [watchlistVisible, setWatchlistVisible] = useState(true)
  const [rangeRestore, setRangeRestore] = useState<{ range: VisibleRange } | null>(null)
  const [rangeRevision, setRangeRevision] = useState(0)
  const currentRange = useRef<VisibleRange | null>(INITIAL_VISIBLE_RANGE)
  const rangeTimer = useRef<number | undefined>(undefined)
  const [coordinator] = useState(() => new SyncCoordinator())
  const [drawingWorkspace] = useState(() => new DrawingWorkspace())
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('select')
  const [selectedIndicator, setSelectedIndicator] = useState<{ chartId: string; indicatorId: string } | null>(null)
  const [drawingRevision, setDrawingRevision] = useState(0)
  const [source, setSource] = useState<Source>('sample')
  const [markets, setMarkets] = useState<MarketInstrument[]>([])
  const [selectedMarketId, setSelectedMarketId] = useState('')
  const [marketsLoaded, setMarketsLoaded] = useState(false)
  const [liveCandles, setLiveCandles] = useState<Partial<Record<Timeframe, Candle[]>>>({})
  const historyPager = useRef(new HistoryPager())
  const historyPageControllers = useRef(new Set<AbortController>())
  const activeMarketKey = useRef('')
  const [sourceStatus, setSourceStatus] = useState<MarketSourceStatus>({
    venue: 'sample',
    marketType: 'spot',
    status: 'available',
    message: 'Deterministic sample data',
  })
  const nextChartId = useRef(5)
  const pendingCategoryMarket = useRef<MarketId | null>(null)
  const presetRepository = useMemo(() => new PresetRepository(), [])
  const categoryRepository = useMemo(() => new CategoryRepository(), [])
  const activeTimeframes = useMemo(() => [...new Set(charts.map((chart) => chart.timeframe))], [charts])
  const activeTimeframesRef = useRef<Set<Timeframe>>(new Set(activeTimeframes))
  activeTimeframesRef.current = new Set(activeTimeframes)
  const activeTimeframeKey = activeTimeframes.join(',')
  const selectedMarket = markets.find((market) => idForMarket(market) === selectedMarketId)
  activeMarketKey.current = selectedMarket ? marketKey(selectedMarket.id) : ''
  const selectedVenue = source === 'okx' ? 'okx' : source === 'bybit' ? 'bybit' : source === 'ssi-equity' ? 'ssi' : 'binance'
  const selectedMarketType = source === 'ssi-equity' ? 'equity' : 'spot'
  useEffect(() => () => {
    for (const controller of historyPageControllers.current) controller.abort()
    historyPageControllers.current.clear()
  }, [activeTimeframeKey, selectedMarketId, source])
  const selectedSourceLabel = source === 'okx' ? 'OKX Spot' : source === 'bybit' ? 'Bybit Spot' : source === 'ssi-equity' ? 'Vietnam Equities (SSI)' : 'Binance Spot'
  const marketId = useMemo<MarketId>(() => {
    if (selectedMarket?.id.venue === selectedVenue && selectedMarket.id.marketType === selectedMarketType) return selectedMarket.id
    return {
      venue: source === 'sample' ? 'sample' : selectedVenue,
      marketType: source === 'sample' ? 'spot' : selectedMarketType,
      symbol: source === 'sample' ? 'BTC/USDT' : selectedMarketId.split(':').slice(2).join(':') || (selectedVenue === 'okx' ? 'BTC-USDT' : 'BTCUSDT'),
    }
  }, [selectedMarket, selectedMarketId, selectedMarketType, selectedVenue, source])

  useEffect(() => {
    let active = true
    const restoreStoredWorkspace = async (replaceWithoutSession = false) => {
      const [session, drawingCollections] = await Promise.all([
        presetRepository.loadSession(), localDatabase.drawings.toArray(),
      ])
      if (!active) return
      drawingWorkspace.restoreCollections(drawingCollections)
      if (session) {
        const restoredSource: Source = session.market.venue === 'sample' ? 'sample' : session.market.venue === 'okx' ? 'okx' : session.market.venue === 'bybit' ? 'bybit' : session.market.venue === 'ssi' ? 'ssi-equity' : 'binance'
        setSource(restoredSource)
        setCharts(session.charts)
        if (session.schemaVersion === 2) {
          drawingWorkspace.restoreMarketCollections(session.market, session.drawingSnapshots ?? [])
          currentRange.current = session.visibleRange ?? null
          setRangeRestore({ range: session.visibleRange ?? INITIAL_VISIBLE_RANGE })
        }
        if (restoredSource === 'sample') setSelectedMarketId('')
        else {
          pendingCategoryMarket.current = session.market
          setSelectedMarketId(`${session.market.venue}:${session.market.marketType}:${session.market.symbol}`)
        }
        nextChartId.current = Math.max(5, ...session.charts.map((chart) => Number(chart.id.replace('chart-', '')) + 1))
      } else if (replaceWithoutSession) {
        setSource('sample')
        setSelectedMarketId('')
        setCharts(INITIAL_CHARTS)
      }
      setWorkspaceReady(true)
    }
    void restoreStoredWorkspace()
    const onImported = (event: Event) => {
      const detail = (event as CustomEvent<{ mode?: string; hasSession?: boolean }>).detail
      void restoreStoredWorkspace(detail?.mode === 'replace' && !detail.hasSession)
    }
    window.addEventListener('finchart-storage-imported', onImported)
    return () => { active = false; window.removeEventListener('finchart-storage-imported', onImported) }
  }, [drawingWorkspace, presetRepository])

  useEffect(() => {
    const refresh = () => { void categoryRepository.list().then((items) => {
      setCategories(items)
      setCategoriesReady(true)
      setCategorySelection((selection) => sourceForCategory(selection) ? selection : DEFAULT_CATEGORY)
      setSelectedWatchlistId((id) => items.some((item) => item.id === id) ? id : items[0]?.id ?? '')
    }) }
    refresh()
    window.addEventListener('finchart-storage-imported', refresh)
    return () => window.removeEventListener('finchart-storage-imported', refresh)
  }, [categoryRepository, managementOpen])

  useEffect(() => {
    if (!categoriesReady || !workspaceReady) return
    try { localStorage.setItem(LAST_CATEGORY_KEY, categorySelection) } catch { /* Browser storage can be unavailable. */ }
    try { localStorage.setItem(LAST_WATCHLIST_KEY, selectedWatchlistId) } catch { /* Browser storage can be unavailable. */ }
    const categorySource = sourceForCategory(categorySelection)
    if (categorySource) {
      setSource(categorySource)
    }
  }, [categoriesReady, categorySelection, selectedWatchlistId, workspaceReady])

  useEffect(() => () => window.clearTimeout(rangeTimer.current), [])

  useEffect(() => {
    if (!workspaceReady) return
    const config = currentConfig()
    const timeout = window.setTimeout(() => {
      const collections = drawingWorkspace.exportCollections()
      void Promise.all([presetRepository.saveSession(config), localDatabase.drawings.bulkPut(collections)])
        .catch((error: unknown) => console.error('Could not save the working session locally.', error))
    }, 400)
    return () => window.clearTimeout(timeout)
  }, [charts, drawingRevision, drawingWorkspace, marketId, presetRepository, workspaceReady, rangeRevision])

  useEffect(() => drawingWorkspace.subscribeChanges(() => setDrawingRevision((revision) => revision + 1)), [drawingWorkspace])

  useEffect(() => {
    if (source === 'sample') {
      setMarketsLoaded(false)
      setMarkets([])
      setSelectedMarketId('')
      setLiveCandles({})
      setSourceStatus({ venue: 'sample', marketType: 'spot', status: 'available', message: 'Deterministic sample data' })
      return
    }

    const controller = new AbortController()
    setMarketsLoaded(false)
    setMarkets([])
    setSelectedMarketId('')
    setLiveCandles({})
    setSourceStatus({ venue: selectedVenue, marketType: selectedMarketType, status: 'connecting', message: `Loading ${selectedSourceLabel} instruments.` })

    void (async () => {
      try {
        const [statusResponse, marketsResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/status`, { signal: controller.signal }),
          fetch(`${API_BASE_URL}/api/markets?venue=${selectedVenue}&marketType=${selectedMarketType}`, { signal: controller.signal }),
        ])
        if (!statusResponse.ok || !marketsResponse.ok) throw new Error('Local market data service is unavailable.')
        const sourceStatuses = await statusResponse.json() as MarketSourceStatus[]
        const instruments = await marketsResponse.json() as MarketInstrument[]
        if (controller.signal.aborted) return
        const status = sourceStatuses.find((item) => item.venue === selectedVenue && item.marketType === selectedMarketType)
          ?? { venue: selectedVenue, marketType: selectedMarketType, status: 'error' as const, message: `${selectedSourceLabel} status is unavailable.` }
        setSourceStatus(status)
        setMarkets(instruments)
        if (status.status === 'error' || status.status === 'blocked') return
        const requestedMarket = pendingCategoryMarket.current
        const requestedMatch = requestedMarket && requestedMarket.venue === selectedVenue && requestedMarket.marketType === selectedMarketType
          ? instruments.find((item) => marketKey(item.id) === marketKey(requestedMarket))
          : undefined
        const requestedTarget = requestedMarket?.venue === selectedVenue && requestedMarket.marketType === selectedMarketType ? requestedMarket : null
        const initialMarket = requestedTarget ? requestedMatch : instruments.find((item) => item.id.symbol === (selectedVenue === 'okx' ? 'BTC-USDT' : 'BTCUSDT')) ?? instruments[0]
        if (initialMarket) setSelectedMarketId(idForMarket(initialMarket))
        if (requestedMatch) pendingCategoryMarket.current = null
        else if (requestedTarget) {
          pendingCategoryMarket.current = null
          setSourceStatus({ ...status, status: 'error', message: `${requestedTarget.symbol} is not available in the ${selectedSourceLabel} catalog.` })
        }
        setMarketsLoaded(true)
        if (instruments.length === 0) {
          setSourceStatus({ ...status, status: 'error', message: status.message ?? `No ${selectedSourceLabel} instruments are available.` })
        }
      } catch (error) {
        if (controller.signal.aborted) return
        setSourceStatus({
          venue: selectedVenue,
          marketType: selectedMarketType,
          status: 'error',
          message: error instanceof Error ? error.message : `Local ${selectedSourceLabel} market data service is unavailable.`,
        })
      }
    })()

    return () => controller.abort()
  }, [selectedMarketType, selectedSourceLabel, selectedVenue, source])

  useEffect(() => {
    if (source === 'sample' || !marketsLoaded || !selectedMarket) return
    const controller = new AbortController()
    setLiveCandles({})
    setSourceStatus((current) => ({ ...current, status: 'connecting', message: `Loading ${selectedSourceLabel} ${selectedMarket.displayName} history.` }))

    void (async () => {
      const historyResults = await Promise.allSettled(activeTimeframes.map(async (timeframe) => {
        const fetchHistory = async (limit: number, from?: number) => {
          const params = new URLSearchParams({
            venue: selectedMarket.id.venue,
            marketType: selectedMarket.id.marketType,
            symbol: selectedMarket.id.symbol,
            timeframe,
            limit: String(limit),
          })
          if (from !== undefined) params.set('from', String(from))
          const response = await fetch(`${API_BASE_URL}/api/history?${params}`, { signal: controller.signal })
          const payload = await response.json() as unknown
          if (!response.ok) throw new Error(parseError(payload) ?? `${selectedSourceLabel} history is unavailable.`)
          return payload as Candle[]
        }
        if (selectedMarket.id.venue === 'binance') {
          const result = await loadBinanceHistory(selectedMarket.id, timeframe, fetchHistory, controller.signal, (cached) => {
            if (!controller.signal.aborted) setLiveCandles((current) => ({ ...current, [timeframe]: cached }))
          })
          return { timeframe, ...result }
        }
        return { timeframe, candles: await fetchHistory(500), stale: false }
      }))
      if (controller.signal.aborted) return
      const candles: Partial<Record<Timeframe, Candle[]>> = {}
      let historyError: string | undefined
      let usingCache = false
      for (const result of historyResults) {
        if (result.status === 'fulfilled') {
          candles[result.value.timeframe] = result.value.candles
          usingCache ||= result.value.stale
        }
        else historyError ??= result.reason instanceof Error ? result.reason.message : `${selectedSourceLabel} history is unavailable.`
      }
      setLiveCandles(candles)
      if (usingCache) {
        setSourceStatus({ venue: selectedVenue, marketType: selectedMarketType, status: 'degraded', message: 'Showing cached Binance candles; refresh failed.' })
        return
      }
      if (historyError) {
        setSourceStatus({ venue: selectedVenue, marketType: selectedMarketType, status: 'error', message: historyError })
        return
      }

      if (selectedMarketType === 'equity') {
        const latestTime = Math.max(...Object.values(candles).flatMap((series) => (series ?? []).map((candle) => candle.time)))
        let currentStatus = sourceStatus
        try {
          const response = await fetch(`${API_BASE_URL}/api/status`, { signal: controller.signal })
          if (response.ok) {
            const statuses = await response.json() as MarketSourceStatus[]
            currentStatus = statuses.find((item) => item.venue === selectedVenue && item.marketType === 'equity') ?? currentStatus
          }
        } catch {
          if (controller.signal.aborted) return
        }
        const updatedAt = currentStatus.updatedAt ?? (Number.isFinite(latestTime) ? latestTime : undefined)
        setSourceStatus({
          ...currentStatus,
          status: currentStatus.status === 'connecting' ? 'available' : currentStatus.status,
          updatedAt,
          message: `${currentStatus.message ?? 'SSI daily data'}${updatedAt ? ` Updated through ${new Date((updatedAt + 7 * 3600) * 1000).toISOString().slice(0, 10)} ICT.` : ''}`,
        })
        return
      }

      const socket = new WebSocket(`${API_BASE_URL.replace(/^http/, 'ws')}/api/stream`)
      let closedByCleanup = false
      socket.onopen = () => {
        for (const timeframe of activeTimeframes) {
          socket.send(JSON.stringify({
            type: 'subscribe',
            subscriptionId: `workspace-${timeframe}`,
            market: selectedMarket.id,
            timeframe,
          }))
        }
        setSourceStatus({ venue: selectedVenue, marketType: selectedMarketType, status: 'available', message: `${selectedSourceLabel} live updates connected.` })
      }
      socket.onmessage = (event) => {
        let message: StreamCandle | StreamError
        try {
          message = JSON.parse(String(event.data)) as StreamCandle | StreamError
        } catch {
          setSourceStatus({ venue: selectedVenue, marketType: selectedMarketType, status: 'error', message: `${selectedSourceLabel} stream returned malformed data.` })
          return
        }
        if (message.type === 'error') {
          setSourceStatus({ venue: selectedVenue, marketType: selectedMarketType, status: 'error', message: message.error?.message ?? `${selectedSourceLabel} stream failed.` })
          return
        }
        if (message.type !== 'candle' || !activeTimeframes.includes(message.timeframe)) return
        if (selectedMarket.id.venue === 'binance' && message.candle.isClosed) {
          void binanceCandleCache.putClosed(selectedMarket.id, message.timeframe, [message.candle]).catch(() => {})
        }
        setLiveCandles((current) => {
          const byTime = new Map((current[message.timeframe] ?? []).map((candle) => [candle.time, candle]))
          byTime.set(message.candle.time, message.candle)
          return { ...current, [message.timeframe]: [...byTime.values()].sort((left, right) => left.time - right.time) }
        })
      }
      socket.onerror = () => {
        if (!closedByCleanup) setSourceStatus({ venue: selectedVenue, marketType: selectedMarketType, status: 'degraded', message: `${selectedSourceLabel} live stream is disconnected.` })
      }
      socket.onclose = () => {
        if (!closedByCleanup) setSourceStatus({ venue: selectedVenue, marketType: selectedMarketType, status: 'degraded', message: `${selectedSourceLabel} live stream is disconnected.` })
      }
      controller.signal.addEventListener('abort', () => {
        closedByCleanup = true
        socket.close()
      }, { once: true })
    })()

    return () => controller.abort()
  }, [activeTimeframeKey, marketsLoaded, selectedMarket, selectedMarketType, selectedSourceLabel, selectedVenue, source])

  function addChart() {
    setCharts((current) => {
      if (current.length >= 4) return current
      const id = `chart-${nextChartId.current++}`
      return [...current, { id, timeframe: source === 'ssi-equity' ? '1D' : TIMEFRAMES[current.length] ?? '15m', indicators: [] }]
    })
  }

  function updateTimeframe(id: string, timeframe: Timeframe) {
    setCharts((current) => current.map((chart) => chart.id === id ? { ...chart, timeframe } : chart))
  }

  function currentConfig(): WorkspaceConfig {
    return {
      schemaVersion: 2, market: marketId,
      charts: charts.map((chart) => ({ ...chart, priceDisplay: chart.priceDisplay ?? 'candlestick' })),
      drawingSharing: false,
      drawingReferences: { sharedId: JSON.stringify([marketKey(marketId), 'shared']), localIdsByChart: Object.fromEntries(charts.map((chart) => [chart.id, JSON.stringify([marketKey(marketId), 'local', chart.id])])) },
      visibleRange: currentRange.current,
      drawingSnapshots: drawingWorkspace.exportCollections().filter((record) => marketKey(record.market) === marketKey(marketId)),
    }
  }

  function openCategoryInstrument(market: MarketId) {
    setManagementOpen(false)
    const sourceCategory = SOURCE_CATEGORIES.find((category) => category.source === (market.venue === 'sample' ? 'sample' : market.venue === 'okx' ? 'okx' : market.venue === 'bybit' ? 'bybit' : market.venue === 'ssi' ? 'ssi-equity' : 'binance'))
    setCategorySelection(sourceCategory?.value ?? DEFAULT_CATEGORY)
    if (market.venue === 'sample') { setSource('sample'); return }
    const nextSource: Source = market.venue === 'okx' ? 'okx' : market.venue === 'bybit' ? 'bybit' : market.venue === 'ssi' ? 'ssi-equity' : 'binance'
    const targetId = `${market.venue}:${market.marketType}:${market.symbol}`
    if (nextSource === source && marketsLoaded && markets.some((item) => marketKey(item.id) === marketKey(market))) {
      pendingCategoryMarket.current = null
      setSelectedMarketId(targetId)
      return
    }
    pendingCategoryMarket.current = market
    setSource(nextSource)
  }

  function selectSource(nextSource: Source) {
    setCategorySelection(SOURCE_CATEGORIES.find((category) => category.source === nextSource)?.value ?? DEFAULT_CATEGORY)
    setSource(nextSource)
    if (nextSource === 'ssi-equity') setCharts((current) => current.map((chart) => ({ ...chart, timeframe: '1D' })))
  }

  const selectedWatchlist = categories.find((category) => category.id === selectedWatchlistId)
  const symbols: MarketId[] = source === 'sample' ? [{ venue: 'sample', marketType: 'spot', symbol: 'BTC/USDT' }] : markets.map((market) => market.id)
  const symbolOptionMap = new Map<string, SymbolOption>()
  for (const market of symbols) {
    symbolOptionMap.set(marketKey(market), { market, label: market.symbol, detail: `${market.venue} · ${market.marketType}` })
  }
  if (selectedWatchlist) {
    for (const market of selectedWatchlist.instruments) {
      symbolOptionMap.set(marketKey(market), { market, label: `${market.symbol} · ${selectedWatchlist.name}`, detail: `${market.venue} · ${market.marketType}` })
    }
  }
  const symbolOptions = [...symbolOptionMap.values()]
  const managementDialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = managementDialog.current
    if (managementOpen && !dialog?.open) dialog?.showModal()
    else if (!managementOpen && dialog?.open) dialog.close()
  }, [managementOpen])

  return (
    <main className="workspace">
      <header className="workspace__header">
        <div className="brand" aria-label="FinChart">
          <span className="brand__mark" aria-hidden="true"><span /><span /><span /></span>
          <span>FinChart</span>
        </div>
        <span className={`data-badge data-badge--${sourceStatus.status}`} role="status" aria-live="polite"><span /> {sourceStatus.message}</span>
        <nav className="workspace__navigation" aria-label="Workspace navigation">
          <button type="button" onClick={() => setManagementOpen(true)}>Management</button>
        </nav>
      </header>
      <div className="workspace__selection" aria-label="Chart selection">
          <select aria-label="Category" value={categorySelection} onChange={(event) => {
            setCategorySelection(event.target.value)
          }}>
            {SOURCE_CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
          </select>
        <SymbolPicker options={symbolOptions} selectedKey={marketKey(marketId)} onSelect={openCategoryInstrument} />
        <button className="add-button" type="button" disabled={charts.length >= 4} onClick={addChart}>
          <span aria-hidden="true">+</span> Add chart
        </button>
        <button type="button" className="watchlist-toggle" aria-label={watchlistVisible ? 'Hide Watchlists' : 'Show Watchlists'} aria-pressed={watchlistVisible} title={watchlistVisible ? 'Hide Watchlists' : 'Show Watchlists'} onClick={() => setWatchlistVisible((visible) => !visible)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3.5" y="4" width="17" height="16" rx="2" />
            <path d="M15 4v16M6.5 8h5M6.5 12h5M6.5 16h5" />
          </svg>
        </button>
      </div>
      <dialog ref={managementDialog} className="workspace-management" aria-label="Workspace management" onCancel={() => setManagementOpen(false)}>
        <header><h1>Workspace management</h1><button type="button" onClick={() => setManagementOpen(false)}>Back to charts</button></header>
        <div className="workspace-management__content">
          <label className="source-select">
            <span>Data source</span>
            <select aria-label="Data source" value={source} onChange={(event) => {
              selectSource(event.target.value as Source)
            }}>
              <option value="sample">Sample data</option>
              <option value="binance">Binance Spot</option>
              <option value="okx">OKX Spot</option>
              <option value="bybit">Bybit Spot</option>
              <option value="ssi-equity">Vietnam Equities (SSI EOD)</option>
            </select>
          </label>
      <CategoryManager
        catalog={markets}
        catalogState={source === 'sample' ? 'unavailable' : marketsLoaded ? 'ready' : sourceStatus.status === 'error' || sourceStatus.status === 'blocked' ? 'error' : 'loading'}
        catalogMessage={sourceStatus.message}
        onOpenInstrument={openCategoryInstrument}
      />
        </div>
      </dialog>
      {source !== 'sample' && (sourceStatus.status === 'error' || sourceStatus.status === 'blocked') && sourceStatus.message && (
        <p className="source-error" role="alert">{sourceStatus.message}</p>
      )}

      <div className="workspace__content">
        <div className="workspace-tool-rail">
          <DrawingToolbar tool={drawingTool} onSelect={setDrawingTool} />
        </div>
        <div className={`chart-grid chart-grid--${charts.length}`}>
          {charts.map((chart, index) => (
            <ChartPanel
              key={chart.id}
              id={chart.id}
              index={index + 1}
              marketId={marketId}
              drawingWorkspace={drawingWorkspace}
              drawingTool={drawingTool}
              onDrawingToolChange={setDrawingTool}
              timeframe={chart.timeframe}
              indicators={chart.indicators}
              selectedIndicatorId={selectedIndicator?.chartId === chart.id ? selectedIndicator.indicatorId : null}
              onIndicatorSelect={(indicatorId) => setSelectedIndicator({ chartId: chart.id, indicatorId })}
              priceDisplay={chart.priceDisplay ?? 'candlestick'}
              onPriceDisplayChange={(priceDisplay) => setCharts((current) => current.map((item) => item.id === chart.id ? { ...item, priceDisplay } : item))}
              rangeRestore={rangeRestore}
              onRangeChange={(range) => {
                currentRange.current = range
                window.clearTimeout(rangeTimer.current)
                rangeTimer.current = window.setTimeout(() => setRangeRevision((revision) => revision + 1), 600)
                const currentCandles = liveCandles[chart.timeframe] ?? []
                const firstCandle = currentCandles[0]
                const lastCandle = currentCandles.at(-1)
                if (source === 'sample' || !selectedMarket || !firstCandle || !lastCandle) return
                const requestMarket = selectedMarket.id
                const requestMarketKey = marketKey(requestMarket)
                const calendar = source === 'ssi-equity' ? 'Asia/Ho_Chi_Minh' : 'UTC'
                const requestEdge = (direction: HistoryEdge, edgeTime: number) => {
                  const controller = new AbortController()
                  historyPageControllers.current.add(controller)
                  void historyPager.current.load(
                    requestMarket,
                    chart.timeframe,
                    direction,
                    edgeTime,
                    (limit, from, to) => fetchMarketHistory(requestMarket, chart.timeframe, limit, from, controller.signal, to),
                    Math.floor(Date.now() / 1000),
                    calendar,
                  ).then((page) => {
                    if (!page || !isHistoryPageCurrent(requestMarketKey, chart.timeframe, activeMarketKey.current, activeTimeframesRef.current)) return
                    if (page.candles.length === 0) return
                    setLiveCandles((current) => ({
                      ...current,
                      [chart.timeframe]: mergeHistoryPage(current[chart.timeframe] ?? [], page.candles),
                    }))
                  }).catch((error: unknown) => {
                    if (!controller.signal.aborted && isHistoryPageCurrent(requestMarketKey, chart.timeframe, activeMarketKey.current, activeTimeframesRef.current)) {
                      setSourceStatus((current) => ({ ...current, status: 'degraded', message: error instanceof Error ? error.message : 'History page is unavailable.' }))
                    }
                  }).finally(() => historyPageControllers.current.delete(controller))
                }
                for (const edge of historyEdgesForRange('live', chart.timeframe, range, currentCandles, calendar)) {
                  requestEdge(edge.direction, edge.edgeTime)
                }
              }}
              onIndicatorsChange={(indicators) => {
                setCharts((current) => current.map((item) => item.id === chart.id ? { ...item, indicators } : item))
                if (selectedIndicator?.chartId === chart.id && !indicators.some((indicator) => indicator.id === selectedIndicator.indicatorId)) setSelectedIndicator(null)
              }}
              availableTimeframes={source === 'ssi-equity' ? EQUITY_TIMEFRAMES : TIMEFRAMES}
              calendar={source === 'ssi-equity' ? 'Asia/Ho_Chi_Minh' : 'UTC'}
              coordinator={coordinator}
              candles={source !== 'sample' ? liveCandles[chart.timeframe] ?? [] : undefined}
              symbol={source !== 'sample' ? selectedMarket?.displayName ?? selectedSourceLabel : undefined}
              onTimeframeChange={(timeframe) => updateTimeframe(chart.id, timeframe)}
              onRemove={() => {
                setCharts((current) => current.filter((item) => item.id !== chart.id))
                if (selectedIndicator?.chartId === chart.id) setSelectedIndicator(null)
              }}
              canRemove={charts.length > 1}
            />
          ))}
        </div>
        {watchlistVisible && <WatchlistPanel
          watchlists={categories}
          selectedId={selectedWatchlistId}
          onSelect={setSelectedWatchlistId}
          onOpen={openCategoryInstrument}
          onHide={() => setWatchlistVisible(false)}
        />}
      </div>
      <footer className="workspace__footer">
        <span>Crypto chart times UTC <span aria-hidden="true">·</span> Vietnam equity chart times ICT <span aria-hidden="true">·</span> Sample prices are illustrative</span>
        <a className="workspace__attribution" href="https://www.tradingview.com/" target="_blank" rel="noreferrer"
          aria-label="TradingView Lightweight Charts™ Copyright (c) 2025 TradingView, Inc. https://www.tradingview.com/"
          title="TradingView Lightweight Charts™ Copyright (c) 2025 TradingView, Inc. https://www.tradingview.com/">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 19.5h18M5 16l4-4 3 2 6-7" /><path d="M14 7h4v4" /></svg>
        </a>
      </footer>
    </main>
  )
}

export default App
