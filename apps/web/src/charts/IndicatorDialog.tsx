import { useEffect, useRef, useState } from 'react'
import { createIndicatorInstance, INDICATOR_OPTIONS, type IndicatorInstance, type IndicatorKind } from './indicatorAdapter'

type Props = {
  chartIndex: number
  initial: IndicatorInstance
  adding: boolean
  onApply: (indicator: IndicatorInstance) => void
  onClose: () => void
}

export function IndicatorDialog({ chartIndex, initial, adding, onApply, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(initial)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [])

  function changeNumber(field: 'length' | 'fastLength' | 'slowLength' | 'signalLength', value: string) {
    setDraft((current) => ({ ...current, [field]: Number(value) }))
  }

  return <dialog ref={dialog} className="indicator-dialog" aria-label={adding ? 'Add Indicator' : 'Indicator settings'} onCancel={onClose}>
    <form onSubmit={(event) => { event.preventDefault(); onApply(draft); onClose() }}>
      <h2>{adding ? 'Add Indicator' : 'Indicator settings'} · Chart {chartIndex}</h2>
      <label>Indicator
        <select aria-label={`Chart ${chartIndex} indicator type`} value={draft.kind} disabled={!adding}
          onChange={(event) => setDraft(createIndicatorInstance(event.target.value as IndicatorKind, draft.id))}>
          {INDICATOR_OPTIONS.map((option) => <option key={option.kind} value={option.kind}>{option.label}</option>)}
        </select>
      </label>
      {draft.kind === 'macd' ? ([
        ['fastLength', 'Fast'], ['slowLength', 'Slow'], ['signalLength', 'Signal'],
      ] as const).map(([field, label]) => <label key={field}>{label}
        <input type="number" min="1" step="1" required value={draft[field]} onChange={(event) => changeNumber(field, event.target.value)} />
      </label>) : draft.kind !== 'volume' && <label>Period
        <input type="number" min="1" step="1" required value={draft.length} onChange={(event) => changeNumber('length', event.target.value)} />
      </label>}
      <label>Color <input type="color" value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value })} /></label>
      {!adding && <label>Visible <input type="checkbox" checked={draft.visible} onChange={(event) => setDraft({ ...draft, visible: event.target.checked })} /></label>}
      <div className="indicator-dialog__actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="submit">{adding ? 'Add' : 'Apply'}</button>
      </div>
    </form>
  </dialog>
}
