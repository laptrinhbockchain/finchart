import { useEffect, useMemo, useRef, useState } from 'react'
import { marketKey, type Candle, type MarketId, type MarketInstrument, type MarketSourceStatus, type Timeframe } from '@finchart/domain'
import { CategoryManager } from './categories/CategoryManager'
import { ChartPanel } from './charts/ChartPanel'
import { DrawingWorkspace } from './charts/drawingWorkspace'
import { SyncCoordinator } from './charts/syncCoordinator'
import { TIMEFRAMES } from './charts/timeframes'
import { PresetRepository } from './storage/presetRepository'
import { localDatabase, type ChartPresetRecord, type WorkspaceConfig } from './storage/localDatabase'
import { type IndicatorInstance } from './charts/indicatorAdapter'
import { BackupManager } from './storage/BackupManager'
import { binanceCandleCache, loadBinanceHistory } from './storage/binanceCandleCache'

type ChartSlot = { id: string; timeframe: Timeframe; indicators: IndicatorInstance[] }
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

function idForMarket(market: MarketInstrument): string {
  return `${market.id.venue}:${market.id.marketType}:${market.id.symbol}`
}

function parseError(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') return undefined
  const error = (value as { error?: { message?: unknown } }).error
  return typeof error?.message === 'string' ? error.message : undefined
}

