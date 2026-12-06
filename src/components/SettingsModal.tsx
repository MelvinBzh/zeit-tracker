import { useState, useEffect } from 'react'
import { api } from '../utils/api'

interface SettingsModalProps {
  onClose: () => void
}

export function SettingsModal({ onClose }: SettingsModalProps) {
  const [dailyTarget, setDailyTarget] = useState('7')
  const [weeklyTarget, setWeeklyTarget] = useState('35')
  const [startCredit, setStartCredit] = useState('08:00')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    api.stats.settings().then(s => {
      if (s.daily_target) setDailyTarget(s.daily_target)
      if (s.weekly_target) setWeeklyTarget(s.weekly_target)
      if (s.start_credit) setStartCredit(s.start_credit)
    })
  }, [])

  const handleSave = async () => {
    setSaving(true)
    await api.stats.updateSettings({
      daily_target: dailyTarget,
      weekly_target: weeklyTarget,
      start_credit: startCredit,
    })
    setSaving(false)
    setDone(true)
    setTimeout(onClose, 800)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="card w-full max-w-sm mx-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="card-header flex items-center justify-between">
          <h2 className="font-semibold dark:text-slate-100">⚙️ Paramètres</h2>
          <button onClick={onClose} className="btn-ghost p-1 text-lg">✕</button>
        </div>

        <div className="card-body space-y-4">
          <div>
            <label className="label">Objectif quotidien (heures)</label>
            <input
              type="number"
              step="0.5"
              min="1"
              max="12"
              value={dailyTarget}
              onChange={e => setDailyTarget(e.target.value)}
              className="input"
            />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Défaut : 7h (35h/semaine)</p>
          </div>

          <div>
            <label className="label">Objectif hebdomadaire (heures)</label>
            <input
              type="number"
              step="0.5"
              min="1"
              max="48"
              value={weeklyTarget}
              onChange={e => setWeeklyTarget(e.target.value)}
              className="input"
            />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Défaut : 35h</p>
          </div>

          <div>
            <label className="label">Début de journée compté à partir de</label>
            <input
              type="time"
              value={startCredit}
              onChange={e => setStartCredit(e.target.value)}
              className="input"
            />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Les badgeages avant cette heure sont ramenés à cette heure pour le calcul (ex: 07:50 → 08:00)
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
            <p className="text-xs text-slate-400 dark:text-slate-500 mb-3">
              Les objectifs sont utilisés pour les calculs d'écart et les indicateurs de performance.
            </p>
          </div>

          {done && <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">✅ Enregistré</p>}

          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="btn-secondary">Fermer</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary">
              {saving ? 'Sauvegarde...' : 'Sauvegarder'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
