import { useState, useEffect } from 'react'
import { TimeEntry, ViewMode } from '../types'
import { api } from '../utils/api'
import { formatHours, getStatusColor, getStatusBg, toMinutes, getISODate, formatDateFR, getDayNameFR, entryKindLabel, entryKindColor } from '../utils/calculations'
import { EntryModal } from './EntryModal'

function calcCurrentProgress(entry: TimeEntry, dailyTarget: number, globalCredit: string | null) {
  const toMin = (t: string | null | undefined) => {
    if (!t) return null
    const [h, m] = t.split(':').map(Number)
    return h * 60 + m
  }

  const startM = toMin(entry.start_morning)
  const endM = toMin(entry.end_morning)
  const startA = toMin(entry.start_afternoon)
  const endA = toMin(entry.end_afternoon)
  const credit = toMin(entry.start_credit || globalCredit)
  const effectiveStart = credit && startM && startM < credit ? credit : startM

  // Only count COMPLETED slots (both start and end filled)
  let workedMin = 0
  let status: 'avant' | 'matin' | 'pause' | 'aprem' | 'fini' = 'avant'

  if (effectiveStart && endM && startA && endA) {
    // Full day complete
    status = 'fini'
    workedMin = (endM - effectiveStart) + (endA - startA) - (entry.break_minutes || 0)
  } else if (effectiveStart && endM && startA) {
    // Morning complete, afternoon started but not ended
    status = 'aprem'
    workedMin = endM - effectiveStart
  } else if (effectiveStart && endM) {
    // Morning complete, on break or afternoon not started
    status = 'pause'
    workedMin = endM - effectiveStart
  } else if (effectiveStart) {
    // Morning started but not ended
    status = 'matin'
    workedMin = 0
  }

  const remainingMin = Math.max(0, dailyTarget * 60 - workedMin)
  const done = workedMin >= dailyTarget * 60

  // Earliest departure: time at which target is reached
  // Calculated from current incomplete slot start + remaining work
  let earliestLeaveMin: number | null = null
  if (status === 'aprem' && startA) {
    // In afternoon — finish remaining from afternoon start
    earliestLeaveMin = startA + remainingMin
  } else if (status === 'pause' && startA) {
    // On lunch break — finish remaining from afternoon start (once break is over)
    earliestLeaveMin = startA + remainingMin
  } else if (status === 'pause' && !startA) {
    // Morning done but afternoon not started yet
    earliestLeaveMin = endM! + remainingMin + 60 // +1h lunch
  } else if (status === 'matin') {
    earliestLeaveMin = effectiveStart! + dailyTarget * 60 + 60 // +1h lunch
  } else if (status === 'fini') {
    earliestLeaveMin = null // Already done
  }

  const breakTaken = entry.break_minutes > 0 ? entry.break_minutes : (endM && startA ? startA - endM : 0)

  return {
    workedMin,
    remainingMin,
    status,
    earliestLeave: earliestLeaveMin
      ? `${String(Math.floor(earliestLeaveMin / 60)).padStart(2, '0')}:${String(Math.round(earliestLeaveMin % 60)).padStart(2, '0')}`
      : null,
    done,
    breakTaken,
  }
}

interface DayViewProps {
  initialDate?: string
  onNavigate?: (view: ViewMode, date?: string) => void
}

