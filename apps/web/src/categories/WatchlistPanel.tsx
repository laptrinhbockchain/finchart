import { marketKey, type MarketId } from '@finchart/domain'
import type { CategoryRecord } from '../storage/localDatabase'

export function WatchlistPanel({ watchlists, selectedId, onSelect, onOpen, onHide }: {
  watchlists: readonly CategoryRecord[]
  selectedId: string
  onSelect: (id: string) => void
  onOpen: (market: MarketId) => void
  onHide: () => void
}) {
  const selected = watchlists.find((watchlist) => watchlist.id === selectedId)

  return <aside className="watchlist-panel" aria-label="Watchlists">
    <header className="watchlist-panel__header">
      <h2>Watchlists</h2>
      <button type="button" className="icon-button watchlist-panel__hide" aria-label="Hide Watchlists" title="Hide Watchlists" onClick={onHide}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3.5" y="4" width="17" height="16" rx="2" />
          <path d="M15 4v16M6.5 8h5M6.5 12h5M6.5 16h5" />
        </svg>
      </button>
    </header>
    {watchlists.length ? <>
      <select aria-label="Active Watchlist" value={selectedId} onChange={(event) => onSelect(event.target.value)}>
        {watchlists.map((watchlist) => <option key={watchlist.id} value={watchlist.id}>{watchlist.name}</option>)}
      </select>
      {selected?.instruments.length ? <ul>
        {selected.instruments.map((market) => <li key={marketKey(market)}>
          <button type="button" onClick={() => onOpen(market)} aria-label={`Open ${market.symbol} from ${selected.name}`}>
            <span>{market.symbol}</span><small>{market.venue} · {market.marketType}</small>
          </button>
        </li>)}
      </ul> : <p className="watchlist-panel__empty">{selected ? 'This Watchlist is empty.' : 'No Watchlists yet.'}</p>}
    </> : <p className="watchlist-panel__empty">No Watchlists yet. Create one in Management.</p>}
  </aside>
}
