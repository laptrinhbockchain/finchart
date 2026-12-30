import { useEffect, useRef, useState } from 'react'
import { marketKey, type MarketId } from '@finchart/domain'

export type SymbolOption = { market: MarketId; label: string; detail?: string }

export function SymbolPicker({ options, selectedKey, onSelect }: {
  options: readonly SymbolOption[]
  selectedKey: string
  onSelect: (market: MarketId) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const filtered = options.filter((option) => `${option.label} ${option.market.symbol} ${option.market.venue} ${option.market.marketType}`.toLowerCase().includes(query.trim().toLowerCase()))
  const selected = options.find((option) => marketKey(option.market) === selectedKey)

  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])

  function choose(option: SymbolOption) {
    onSelect(option.market)
    setOpen(false)
    setQuery('')
  }

  return <div className="symbol-picker">
    <button type="button" role="combobox" aria-label="Symbol" aria-haspopup="listbox" aria-expanded={open}
      aria-controls="symbol-picker-list" data-market-key={selectedKey} disabled={!options.length} onClick={() => setOpen((current) => !current)}>
      <span>{selected?.label ?? 'Select symbol'}</span><span aria-hidden="true">⌄</span>
    </button>
    {open && <div className="symbol-picker__popover">
      <input ref={searchRef} aria-label="Search symbols" type="search" placeholder="Search symbols" value={query}
        onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
          if (event.key === 'Escape') { setOpen(false); return }
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[role="option"]')?.focus()
          }
        }} />
      {filtered.length ? <ul id="symbol-picker-list" role="listbox" aria-label="Symbols">
        {filtered.map((option) => <li key={marketKey(option.market)}>
          <button type="button" role="option" aria-selected={marketKey(option.market) === selectedKey}
            onClick={() => choose(option)} onKeyDown={(event) => {
              if (event.key === 'Escape') { setOpen(false); return }
              if (event.key === 'ArrowDown') { event.preventDefault(); event.currentTarget.parentElement?.nextElementSibling?.querySelector<HTMLButtonElement>('[role="option"]')?.focus() }
              if (event.key === 'ArrowUp') { event.preventDefault(); event.currentTarget.parentElement?.previousElementSibling?.querySelector<HTMLButtonElement>('[role="option"]')?.focus() }
            }}>
            <span>{option.label}</span>{option.detail && <small>{option.detail}</small>}
          </button>
        </li>)}
      </ul> : <p role="status">No matching symbols</p>}
    </div>}
  </div>
}
