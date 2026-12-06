import { useState } from 'react'
import { api } from '../utils/api'
import { ParsedEntry } from '../types'
import { formatHours, formatDateFR, recalcTotalWithCredit } from '../utils/calculations'

interface PasteModalProps {
  onClose: () => void
}

export function PasteModal({ onClose }: PasteModalProps) {
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<ParsedEntry[] | null>(null)
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showDebug, setShowDebug] = useState(false)
  const [credits, setCredits] = useState<Record<number, string>>({})
  const [bulkCredit, setBulkCredit] = useState('')

  const handleParse = async () => {
    if (!text.trim()) { setError('Colle d\'abord le texte'); return }
    setParsing(true)
    setError('')
    setCredits({})
    try {
      const result = await api.timeEntries.parsePaste(text)
      setParsed(result)
      // Pre-fill credits with existing per-entry values from DB
      const initialCredits: Record<number, string> = {}
      for (let i = 0; i < result.length; i++) {
        if (result[i].existing_credit) initialCredits[i] = result[i].existing_credit!
      }
      setCredits(initialCredits)
      if (result.length === 0) setShowDebug(true)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setParsing(false)
    }
  }

  const getCredit = (idx: number) => credits[idx] || ''

  const recalcTotal = (entry: ParsedEntry, idx: number) => {
    const credit = getCredit(idx) || undefined
    return recalcTotalWithCredit(
      entry.start_morning, entry.end_morning,
      entry.start_afternoon, entry.end_afternoon,
      0, credit
    )
  }

  const handleSave = async () => {
    if (!parsed || parsed.length === 0) return
    setSaving(true)
    setError('')
    try {
      const saveEntries = parsed.map((entry, i) => ({
        ...entry,
        total_worked: recalcTotal(entry, i),
        start_credit: getCredit(i) || undefined,
      }))
      const result = await api.timeEntries.batchSave(saveEntries)
      setSuccess(`${result.count} jour(s) sauvegardé(s) avec succès !`)
      setTimeout(onClose, 1500)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const handleApplyAll = () => {
    if (!bulkCredit) return
    const newCredits: Record<number, string> = {}
    for (let i = 0; i < (parsed?.length || 0); i++) newCredits[i] = bulkCredit
    setCredits(newCredits)
  }

  const getStatus = (total: number) => {
    if (total >= 7) return { color: 'text-emerald-600', badge: 'badge-green', label: '✅' }
    if (total >= 6) return { color: 'text-amber-500', badge: 'badge-amber', label: '⚠️' }
    return { color: 'text-red-500', badge: 'badge-red', label: '❌' }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="card w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="card-header flex items-center justify-between">
          <h2 className="font-semibold dark:text-slate-100">Coller une feuille de temps</h2>
          <button onClick={onClose} className="btn-ghost p-1 text-lg">✕</button>
        </div>

        <div className="card-body space-y-4">
          <div>
            <label className="label">Copie la semaine depuis Eurécia</label>
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              className="input resize-none font-mono text-xs"
              rows={8}
              placeholder="Sélectionne la semaine sur Eurécia, Ctrl+C, puis Ctrl+V ici..."
            />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Tu peux aussi copier uniquement la partie du tableau (Lun-Ven)
            </p>
          </div>

          {error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}
          {success && <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">{success}</p>}

          {!parsed && !success && (
            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="btn-secondary">Annuler</button>
              <button onClick={handleParse} disabled={parsing || !text.trim()} className="btn-primary">
                {parsing ? 'Analyse...' : 'Analyser'}
              </button>
            </div>
          )}

          {parsed && parsed.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <input
                  type="time"
                  value={bulkCredit}
                  onChange={e => setBulkCredit(e.target.value)}
                  className="input text-xs w-28"
                  placeholder="08:00"
                />
                <button onClick={handleApplyAll} disabled={!bulkCredit} className="btn-secondary text-xs py-1">
                  Appliquer à tous
                </button>
                <span className="text-xs text-slate-400 dark:text-slate-500">Crédit début de journée</span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-700 border rounded-lg overflow-hidden">
                {parsed.map((entry, i) => {
                  const total = recalcTotal(entry, i)
                  const st = getStatus(total)
                  const credit = getCredit(i)
                  return (
                    <div key={i} className="flex items-center justify-between px-4 py-2 text-sm gap-2">
                      <div className="flex items-center gap-2 min-w-0 shrink-0">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 w-10">
                          {entry.date ? formatDateFR(entry.date) : '?'}
                        </span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                          {entry.start_morning || '?'}→{entry.end_morning || '?'}
                        </span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                          {entry.start_afternoon || '?'}→{entry.end_afternoon || '?'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="time"
                          value={credit}
                          onChange={e => setCredits(prev => ({ ...prev, [i]: e.target.value }))}
                          className="input text-xs w-22 py-1"
                          placeholder="08:00"
                        />
                        <span className={st.badge}>{st.label}</span>
                        <span className={`font-semibold text-xs ${st.color} w-10 text-right`}>
                          {formatHours(total)}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex justify-end gap-2 mt-4">
                <button onClick={() => { setParsed(null); setText(''); setCredits({}) }} className="btn-secondary">
                  Recommencer
                </button>
                <button onClick={handleSave} disabled={saving} className="btn-success">
                  {saving ? 'Sauvegarde...' : `Sauvegarder (${parsed.length} jours)`}
                </button>
              </div>
            </div>
          )}

          {parsed && parsed.length === 0 && (
            <div className="text-center py-6">
              <p className="text-slate-400 dark:text-slate-500">Aucune entrée détectée.</p>
              {showDebug && (
                <div className="mt-3 text-left bg-slate-50 dark:bg-slate-700 rounded-lg p-3 max-h-48 overflow-y-auto">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">🔍 Lignes détectées :</p>
                  {text.split('\n').filter(l => l.trim()).map((l, i) => (
                    <div key={i} className="text-xs text-slate-400 dark:text-slate-500 font-mono truncate border-b border-slate-100 dark:border-slate-600 py-0.5">
                      <span className="text-slate-300 dark:text-slate-600 mr-1">#{i+1}</span>
                      <span className={l.match(/^(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche)/) ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}>
                        {l.length > 80 ? l.slice(0, 80) + '...' : l}
                      </span>
                      {l.includes(':') && !l.match(/^\d{2}:\d{2}$/) && (
                        <span className="text-blue-400 ml-1">(a des heures)</span>
                      )}
                    </div>
                  ))}
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-2 mb-1">💡 Indices :</p>
                  <ul className="text-xs text-slate-400 dark:text-slate-500 space-y-1">
                    <li>• Les noms de jours sont marqués en <span className="text-amber-600 dark:text-amber-400">orange</span></li>
                    <li>• Cherche "badgeage réel à HH:MM" dans les commentaires</li>
                    <li>• Essaie de copier directement la semaine depuis le <strong>tableau</strong> Eurécia</li>
                  </ul>
                </div>
              )}
              <button onClick={() => { setParsed(null); setText('') }} className="btn-secondary mt-3">
                Réessayer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
