import { useRef, useState } from 'react'
import { BackupRepository, validateBackup, type FinChartBackup, type ImportMode } from './backupRepository'

const repository = new BackupRepository()

export function BackupManager() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<FinChartBackup | null>(null)
  const [mode, setMode] = useState<ImportMode>('merge')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function exportBackup() {
    try {
      const data = await repository.exportBackup()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `finchart-backup-${data.exportedAt.slice(0, 10)}.json`
      anchor.click()
      URL.revokeObjectURL(url)
      setError('')
      setStatus('Backup exported.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not export backup.')
    }
  }

  async function stageFile(file?: File) {
    setBackup(null)
    setError('')
    setStatus('')
    if (!file) return
    try {
      setBackup(validateBackup(JSON.parse(await file.text()) as unknown))
    } catch (reason) {
      setError(`Could not read backup: ${reason instanceof Error ? reason.message : 'file is invalid.'}`)
    }
  }

  async function applyImport() {
    if (!backup) return
    try {
      await repository.importBackup(backup, mode)
      setBackup(null)
      if (inputRef.current) inputRef.current.value = ''
      setStatus(`Backup imported using ${mode} mode.`)
      setError('')
      window.dispatchEvent(new CustomEvent('finchart-storage-imported', { detail: { mode, hasSession: Boolean(backup.session) } }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import backup.')
    }
  }

  function cancelImport() {
    setBackup(null)
    if (inputRef.current) inputRef.current.value = ''
    setError('')
    setStatus('Import canceled. Stored data was not changed.')
  }

  return <section className="backup-manager" aria-label="Backup and restore">
    <button type="button" onClick={() => void exportBackup()}>Export backup</button>
    <label><span>Import backup file</span><input ref={inputRef} aria-label="Import backup file" type="file" accept="application/json,.json" onChange={(event) => void stageFile(event.target.files?.[0])} /></label>
    {backup && <div className="backup-manager__preview" role="region" aria-label="Backup preview">
      <strong>Backup preview</strong>
      <span>Exported {new Date(backup.exportedAt).toLocaleString()}</span>
      <span>{backup.categories.length} categories · {backup.presets.length} presets · {backup.session ? '1' : '0'} session · {backup.drawings.length} drawing collections</span>
      <label><span>Import mode</span><select aria-label="Import mode" value={mode} onChange={(event) => setMode(event.target.value as ImportMode)}><option value="merge">Merge (same IDs are replaced)</option><option value="replace">Replace all local settings</option></select></label>
      <button type="button" onClick={() => void applyImport()}>Import backup</button>
      <button type="button" onClick={cancelImport}>Cancel import</button>
    </div>}
    {error && <p role="alert">{error}</p>}
    {status && <p role="status">{status}</p>}
  </section>
}
