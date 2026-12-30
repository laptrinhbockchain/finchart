import { useEffect, useMemo, useState } from 'react'
import { marketKey, type MarketId, type MarketInstrument } from '@finchart/domain'
import { CategoryRepository } from '../storage/categoryRepository'
import type { CategoryRecord } from '../storage/localDatabase'

type CategoryManagerProps = {
  catalog: readonly MarketInstrument[]
  catalogState: 'unavailable' | 'loading' | 'ready' | 'error'
  catalogMessage?: string
  onOpenInstrument: (market: MarketId) => void
}

const repository = new CategoryRepository()

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Local category storage is unavailable.'
}

function marketLabel(market: MarketId, catalog: readonly MarketInstrument[]): string {
  const displayName = catalog.find((item) => marketKey(item.id) === marketKey(market))?.displayName ?? market.symbol
  return `${displayName} · ${market.venue} ${market.marketType} · ${market.symbol}`
}

export function CategoryManager({ catalog, catalogState, catalogMessage, onOpenInstrument }: CategoryManagerProps) {
  const [categories, setCategories] = useState<CategoryRecord[]>([])
  const [selectedCategoryId, setSelectedCategoryId] = useState('')
  const [newCategoryName, setNewCategoryName] = useState('')
  const [search, setSearch] = useState('')
  const [renameDraft, setRenameDraft] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [creatingCategory, setCreatingCategory] = useState(false)

  async function refresh() {
    const nextCategories = await repository.list()
    setCategories(nextCategories)
    if (!nextCategories.some((category) => category.id === selectedCategoryId)) {
      setSelectedCategoryId(nextCategories[0]?.id ?? '')
    }
    setLoading(false)
  }

  useEffect(() => {
    void refresh().catch((reason: unknown) => {
      setError(errorMessage(reason))
      setLoading(false)
    })
    const onImported = () => { void refresh() }
    window.addEventListener('finchart-storage-imported', onImported)
    return () => window.removeEventListener('finchart-storage-imported', onImported)
  }, [])

  useEffect(() => setRenameDraft(''), [selectedCategoryId])

  const selectedCategory = categories.find((category) => category.id === selectedCategoryId)
  const filteredCatalog = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return []
    return catalog.filter((market) => `${market.displayName} ${market.id.venue} ${market.id.marketType} ${market.id.symbol}`.toLowerCase().includes(query)).slice(0, 30)
  }, [catalog, search])

  async function run(action: () => Promise<unknown>, nextStatus = '') {
    setError('')
    setStatus('')
    try {
      await action()
      await refresh()
      setStatus(nextStatus)
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  async function createCategory() {
    setError('')
    setStatus('')
    setCreatingCategory(true)
    try {
      const category = await repository.create(newCategoryName)
      setNewCategoryName('')
      const nextCategories = await repository.list()
      setCategories(nextCategories)
      setSelectedCategoryId(category.id)
      setStatus(`Created ${category.name}`)
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setCreatingCategory(false)
    }
  }

  async function renameCategory(category: CategoryRecord) {
    const name = renameDraft.trim()
    await run(() => repository.rename(category.id, name), `Renamed category to ${name}`)
    setRenameDraft('')
  }

  async function addInstrument(market: MarketInstrument) {
    if (!selectedCategory) return
    setError('')
    try {
      const added = await repository.addInstrument(selectedCategory.id, market.id)
      await refresh()
      setStatus(added ? `Added ${market.id.symbol}` : `${market.id.symbol} is already in this category`)
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  function categoryFor(category: CategoryRecord, direction: -1 | 1): void {
    void run(() => repository.moveCategory(category.id, direction))
  }

  function instrumentFor(category: CategoryRecord, market: MarketId, direction: -1 | 1): void {
    void run(() => repository.moveInstrument(category.id, market, direction))
  }

  return (
    <details className="category-manager">
      <summary>Watchlists <span>Organize and search saved instruments</span></summary>
      <div className="category-manager__content">
        <header className="category-manager__header">
          <h2 id="category-manager-title">Watchlists</h2>
        <form className="category-manager__create" onSubmit={(event) => { event.preventDefault(); void createCategory() }}>
          <label>
            <span>New Watchlist</span>
            <input aria-label="New Watchlist name" value={newCategoryName} disabled={creatingCategory} onChange={(event) => setNewCategoryName(event.target.value)} />
          </label>
          <button type="submit" disabled={!newCategoryName.trim() || creatingCategory}>Create Watchlist</button>
        </form>
        </header>

      {error && <p className="category-manager__message category-manager__message--error" role="alert">{error}</p>}
      {status && <p className="category-manager__message" role="status">{status}</p>}
      {loading ? <p role="status">Loading Watchlists…</p> : categories.length === 0 ? <p className="category-manager__empty">No Watchlists yet. Create one to start organizing instruments.</p> : <>
        <div className="category-manager__toolbar">
          <label>
            <span>Selected Watchlist</span>
            <select aria-label="Selected Watchlist" value={selectedCategoryId} onChange={(event) => { setSelectedCategoryId(event.target.value); setRenameDraft('') }}>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          {selectedCategory && <label>
            <span>Rename category</span>
            <input aria-label="Rename Watchlist" value={renameDraft || selectedCategory.name} onChange={(event) => setRenameDraft(event.target.value)} />
          </label>}
          {selectedCategory && <button type="button" onClick={() => void renameCategory(selectedCategory)} disabled={!(renameDraft || selectedCategory.name).trim()}>Rename</button>}
          {selectedCategory && <button type="button" aria-label={`Delete Watchlist ${selectedCategory.name}`} onClick={() => void run(() => repository.remove(selectedCategory.id), `Deleted ${selectedCategory.name}`)}>Delete Watchlist</button>}
          {selectedCategory && <button type="button" aria-label={`Move Watchlist ${selectedCategory.name} up`} onClick={() => categoryFor(selectedCategory, -1)} disabled={categories[0]?.id === selectedCategory.id}>Move Watchlist up</button>}
          {selectedCategory && <button type="button" aria-label={`Move Watchlist ${selectedCategory.name} down`} onClick={() => categoryFor(selectedCategory, 1)} disabled={categories[categories.length - 1]?.id === selectedCategory.id}>Move Watchlist down</button>}
        </div>

        {selectedCategory && <>
          <div className="category-manager__search">
            <label>
              <span>Search loaded instrument catalog</span>
              <input aria-label="Search instruments" placeholder="Symbol, pair, or venue" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            {catalogState === 'loading' && <span role="status">Loading instrument catalog…</span>}
            {catalogState === 'error' && <span role="alert">{catalogMessage ?? 'Instrument catalog is unavailable.'}</span>}
            {catalogState === 'unavailable' && <span>Select a data source to search its available instruments.</span>}
            {search.trim() && filteredCatalog.length === 0 && <span>No matching instruments in the loaded catalog.</span>}
            {filteredCatalog.length > 0 && <ul className="category-manager__results">
              {filteredCatalog.map((market) => <li key={marketKey(market.id)}>
                <span>{marketLabel(market.id, catalog)}</span>
                <button type="button" aria-label={`Add ${market.id.venue} ${market.id.symbol} to ${selectedCategory.name}`} onClick={() => void addInstrument(market)}>Add</button>
              </li>)}
            </ul>}
          </div>
          <div className="category-manager__members">
            <h3>{selectedCategory.name} symbols</h3>
            {selectedCategory.instruments.length === 0 ? <p className="category-manager__empty">This category is empty.</p> : <ol>
              {selectedCategory.instruments.map((market, index) => <li key={marketKey(market)}>
                <span>{marketLabel(market, catalog)}</span>
                <button type="button" onClick={() => onOpenInstrument(market)}>Open</button>
                <button type="button" aria-label={`Move ${market.symbol} up`} disabled={index === 0} onClick={() => instrumentFor(selectedCategory, market, -1)}>↑</button>
                <button type="button" aria-label={`Move ${market.symbol} down`} disabled={index === selectedCategory.instruments.length - 1} onClick={() => instrumentFor(selectedCategory, market, 1)}>↓</button>
                <button type="button" aria-label={`Remove ${market.venue} ${market.symbol} from ${selectedCategory.name}`} onClick={() => void run(() => repository.removeInstrument(selectedCategory.id, market))}>Remove</button>
              </li>)}
            </ol>}
          </div>
        </>}
      </>}
      </div>
    </details>
  )
}
