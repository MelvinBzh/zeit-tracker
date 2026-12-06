import { useState } from 'react'
import { api } from '../utils/api'
import { getISODate } from '../utils/calculations'
import type { EntryType } from '../types'

interface EntryModalProps {
  onClose: () => void
  initialDate?: string
  entry?: import('../types').TimeEntry | null
}

export function EntryModal({ onClose, initialDate, entry }: EntryModalProps) {
  const [date, setDate] = useState(entry?.date || initialDate || getISODate(new Date()))
  const [startM, setStartM] = useState(entry?.start_morning || '')
  const [endM, setEndM] = useState(entry?.end_morning || '')
  const [startA, setStartA] = useState(entry?.start_afternoon || '')
  const [endA, setEndA] = useState(entry?.end_afternoon || '')
  const [breakMin, setBreakMin] = useState(entry?.break_minutes ? String(entry.break_minutes) : '')
  const [startCredit, setStartCredit] = useState(entry?.start_credit || '')
  const [comment, setComment] = useState(entry?.comment || '')
  const [entryType, setEntryType] = useState<EntryType>((entry?.entry_type as EntryType) || 'work')
  const [dayFraction, setDayFraction] = useState<string>(entry?.day_fraction != null ? String(entry.day_fraction) : '1')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async () => {
    if (!date) { setError('Date requise'); return }
    setSaving(true)
    setError('')
    try {
      await api.timeEntries.save({
        date,
        start_morning: startM || null,
        end_morning: endM || null,
        start_afternoon: startA || null,
        end_afternoon: endA || null,
        break_minutes: breakMin ? parseInt(breakMin) : 0,
        start_credit: startCredit || null,
        comment,
        source: entry?.source || 'manual',
        entry_type: entryType,
        day_fraction: parseFloat(dayFraction) || 1,
      } as any)
      onClose()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="card w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="card-header flex items-center justify-between">
          <h2 className="font-semibold dark:text-slate-100">{entry ? 'Modifier la journée' : 'Ajouter une journée'}</h2>
          <button onClick={onClose} className="btn-ghost p-1 text-lg">✕</button>
        </div>

        <div className="card-body space-y-4">
          <div>
            <label className="label">Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className="input" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Arrivée</label>
              <input type="time" value={startM} onChange={e => setStartM(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Départ midi</label>
              <input type="time" value={endM} onChange={e => setEndM(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Retour</label>
              <input type="time" value={startA} onChange={e => setStartA(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Départ soir</label>
              <input type="time" value={endA} onChange={e => setEndA(e.target.value)} className="input" />
            </div>
          </div>

          <div>
            <label className="label">Crédit début de journée</label>
            <input
              type="time"
              value={startCredit}
              onChange={e => setStartCredit(e.target.value)}
              className="input"
              placeholder="08:00"
            />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Heure à partir de laquelle le badge du matin est compté</p>
          </div>

          <div>
            <label className="label">Pause déjeuner (minutes)</label>
            <input
              type="number"
              min="0"
              max="180"
              value={breakMin}
              onChange={e => setBreakMin(e.target.value)}
              placeholder="Auto"
              className="input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Type de journée</label>
              <select value={entryType} onChange={e => setEntryType(e.target.value as EntryType)} className="input">
                <option value="work">Travail (entreprise)</option>
                <option value="school">École / formation</option>
                <option value="leave">Congé payé / absence</option>
                <option value="holiday">Férié</option>
                <option value="sick">Maladie</option>
                <option value="mixed">Mixte (CP ½ + travail)</option>
              </select>
            </div>
            <div>
              <label className="label">Fraction (congé)</label>
              <select value={dayFraction} onChange={e => setDayFraction(e.target.value)} className="input">
                <option value="1">1 journée</option>
                <option value="0.5">0,5 journée</option>
              </select>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Utilisé pour CP / absence / mixte.</p>
            </div>
          </div>

          <div>
            <label className="label">Commentaire</label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              className="input resize-none"
              rows={2}
              placeholder="Optionnel"
            />
          </div>

          {error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={onClose} className="btn-secondary">Annuler</button>
            <button onClick={handleSubmit} disabled={saving} className="btn-primary">
              {saving ? 'Sauvegarde...' : entry ? 'Modifier' : 'Ajouter'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
