import { useState, useEffect } from 'react'
import { WeekStats, ViewMode } from '../types'
import { api } from '../utils/api'
import { formatHours, getISODate, formatDateFR, getWeekNumber, entryKindLabel, entryKindColor } from '../utils/calculations'
import { StatsCard } from './StatsCard'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts'

interface WeekViewProps {
  onNavigate?: (view: ViewMode, date?: string) => void
}

export function WeekView({ onNavigate }: WeekViewProps) {
  const [date, setDate] = useState(getISODate(new Date()))
  const [data, setData] = useState<WeekStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.stats.week(date)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [date])

  const weekNum = getWeekNumber(new Date(date))

  const navWeek = (dir: number) => {
    const d = new Date(date)
    d.setDate(d.getDate() + dir * 7)
    setDate(getISODate(d))
  }

  if (loading) {
    return <div className="card p-8 text-center text-slate-400">Chargement...</div>
  }

  const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

  const target = 7
  const chartData = (data?.days || []).map(d => {
    const dt = new Date(d.date + 'T12:00:00')
    const t = d.entry_type || 'work'
    const fill = (t === 'work' || t === 'mixed')
      ? (d.total_worked >= target ? '#10b981' : d.total_worked >= target * 0.85 ? '#f59e0b' : '#ef4444')
      : entryKindColor(t).dot
    return {
      name: dayNames[dt.getDay()],
      date: formatDateFR(d.date),
      isoDate: d.date,
      heures: d.total_worked,
      target,
      fill,
      entry_type: t,
      day_fraction: d.day_fraction,
    }
  })

  const goToDay = (isoDate: string) => {
    if (onNavigate) onNavigate('day', isoDate)
  }

  const workDays = data?.work_days || 0
  const avgDay = data?.work_avg || 0

  // Weekly balance — realistic estimation
  const weekRemaining = data ? Math.max(0, data.remaining) : 0
  const weekSurplus = data && data.remaining < 0 ? -data.remaining : 0

  const dayNamesFR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
  let remainingCapacity = 0
  let remainingDaysCount = 0
  if (data) {
    for (let d = 1; d <= 5; d++) {
      const dayDate = new Date(data.start + 'T12:00:00')
      dayDate.setDate(dayDate.getDate() + (d - 1))
      const iso = getISODate(dayDate)
      const existing = data.days.find(rd => rd.date === iso)
      if (existing?.end_afternoon) continue // already complete, skip
      // Future day or today with afternoon not done
      remainingDaysCount++
      // Max realistic extra hours for this day
      if (!existing) {
        remainingCapacity += 7 // full day available
      } else {
        // Today: afternoon still available (max ~4h if morning done, else full 7h)
        remainingCapacity += existing.end_morning ? 4.5 : 7
      }
    }
  }
  const feasible = weekRemaining <= remainingCapacity
  // Per-day adjustment if feasible (split evenly, but show total as reference)
  const perDayMin = remainingDaysCount > 0 && feasible
    ? Math.round((weekRemaining / remainingDaysCount) * 60) : 0

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Semaine {weekNum}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {data ? `${formatDateFR(data.start)} → ${formatDateFR(data.end)}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navWeek(-1)} className="btn-ghost px-2">◀</button>
          <button onClick={() => setDate(getISODate(new Date()))} className="btn-ghost text-xs">Cette semaine</button>
          <button onClick={() => navWeek(1)} className="btn-ghost px-2">▶</button>
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <StatsCard
              label="Travail (entreprise)"
              value={formatHours(data.work_hours)}
              sub={`/ ${data.target}h cible`}
              color={data.work_hours >= data.target ? 'emerald' : data.work_hours >= data.target * 0.85 ? 'amber' : 'red'}
              icon="⏱️"
            />
            <StatsCard
              label={data.remaining < 0 ? 'Heures supp' : 'Restant'}
              value={data.remaining < 0 ? `+${formatHours(-data.remaining)}` : data.remaining === 0 ? '✅ Atteint' : formatHours(data.remaining)}
              sub="objectif ajusté (sans congés)"
              color={data.remaining < 0 ? 'emerald' : data.remaining === 0 ? 'emerald' : 'amber'}
              icon="🎯"
            />
            <StatsCard
              label="Moy. travail / jour"
              value={workDays > 0 ? formatHours(avgDay) : '—'}
              sub={data.school_days > 0 ? `+ école: ${formatHours(data.activity_avg)} (${data.activity_days}j)` : `sur ${workDays} jour${workDays > 1 ? 's' : ''}`}
              color="blue"
              icon="📊"
            />
            <StatsCard
              label="Congés / école"
              value={`${data.leave_day_count}j CP`}
              sub={data.school_days > 0 ? `${data.school_days}j école` : 'Aucun jour école'}
              color="slate"
              icon="🌴"
            />
          </div>

          {data && (() => {
            const deficitMin = Math.round(weekRemaining * 60)
            const surplusMin = Math.round(weekSurplus * 60)
            return (
              <div className="card border border-amber-200 dark:border-amber-800 mb-6">
                <div className="card-body">
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wide mb-2">Balance hebdo</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-slate-400 dark:text-slate-500">Objectif</p>
                      <p className="font-semibold dark:text-slate-100">{data.target}h</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 dark:text-slate-500">{weekSurplus > 0 ? 'Avance' : 'Déficit'}</p>
                      <p className={`font-semibold ${weekSurplus > 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {weekSurplus > 0
                          ? `+${formatHours(weekSurplus)}`
                          : `-${formatHours(weekRemaining)}`}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 dark:text-slate-500">Jours restants</p>
                      <p className="font-semibold dark:text-slate-100">{remainingDaysCount}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 dark:text-slate-500">Ajustement / jour</p>
                      <p className={`font-semibold ${!feasible ? 'text-red-500' : perDayMin > 0 ? 'text-amber-500' : 'text-slate-400'}`}>
                        {remainingDaysCount > 0
                          ? (feasible
                              ? (perDayMin > 0 ? `+${perDayMin}min` : '✅ Atteint')
                              : '⚠️ Impossible')
                          : '—'}
                      </p>
                    </div>
                  </div>
                  {feasible && perDayMin > 0 && remainingDaysCount > 0 && (
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
                      Pour atteindre {data.target}h : <strong className="text-amber-500 dark:text-amber-400">+{perDayMin}min</strong> par jour sur les {remainingDaysCount} jours restants
                    </p>
                  )}
                  {!feasible && (
                    <p className="text-xs text-red-500 dark:text-red-400 mt-2">
                      ⚠️ Impossible d'atteindre {data.target}h : il faudrait {deficitMin}min de plus que ce que peut contenir la fin de semaine (max {Math.round(remainingCapacity * 60)}min réalisables)
                    </p>
                  )}
                  {weekSurplus > 0 && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2">
                      ✅ Objectif déjà atteint ! ({surplusMin}min d'avance)
                    </p>
                  )}
                </div>
              </div>
            )
          })()}

          <div className="card mb-6">
            <div className="card-header">
              <h2 className="font-semibold text-sm dark:text-slate-100">Graphique journalier</h2>
            </div>
            <div className="card-body">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={chartData.length > 0 ? chartData : []} onClick={(e) => { if (e?.activePayload?.[0]?.payload?.isoDate) goToDay(e.activePayload[0].payload.isoDate) }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} domain={[0, 'auto']} stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0' }}
                    formatter={(value: number) => formatHours(value)}
                    labelFormatter={(label) => `Jour : ${label}`}
                  />
                  <ReferenceLine y={target} stroke="#64748b" strokeDasharray="5 5" label={{ value: `${target}h`, position: 'right', fontSize: 11, fill: '#94a3b8' }} />
                  <Bar dataKey="heures" radius={[4, 4, 0, 0]} cursor="pointer">
                    {chartData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="font-semibold text-sm dark:text-slate-100">Détail des jours</h2>
            </div>
            <div className="card-body p-0">
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {chartData.map((day, i) => {
                  const realDay = data.days.find(d => formatDateFR(d.date) === day.date)
                  return (
                    <div key={i} onClick={() => { const d = data?.days.find(rd => formatDateFR(rd.date) === day.date); if (d) goToDay(d.date) }} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-medium w-8 dark:text-slate-200">{day.name}</span>
                        <span className="text-xs text-slate-400 dark:text-slate-500">{day.date}</span>
                      </div>
                      {realDay ? (
                        <div className="flex items-center gap-4 text-sm">
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            {realDay.start_morning || '?'}→{realDay.end_morning || '?'}
                            {' '}&{realDay.start_afternoon || '?'}→{realDay.end_afternoon || '?'}
                            {realDay.start_credit && (
                              <span className="ml-1 text-amber-500 dark:text-amber-400">@{realDay.start_credit}</span>
                            )}
                          </span>
                          <div className="flex items-center gap-2">
                            {entryKindLabel(realDay.entry_type, realDay.day_fraction) && (
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${entryKindColor(realDay.entry_type).bg} ${entryKindColor(realDay.entry_type).text}`}>
                                {entryKindLabel(realDay.entry_type, realDay.day_fraction)}
                              </span>
                            )}
                            <span className={`font-semibold ${(realDay.entry_type === 'leave' || realDay.entry_type === 'holiday' || realDay.entry_type === 'sick') ? 'text-violet-600 dark:text-violet-400' : realDay.entry_type === 'school' ? 'text-sky-600 dark:text-sky-400' : realDay.total_worked >= 7 ? 'text-emerald-600 dark:text-emerald-400' : realDay.total_worked >= 6 ? 'text-amber-500 dark:text-amber-400' : 'text-red-500 dark:text-red-400'}`}>
                              {formatHours(realDay.total_worked)}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-300 dark:text-slate-600">—</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
