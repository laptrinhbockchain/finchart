import { useRef, useState } from 'react'
import { ChartPanel } from './charts/ChartPanel'
import { SyncCoordinator } from './charts/syncCoordinator'
import { TIMEFRAMES, type Timeframe } from './charts/timeframes'

type ChartSlot = { id: string; timeframe: Timeframe }

const INITIAL_CHARTS: ChartSlot[] = [
  { id: 'chart-1', timeframe: '15m' },
  { id: 'chart-2', timeframe: '1h' },
  { id: 'chart-3', timeframe: '4h' },
  { id: 'chart-4', timeframe: '1D' },
]

function App() {
  const [charts, setCharts] = useState(INITIAL_CHARTS)
  const [coordinator] = useState(() => new SyncCoordinator())
  const nextChartId = useRef(5)

  function addChart() {
    setCharts((current) => {
      if (current.length >= 4) return current
      const id = `chart-${nextChartId.current++}`
      return [...current, { id, timeframe: TIMEFRAMES[current.length] ?? '15m' }]
    })
  }

  function updateTimeframe(id: string, timeframe: Timeframe) {
    setCharts((current) => current.map((chart) => chart.id === id ? { ...chart, timeframe } : chart))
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
          <span className="data-badge"><span /> Deterministic sample data</span>
          <button className="add-button" type="button" disabled={charts.length >= 4} onClick={addChart}>
            <span aria-hidden="true">+</span> Add chart
          </button>
        </div>
      </header>

      <div className={`chart-grid chart-grid--${charts.length}`}>
        {charts.map((chart, index) => (
          <ChartPanel
            key={chart.id}
            id={chart.id}
            index={index + 1}
            timeframe={chart.timeframe}
            coordinator={coordinator}
            onTimeframeChange={(timeframe) => updateTimeframe(chart.id, timeframe)}
            onRemove={() => setCharts((current) => current.filter((item) => item.id !== chart.id))}
            canRemove={charts.length > 1}
          />
        ))}
      </div>
      <footer className="workspace__footer">All times UTC <span aria-hidden="true">·</span> Sample prices are illustrative</footer>
    </main>
  )
}

export default App