function App() {
  const [charts, setCharts] = useState(INITIAL_CHARTS)
  const [presets, setPresets] = useState<ChartPresetRecord[]>([])
  const [selectedPresetId, setSelectedPresetId] = useState('')
  const [presetName, setPresetName] = useState('')
  const [workspaceReady, setWorkspaceReady] = useState(false)
  const [coordinator] = useState(() => new SyncCoordinator())
  const [drawingWorkspace] = useState(() => new DrawingWorkspace())
  const [drawingSharingRevision, setDrawingSharingRevision] = useState(0)
  const [source, setSource] = useState<Source>('sample')
  const [markets, setMarkets] = useState<MarketInstrument[]>([])
  const [selectedMarketId, setSelectedMarketId] = useState('')
  const [marketsLoaded, setMarketsLoaded] = useState(false)
  const [liveCandles, setLiveCandles] = useState<Partial<Record<Timeframe, Candle[]>>>({})
  const [sourceStatus, setSourceStatus] = useState<MarketSourceStatus>({
    venue: 'sample',
    marketType: 'spot',
    status: 'available',
    message: 'Deterministic sample data',
  })
  const nextChartId = useRef(5)
  const pendingCategoryMarket = useRef<MarketId | null>(null)
  const presetRepository = useMemo(() => new PresetRepository(), [])
  const activeTimeframes = useMemo(() => [...new Set(charts.map((chart) => chart.timeframe))], [charts])
  const activeTimeframeKey = activeTimeframes.join(',')
  const selectedMarket = markets.find((market) => idForMarket(market) === selectedMarketId)
  const selectedVenue = source === 'okx' ? 'okx' : source === 'bybit' ? 'bybit' : source === 'ssi-equity' ? 'ssi' : 'binance'
  const selectedMarketType = source === 'ssi-equity' ? 'equity' : 'spot'
  const selectedSourceLabel = source === 'okx' ? 'OKX Spot' : source === 'bybit' ? 'Bybit Spot' : source === 'ssi-equity' ? 'Vietnam Equities (SSI)' : 'Binance Spot'
  const marketId = useMemo<MarketId>(() => {
    if (selectedMarket?.id.venue === selectedVenue && selectedMarket.id.marketType === selectedMarketType) return selectedMarket.id
    return {
      venue: source === 'sample' ? 'sample' : selectedVenue,
      marketType: source === 'sample' ? 'spot' : selectedMarketType,
      symbol: source === 'sample' ? 'BTC/USDT' : selectedMarketId || (selectedVenue === 'okx' ? 'BTC-USDT' : 'BTCUSDT'),
    }
  }, [selectedMarket, selectedMarketId, selectedMarketType, selectedVenue, source])

  useEffect(() => {
    let active = true
    const restoreStoredWorkspace = async (replaceWithoutSession = false) => {
      const [session, drawingCollections, savedPresets] = await Promise.all([
        presetRepository.loadSession(), localDatabase.drawings.toArray(), presetRepository.list(),
      ])
      if (!active) return
      drawingWorkspace.restoreCollections(drawingCollections)
      setPresets(savedPresets)
      if (session) {
        const restoredSource: Source = session.market.venue === 'sample' ? 'sample' : session.market.venue === 'okx' ? 'okx' : session.market.venue === 'bybit' ? 'bybit' : session.market.venue === 'ssi' ? 'ssi-equity' : 'binance'
        setSource(restoredSource)
        setCharts(session.charts)
        drawingWorkspace.setSharingEnabled(session.market, session.drawingSharing)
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
    if (!workspaceReady) return
    const config: WorkspaceConfig = {
      schemaVersion: 1,
      market: marketId,
      charts,
      drawingSharing: drawingWorkspace.isSharingEnabled(marketId),
      drawingReferences: { sharedId: JSON.stringify([marketKey(marketId), 'shared']), localIdsByChart: Object.fromEntries(charts.map((chart) => [chart.id, JSON.stringify([marketKey(marketId), 'local', chart.id])])) },
    }
    const timeout = window.setTimeout(() => {
      void presetRepository.saveSession(config)
      const collections = drawingWorkspace.exportCollections()
      void localDatabase.drawings.bulkPut(collections)
    }, 400)
    return () => window.clearTimeout(timeout)
  }, [charts, drawingSharingRevision, drawingWorkspace, marketId, presetRepository, workspaceReady])

  useEffect(() => drawingWorkspace.subscribeChanges(() => setDrawingSharingRevision((revision) => revision + 1)), [drawingWorkspace])

  useEffect(() => {
    if (!workspaceReady) return
    void presetRepository.list().then(setPresets)
  }, [presetRepository, workspaceReady])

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
    return { schemaVersion: 1, market: marketId, charts, drawingSharing: drawingWorkspace.isSharingEnabled(marketId), drawingReferences: { sharedId: JSON.stringify([marketKey(marketId), 'shared']), localIdsByChart: Object.fromEntries(charts.map((chart) => [chart.id, JSON.stringify([marketKey(marketId), 'local', chart.id])])) } }
  }

  async function refreshPresets() { setPresets(await presetRepository.list()) }

  async function savePreset() {
    const record = await presetRepository.save(presetName, currentConfig())
    setSelectedPresetId(record.id)
    await refreshPresets()
  }

  async function openPreset(id: string) {
    const preset = await presetRepository.get(id)
    if (!preset) return
    const config = preset.config
    setCharts(config.charts)
    drawingWorkspace.setSharingEnabled(config.market, config.drawingSharing)
    const restoredSource: Source = config.market.venue === 'sample' ? 'sample' : config.market.venue === 'okx' ? 'okx' : config.market.venue === 'bybit' ? 'bybit' : config.market.venue === 'ssi' ? 'ssi-equity' : 'binance'
    setSource(restoredSource)
    if (restoredSource === 'sample') setSelectedMarketId('')
    else {
      pendingCategoryMarket.current = config.market
      setSelectedMarketId(`${config.market.venue}:${config.market.marketType}:${config.market.symbol}`)
    }
  }

  async function overwritePreset() {
    if (!selectedPresetId || !window.confirm('Overwrite this preset with the current workspace?')) return
    const selected = presets.find((preset) => preset.id === selectedPresetId)
    if (!selected) return
    await presetRepository.save(selected.name, currentConfig(), selected.id)
    await refreshPresets()
  }

  async function renamePreset() {
    if (!selectedPresetId || !presetName.trim()) return
    await presetRepository.rename(selectedPresetId, presetName)
    await refreshPresets()
  }

  async function duplicatePreset() {
    if (!selectedPresetId || !presetName.trim()) return
    const record = await presetRepository.duplicate(selectedPresetId, presetName)
    if (record) setSelectedPresetId(record.id)
    await refreshPresets()
  }

  async function deletePreset() {
    if (!selectedPresetId || !window.confirm('Delete this preset?')) return
    await presetRepository.remove(selectedPresetId)
    setSelectedPresetId('')
    await refreshPresets()
  }

  function openCategoryInstrument(market: MarketId) {
    const nextSource: Source = market.venue === 'okx' ? 'okx' : market.venue === 'bybit' ? 'bybit' : market.venue === 'ssi' ? 'ssi-equity' : 'binance'
    const targetId = `${market.venue}:${market.marketType}:${market.symbol}`
    if (nextSource === source && marketsLoaded && markets.some((item) => marketKey(item.id) === marketKey(market))) {
      setSelectedMarketId(targetId)
      return
    }
    pendingCategoryMarket.current = market
    setSource(nextSource)
  }

  return (
    <main className="workspace">
      <header className="workspace__header">
        <div className="workspace__brand-block">
          <div className="brand" aria-label="FinChart">
            <span className="brand__mark" aria-hidden="true"><span /><span /><span /></span>
            <span>FinChart</span>
          </div>
          <div>
            <h1>Chart workspace</h1>
            <p>Compare one market across timeframes</p>
          </div>
        </div>
        <div className="workspace__actions">
          <label className="source-select">
            <span>Data source</span>
            <select aria-label="Data source" value={source} onChange={(event) => {
              const nextSource = event.target.value as Source
              setSource(nextSource)
              if (nextSource === 'ssi-equity') setCharts((current) => current.map((chart) => ({ ...chart, timeframe: '1D' })))
            }}>
              <option value="sample">Sample data</option>
              <option value="binance">Binance Spot</option>
              <option value="okx">OKX Spot</option>
              <option value="bybit">Bybit Spot</option>
              <option value="ssi-equity">Vietnam Equities (SSI EOD)</option>
            </select>
          </label>
          <div className="preset-controls" aria-label="Chart presets">
            <label><span>Presets</span><select aria-label="Chart preset" value={selectedPresetId} onChange={(event) => setSelectedPresetId(event.target.value)}><option value="">Select preset</option>{presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}</select></label>
            <input aria-label="Preset name" value={presetName} onChange={(event) => setPresetName(event.target.value)} placeholder="Preset name" />
            <button type="button" onClick={savePreset}>Save as</button>
            <button type="button" disabled={!selectedPresetId} onClick={() => void openPreset(selectedPresetId)}>Open</button>
            <button type="button" disabled={!selectedPresetId} onClick={() => void overwritePreset()}>Overwrite</button>
            <button type="button" disabled={!selectedPresetId} onClick={() => void renamePreset()}>Rename</button>
            <button type="button" disabled={!selectedPresetId} onClick={() => void duplicatePreset()}>Duplicate</button>
            <button type="button" disabled={!selectedPresetId} onClick={() => void deletePreset()}>Delete</button>
          </div>
          <BackupManager />
          {source !== 'sample' && (
            <label className="source-select">
              <span>{selectedSourceLabel} instrument</span>
              <select
                aria-label={`${selectedSourceLabel} instrument`}
                value={selectedMarketId}
                disabled={markets.length === 0}
                onChange={(event) => setSelectedMarketId(event.target.value)}
              >
                {markets.length === 0 && <option value="">No available instruments</option>}
                {markets.map((market) => <option key={idForMarket(market)} value={idForMarket(market)}>{market.displayName} ({market.id.symbol})</option>)}
              </select>
            </label>
          )}
          <label className="source-select">
            <span>Drawing sharing</span>
            <select aria-label="Drawing sharing" value={drawingWorkspace.isSharingEnabled(marketId) ? 'shared' : 'local'} onChange={(event) => {
              drawingWorkspace.setSharingEnabled(marketId, event.target.value === 'shared')
              setDrawingSharingRevision((current) => current + 1)
            }}>
              <option value="shared">Shared across charts</option>
              <option value="local">Chart-specific</option>
            </select>
          </label>
          <span className={`data-badge data-badge--${sourceStatus.status}`} role="status" aria-live="polite">
            <span /> {sourceStatus.message}
          </span>
          <button className="add-button" type="button" disabled={charts.length >= 4} onClick={addChart}>
            <span aria-hidden="true">+</span> Add chart
          </button>
        </div>
      </header>
      <CategoryManager
        catalog={markets}
        catalogState={source === 'sample' ? 'unavailable' : marketsLoaded ? 'ready' : sourceStatus.status === 'error' || sourceStatus.status === 'blocked' ? 'error' : 'loading'}
        catalogMessage={sourceStatus.message}
        onOpenInstrument={openCategoryInstrument}
      />
      {source !== 'sample' && (sourceStatus.status === 'error' || sourceStatus.status === 'blocked') && sourceStatus.message && (
        <p className="source-error" role="alert">{sourceStatus.message}</p>
      )}

      <div className={`chart-grid chart-grid--${charts.length}`}>
        {charts.map((chart, index) => (
          <ChartPanel
            key={chart.id}
            id={chart.id}
            index={index + 1}
            marketId={marketId}
            drawingWorkspace={drawingWorkspace}
            timeframe={chart.timeframe}
            indicators={chart.indicators}
            onIndicatorsChange={(indicators) => setCharts((current) => current.map((item) => item.id === chart.id ? { ...item, indicators } : item))}
            availableTimeframes={source === 'ssi-equity' ? EQUITY_TIMEFRAMES : TIMEFRAMES}
            calendar={source === 'ssi-equity' ? 'Asia/Ho_Chi_Minh' : 'UTC'}
            coordinator={coordinator}
            candles={source !== 'sample' ? liveCandles[chart.timeframe] ?? [] : undefined}
            symbol={source !== 'sample' ? selectedMarket?.displayName ?? selectedSourceLabel : undefined}
            onTimeframeChange={(timeframe) => updateTimeframe(chart.id, timeframe)}
            onRemove={() => setCharts((current) => current.filter((item) => item.id !== chart.id))}
            canRemove={charts.length > 1}
          />
        ))}
      </div>
      <footer className="workspace__footer">Crypto chart times UTC <span aria-hidden="true">·</span> Vietnam equity chart times ICT <span aria-hidden="true">·</span> Sample prices are illustrative</footer>
    </main>
  )
}

export default App
