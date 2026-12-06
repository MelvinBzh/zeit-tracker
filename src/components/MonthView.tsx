import { useState, useEffect } from 'react'
import { MonthStats, ViewMode } from '../types'
import { api } from '../utils/api'
import { formatHours, getMonthName, getISODate, entryKindLabel, entryKindColor, isNonWork } from '../utils/calculations'
import { StatsCard } from './StatsCard'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts'

interface MonthViewProps {
  onNavigate?: (view: ViewMode, date?: string) => void
}

export function MonthView({ onNavigate }: MonthViewProps) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [data, setData] = useState<MonthStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.stats.month(year, month)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [year, month])

  const goToDay = (isoDate: string) => {
    if (onNavigate) onNavigate('day', isoDate)
  }

  const navMonth = (dir: number) => {
    let m = month + dir
    let y = year
    if (m > 12) { m = 1; y++ }
    if (m < 1) { m = 12; y-- }
    setMonth(m)
    setYear(y)
  }

  const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
  const daysInMonth = new Date(year, month, 0).getDate()

  if (loading) {
    return <div className="card p-8 text-center text-slate-400 dark:text-slate-500">Chargement...</div>
  }

  const target = data?.daily_target || 7
  const calendarDays = []
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const dayOfWeek = new Date(year, month - 1, d).getDay()
    const entry = data?.days.find(e => e.date === dateStr)
    calendarDays.push({ day: d, date: dateStr, entry, isWeekend: dayOfWeek === 0 || dayOfWeek === 6 })
  }

  const firstDayOfMonth = new Date(year, month - 1, 1).getDay()
  const emptyStart = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1
  const weekDays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

  const chartData = data?.days
    .filter(d => (d.total_worked || 0) > 0)
    .map(d => {
      const t = d.entry_type || 'work'
      const color = t === 'work' || t === 'mixed'
        ? (d.total_worked >= target ? '#10b981' : d.total_worked >= target * 0.85 ? '#f59e0b' : '#ef4444')
        : entryKindColor(t).dot
      return {
        name: d.date.slice(8),
        isoDate: d.date,
        heures: d.total_worked,
        fill: color,
      }
    }) || []

  const ratio = data && data.theoretical > 0 ? (data.work_hours + data.school_hours) / data.theoretical : 0

  const cellStyle = (entry: NonNullable<typeof calendarDays[0]['entry']> | undefined, isWeekend: boolean) => {
    if (!entry) return isWeekend ? 'bg-slate-50 dark:bg-slate-800/50' : 'bg-white dark:bg-slate-800'
    const t = entry.entry_type || 'work'
    if (t === 'leave') return 'bg-violet-100 dark:bg-violet-900/30'
    if (t === 'school') return 'bg-sky-100 dark:bg-sky-900/30'
    if (t === 'holiday') return 'bg-slate-100 dark:bg-slate-700/40'
    if (t === 'sick') return 'bg-rose-100 dark:bg-rose-900/30'
    if (t === 'mixed') return 'bg-amber-100 dark:bg-amber-900/30'
    // work
    if (entry.total_worked >= target) return 'bg-emerald-100 dark:bg-emerald-900/30'
    if (entry.total_worked >= target * 0.85) return 'bg-amber-100 dark:bg-amber-900/30'
    return 'bg-red-100 dark:bg-red-900/30'
  }

  const hoursColor = (entry: NonNullable<typeof calendarDays[0]['entry']>) => {
    const t = entry.entry_type || 'work'
    if (t === 'leave') return 'text-violet-600 dark:text-violet-400'
    if (t === 'school') return 'text-sky-600 dark:text-sky-400'
    if (t === 'holiday') return 'text-slate-500 dark:text-slate-400'
    if (t === 'sick') return 'text-rose-600 dark:text-rose-400'
    if (t === 'mixed') return 'text-amber-700 dark:text-amber-400'
    if (entry.total_worked >= target) return 'text-emerald-600 dark:text-emerald-400'
    if (entry.total_worked >= target * 0.85) return 'text-amber-600 dark:text-amber-400'
    return 'text-red-600 dark:text-red-400'
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {getMonthName(month)} {year}
          </h1>
          <select value={month} onChange={e => setMonth(parseInt(e.target.value))} className="text-sm border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-1 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200">
            {monthNames.map((name, i) => (<option key={i} value={i + 1}>{name}</option>))}
          </select>
          <select value={year} onChange={e => setYear(parseInt(e.target.value))} className="text-sm border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-1 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200">
            {Array.from({ length: 10 }, (_, i) => now.getFullYear() - 5 + i).map(y => (<option key={y} value={y}>{y}</option>))}
          </select>
          <p className="text-sm text-slate-500 dark:text-slate-400 hidden sm:inline">{data?.work_days || 0} j travail</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navMonth(-1)} className="btn-ghost px-2">◀</button>
          <button onClick={() => { setYear(now.getFullYear()); setMonth(now.getMonth() + 1) }} className="btn-ghost text-xs">Ce mois</button>
          <button onClick={() => navMonth(1)} className="btn-ghost px-2">▶</button>
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
            <StatsCard
              label="Travail (entreprise)"
              value={formatHours(data.work_hours)}
              sub={`+ école ${formatHours(data.school_hours)} = ${formatHours(data.work_hours + data.school_hours)} / ${formatHours(data.theoretical)} objectif`}
              color={ratio >= 1 ? 'emerald' : ratio >= 0.85 ? 'amber' : 'red'}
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
              value={data.work_days > 0 ? formatHours(data.work_avg) : '—'}
              sub={`sur ${data.work_days} jour${data.work_days > 1 ? 's' : ''} travaillés`}
              color="blue"
              icon="📊"
            />
            <StatsCard
              label="Moy. activité (avec école)"
              value={data.activity_days > 0 ? formatHours(data.activity_avg) : '—'}
              sub={`${formatHours(data.activity_hours)} sur ${data.activity_days} j`}
              color="blue"
              icon="🎓"
            />
            <StatsCard
              label="Absences (CP/fériés)"
              value={`${data.leave_day_count} j`}
              sub={data.leave_hours > 0 ? `${formatHours(data.leave_hours)} enregistrées` : 'Congés payés / absences'}
              color="slate"
              icon="🌴"
            />
            <StatsCard
              label="École / fériés"
              value={`${data.school_days} j école`}
              sub={`${data.working_days} ouvrables · ${data.absence_days} j absence${data.total_bonus > 0 ? ` · +${formatHours(data.total_bonus)} bonus` : ''}`}
              color="slate"
              icon="🏫"
            />
          </div>

          <div className="card mb-6">
            <div className="card-header flex items-center justify-between gap-4 flex-wrap">
              <h2 className="font-semibold text-sm">Calendrier mensuel</h2>
              <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />Travail</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />École</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-violet-400 inline-block" />CP / absence</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />CP ½ + travail</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" />Férié</span>
              </div>
            </div>
            <div className="card-body">
              <div className="grid grid-cols-7 gap-1">
                {weekDays.map(d => (
                  <div key={d} className="text-center text-xs text-slate-400 dark:text-slate-500 font-medium py-1">{d}</div>
                ))}
                {Array.from({ length: emptyStart }).map((_, i) => (
                  <div key={`e${i}`} />
                ))}
                {calendarDays.map((d) => {
                  const label = d.entry ? entryKindLabel(d.entry.entry_type, d.entry.day_fraction) : null
                  return (
                    <div
                      key={d.day}
                      onClick={() => d.entry && goToDay(d.date)}
                      className={`min-h-[64px] rounded-lg flex flex-col items-center justify-center text-sm relative p-1 ${cellStyle(d.entry, d.isWeekend)}
                        ${d.entry ? 'cursor-pointer hover:ring-2 hover:ring-zeit-300 dark:hover:ring-zeit-600 transition-all' : ''}`}
                      title={label || undefined}
                    >
                      <span className={`text-xs font-medium ${d.isWeekend ? 'text-slate-300 dark:text-slate-600' : 'text-slate-600 dark:text-slate-300'}`}>
                        {d.day}
                      </span>
                      {label && (
                        <span className={`text-[9px] font-semibold leading-tight mt-0.5 px-1 rounded ${hoursColor(d.entry!)} `}>
                          {label}
                        </span>
                      )}
                      {d.entry && (d.entry.total_worked || 0) > 0 && (
                        <span className={`text-[10px] font-semibold mt-0.5 ${hoursColor(d.entry)}`}>
                          {formatHours(d.entry.total_worked)}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {chartData.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h2 className="font-semibold text-sm dark:text-slate-100">Évolution journalière</h2>
                <p className="text-xs text-slate-400 mt-0.5">Les jours CP/école/fériés sont colorés par catégorie, pas par performance travail.</p>
              </div>
              <div className="card-body">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData} onClick={(e) => { const p = (e as any)?.activePayload?.[0]?.payload; if (p?.isoDate) goToDay(p.isoDate) }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={2} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0' }}
                      formatter={(value: number) => formatHours(value)}
                      labelFormatter={(label) => `Jour ${label}`}
                    />
                    <ReferenceLine y={target} stroke="#64748b" strokeDasharray="5 5" />
                    <Bar dataKey="heures" radius={[3, 3, 0, 0]} cursor="pointer">
                      {chartData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