export function DayView({ initialDate, onNavigate }: DayViewProps) {
  const [date, setDate] = useState(initialDate || getISODate(new Date()))
  const [entry, setEntry] = useState<TimeEntry | null>(null)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [globalCredit, setGlobalCredit] = useState<string | null>(null)

  // Estimation state
  const toMin2 = (t: string | null | undefined) => { if (!t) return null; const [h,m] = t.split(':').map(Number); return h*60+m }
  const defaultBreakStart = entry?.end_morning ? entry.end_morning : '12:00'
  const defaultBreakEnd = entry?.start_afternoon ? entry.start_afternoon : '14:00'
  const [estBreakStart, setEstBreakStart] = useState(defaultBreakStart)
  const [estBreakEnd, setEstBreakEnd] = useState(defaultBreakEnd)

  // Keep estimation defaults in sync when entry loads
  useEffect(() => {
    if (entry) {
      setEstBreakStart(entry.end_morning || '12:00')
      setEstBreakEnd(entry.start_afternoon || '14:00')
    }
  }, [entry])

  const loadEntry = () => {
    setLoading(true)
    Promise.all([
      api.timeEntries.get(date),
      api.stats.settings().catch(() => ({ start_credit: null })),
    ])
      .then(([entryRes, settings]) => {
        setEntry(entryRes)
        setGlobalCredit(settings.start_credit || null)
      })
      .catch(() => setEntry(null))
      .finally(() => setLoading(false))
  }

  useEffect(loadEntry, [date])

  const dt = new Date(date + 'T12:00:00')
  const dayName = getDayNameFR(dt.getDay())
  const target = 7
  const isToday = date === getISODate(new Date())
  const progress = isToday && entry ? calcCurrentProgress(entry, target, globalCredit) : null

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{dayName}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{formatDateFR(date)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const d = new Date(date)
              d.setDate(d.getDate() - 1)
              setDate(getISODate(d))
            }}
            className="btn-ghost px-2"
          >◀</button>
          <button
            onClick={() => setDate(getISODate(new Date()))}
            className="btn-ghost text-xs"
          >Aujourd'hui</button>
          <button
            onClick={() => {
              const d = new Date(date)
              d.setDate(d.getDate() + 1)
              setDate(getISODate(d))
            }}
            className="btn-ghost px-2"
          >▶</button>
        </div>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-slate-400 dark:text-slate-500">Chargement...</div>
      ) : entry ? (
        <div className="space-y-4">
          <div className={`card border ${getStatusBg(entry.total_worked, target)}`}>
            <div className="card-body">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Arrivée</p>
                  <p className="text-lg font-semibold dark:text-slate-100">{entry.start_morning || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Départ midi</p>
                  <p className="text-lg font-semibold dark:text-slate-100">{entry.end_morning || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Retour</p>
                  <p className="text-lg font-semibold dark:text-slate-100">{entry.start_afternoon || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Départ soir</p>
                  <p className="text-lg font-semibold dark:text-slate-100">{entry.end_afternoon || '—'}</p>
                </div>
              </div>

              <div className="flex gap-4 mb-3 text-xs text-slate-400 dark:text-slate-500">
                {(entry.start_credit || globalCredit) && (() => {
                  const toMin = (t: string) => { const [h,m] = t.split(':').map(Number); return h*60+m }
                  const creditStr = entry.start_credit || globalCredit!
                  const bonus = entry.start_morning && toMin(entry.start_morning) < toMin(creditStr)
                    ? toMin(creditStr) - toMin(entry.start_morning) : 0
                  return <span>Crédit début : {creditStr}{bonus > 0 ? ` (+${bonus}min non comptées)` : ''}</span>
                })()}
                {entry.break_minutes > 0 && (
                  <span>Pause : {entry.break_minutes} min</span>
                )}
              </div>

              {(entry.entry_type && entry.entry_type !== 'work') && (
                <div className="mb-3">
                  <span className={`inline-flex items-center text-xs px-2 py-1 rounded-full font-medium ${entryKindColor(entry.entry_type).bg} ${entryKindColor(entry.entry_type).text}`}>
                    {entryKindLabel(entry.entry_type, entry.day_fraction)}
                    {entry.entry_type === 'school' ? ' — journée comptée en activité, hors moyenne travail' : entry.entry_type === 'mixed' ? ' — heures travaillées comptées, demi-congé neutralisé' : ' — exclu du temps travaillé (neutralisé dans l\'objectif)'}
                  </span>
                </div>
              )}
              {entry.comment && (
                <p className="text-xs text-slate-400 mb-3 italic dark:text-slate-500">{entry.comment}</p>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-slate-500 dark:text-slate-400">Total travaillé</span>
                  <span className={`text-3xl font-bold ${getStatusColor(entry.total_worked, target)}`}>
                    {formatHours(entry.total_worked)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-sm text-slate-500 dark:text-slate-400">Objectif {target}h</span>
                  <span className={`text-lg font-medium ${entry.total_worked >= target ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'}`}>
                    {entry.total_worked >= target
                      ? `✅ +${formatHours(entry.total_worked - target)}`
                      : `❌ ${formatHours(entry.total_worked - target)}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {isToday && progress && (
            <div className="card border border-zeit-200 dark:border-zeit-800">
              <div className="card-body space-y-2">
                <p className="text-xs font-semibold text-zeit-600 dark:text-zeit-400 uppercase tracking-wide">En direct</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-400 dark:text-slate-500">Actuellement</p>
                    <p className="font-semibold dark:text-slate-100">
                      {progress.status === 'fini' ? 'Terminé' : progress.status === 'matin' ? 'Matin' : progress.status === 'aprem' ? 'Après-midi' : progress.status === 'pause' ? 'Pause midi' : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 dark:text-slate-500">Travaillé (est.)</p>
                    <p className="font-semibold dark:text-slate-100">{formatHours(progress.workedMin / 60)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 dark:text-slate-500">Reste</p>
                    <p className={`font-semibold ${progress.done ? 'text-emerald-500' : 'text-amber-500'}`}>
                      {progress.done ? '✅ Fini' : formatHours(progress.remainingMin / 60)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 dark:text-slate-500">Départ au + tôt</p>
                    <p className="font-semibold dark:text-slate-100">
                      {progress.earliestLeave || '—'}
                      {!progress.done && progress.breakTaken > 0 && <span className="text-xs text-slate-400 ml-1">pause {Math.round(progress.breakTaken)}min</span>}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isToday && entry && (() => {
            const toTime = (m: number) => `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`
            const effS = toMin2(entry.start_morning)
            const endM = toMin2(entry.end_morning)
            const cred = toMin2(entry.start_credit || globalCredit)
            const effectiveStart = cred && effS && effS < cred ? cred : effS

            const breakS = toMin2(estBreakStart) || 720
            const breakE = toMin2(estBreakEnd) || 840

            const workedBeforeBreak = effectiveStart && breakS > effectiveStart
              ? Math.max(0, breakS - effectiveStart) : 0
            const needAfterBreak = Math.max(0, 420 - workedBeforeBreak)
            const estDeparture = breakE + needAfterBreak
            const totalEst = workedBeforeBreak + needAfterBreak

            return (
              <div className="card border border-indigo-200 dark:border-indigo-800">
                <div className="card-body space-y-3">
                  <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">Estimation</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">Début pause</p>
                      <input type="time" value={estBreakStart}
                        onChange={e => setEstBreakStart(e.target.value)}
                        className="input text-xs w-full" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">Fin pause</p>
                      <input type="time" value={estBreakEnd}
                        onChange={e => setEstBreakEnd(e.target.value)}
                        className="input text-xs w-full" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">Départ estimé</p>
                      <p className="font-semibold text-indigo-600 dark:text-indigo-400">{toTime(estDeparture)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">Total estimé</p>
                      <p className={`font-semibold ${totalEst >= 420 ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {totalEst >= 420 ? '✅' : '❌'} {formatHours(totalEst / 60)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )
          })()}

          <div className="flex items-center justify-center gap-3">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Source : {entry.source === 'manual' ? 'Saisie manuelle' : entry.source === 'paste' ? 'Copier/Coller' : 'API'}
            </p>
            <button onClick={() => setEditing(true)} className="btn-ghost text-xs text-amber-500 dark:text-amber-400">✎ Modifier</button>
          </div>
        </div>
      ) : (
        <div className="card p-12 text-center">
          <p className="text-4xl mb-3">📅</p>
          <p className="text-slate-500 dark:text-slate-400 mb-1">Aucune donnée pour ce jour</p>
          <p className="text-sm text-slate-400 dark:text-slate-500">
            Ajoute tes horaires avec le bouton <strong>+ Ajouter</strong> ou colle ta feuille de temps
          </p>
        </div>
      )}

      {editing && (
        <EntryModal
          entry={entry}
          onClose={() => { setEditing(false); loadEntry() }}
        />
      )}
    </div>
  )
}
