import { useState, useEffect } from 'react'
import { YearStats, ViewMode } from '../types'
import { api } from '../utils/api'
import { formatHours, getMonthName } from '../utils/calculations'
import { StatsCard } from './StatsCard'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts'

interface YearViewProps {
  onNavigate?: (view: ViewMode, date?: string) => void
}

export function YearView({ onNavigate }: YearViewProps) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [data, setData] = useState<YearStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.stats.year(year)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [year])

  if (loading) {
    return <div className="card p-8 text-center text-slate-400">Chargement...</div>
  }

  const sortedMonths = data
    ? Object.entries(data.monthly).sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
    : []

  const monthsWithWork = sortedMonths.filter(([, m]) => m.work_days > 0)
  const avgMonthWork = monthsWithWork.length > 0
    ? (data?.work_hours || 0) / monthsWithWork.length
    : 0

  const totalTheoretical = sortedMonths.reduce((s, [, m]) => s + (m.theoretical || 0), 0)
  const totalDone = (data?.work_hours || 0) + (data?.school_hours || 0)
  const yearlyRemaining = totalDone - totalTheoretical
  const ratio = totalTheoretical > 0 ? totalDone / totalTheoretical : 0

  const chartData = data
    ? sortedMonths.map(([m, d]) => {
        const target = d.theoretical || (d.adjusted_working_days * (data.daily_target || 7))
        const done = (d.work_hours || 0) + (d.school_hours || 0)
        const r = target > 0 ? done / target : 0
        return {
          name: getMonthName(parseInt(m)).slice(0, 3),
          heures: d.work_hours,
          ecole: d.school_hours,
          target,
          fill: r >= 1 ? '#10b981' : r >= 0.85 ? '#f59e0b' : d.work_hours > 0 ? '#ef4444' : '#cbd5e1',
        }
      })
    : []

  const avgMonthlyTarget = monthsWithWork.length > 0
    ? sortedMonths.filter(([, m]) => m.work_days > 0).reduce((s, [, m]) => s + m.theoretical, 0) / monthsWithWork.length
    : (data?.daily_target || 7) * 20

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{year}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Vue annuelle · moyennes calculées sur le travail entreprise</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setYear(year - 1)} className="btn-ghost px-2">◀</button>
          <button onClick={() => setYear(now.getFullYear())} className="btn-ghost text-xs">Cette année</button>
          <button onClick={() => setYear(year + 1)} className="btn-ghost px-2">▶</button>
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
            <StatsCard
              label="Travail (entreprise)"
              value={formatHours(data.work_hours)}
              sub={`+ école ${formatHours(data.school_hours)} = ${formatHours(data.work_hours + data.school_hours)} · ${yearlyRemaining < 0 ? `${formatHours(-yearlyRemaining)} restant` : `+${formatHours(yearlyRemaining)} supp`}`}
              color={ratio >= 1 ? 'emerald' : ratio >= 0.85 ? 'amber' : 'red'}
              icon="⏱️"
            />
            <StatsCard
              label="Moy. travail / jour"
              value={data.work_days > 0 ? formatHours(data.work_avg) : '—'}
              sub={`sur ${data.work_days} jours`}
              color="blue"
              icon="📊"
            />
            <StatsCard
              label="Moy. activité / jour"
              value={data.activity_days > 0 ? formatHours(data.activity_avg) : '—'}
              sub={`travail + école (${data.activity_days} j)`}
              color="blue"
              icon="🎓"
            />
            <StatsCard
              label="Moy. mensuelle (travail)"
              value={formatHours(avgMonthWork)}
              sub={`${monthsWithWork.length} mois avec travail`}
              color="blue"
              icon="📈"
            />
            <StatsCard
              label="Congés pris"
              value={`${data.leave_day_count} j`}
              sub={`${formatHours(data.leave_hours)} enregistrées`}
              color="slate"
              icon="🌴"
            />
            <StatsCard
              label="École"
              value={`${data.school_days} j`}
              sub={`${formatHours(data.school_hours)} (hors moy. travail)`}
              color="slate"
              icon="🏫"
            />
          </div>

          {data.total_bonus > 0 && (
            <p className="text-xs text-slate-400 dark:text-slate-500 -mt-3 mb-4">
              ⏰ <strong>{formatHours(data.total_bonus)}</strong> de badgeages avant crédit non comptés dans le total travaillé
            </p>
          )}

          <div className="card">
            <div className="card-header">
              <h2 className="font-semibold text-sm dark:text-slate-100">Répartition mensuelle (heures entreprise)</h2>
              <p className="text-xs text-slate-400 mt-0.5">La ligne de référence = objectif mensuel ajusté (jours ouvrables − congés)</p>
            </div>
            <div className="card-body">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0' }}
                    formatter={(value: number, name: string) => {
                      if (name === 'heures') return [formatHours(value), 'Travail']
                      if (name === 'ecole') return [formatHours(value), 'École']
                      return [value, name]
                    }}
                  />
                  <ReferenceLine y={avgMonthlyTarget} stroke="#64748b" strokeDasharray="5 5" />
                  <Bar dataKey="heures" radius={[4, 4, 0, 0]} name="heures">
                    {chartData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card mt-6">
            <div className="card-header flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h2 className="font-semibold text-sm dark:text-slate-100">Détail mensuel</h2>
                <p className="text-xs text-slate-400 mt-0.5">« Moy. travail » exclut congés et école. « Moy. activité » inclut l'école.</p>
              </div>
            </div>
            <div className="card-body p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-700">
                    <th className="text-left font-medium px-5 py-2">Mois</th>
                    <th className="text-right font-medium px-3 py-2">Travail</th>
                    <th className="text-right font-medium px-3 py-2">École</th>
                    <th className="text-right font-medium px-3 py-2">Congés</th>
                    <th className="text-right font-medium px-3 py-2">J. travail</th>
                    <th className="text-right font-medium px-3 py-2">Moy. travail</th>
                    <th className="text-right font-medium px-3 py-2">Moy. activité</th>
                    <th className="text-right font-medium px-5 py-2">Objectif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {sortedMonths.map(([m, d]) => {
                    const done = d.work_hours + d.school_hours
                    const r = d.theoretical > 0 ? done / d.theoretical : 0
                    return (
                      <tr key={m} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-2.5 font-medium dark:text-slate-200">{getMonthName(parseInt(m))}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-800 dark:text-slate-100">{d.work_hours > 0 ? formatHours(d.work_hours) : <span className="text-slate-300">—</span>}</td>
                        <td className="px-3 py-2.5 text-right text-sky-600 dark:text-sky-400">{d.school_days > 0 ? `${d.school_days}j · ${formatHours(d.school_hours)}` : <span className="text-slate-300">—</span>}</td>
                        <td className="px-3 py-2.5 text-right text-violet-600 dark:text-violet-400">{d.leave_day_count > 0 ? `${d.leave_day_count}j` : <span className="text-slate-300">—</span>}</td>
                        <td className="px-3 py-2.5 text-right text-slate-500 dark:text-slate-400">{d.work_days || '—'}</td>
                        <td className="px-3 py-2.5 text-right text-slate-700 dark:text-slate-300">{d.work_days > 0 ? formatHours(d.work_avg) : <span className="text-slate-300">—</span>}</td>
                        <td className="px-3 py-2.5 text-right text-slate-500 dark:text-slate-400">{d.activity_days > 0 ? formatHours(d.activity_avg) : <span className="text-slate-300">—</span>}</td>
                        <td className={`px-5 py-2.5 text-right font-medium ${d.theoretical === 0 ? 'text-slate-300' : r >= 1 ? 'text-emerald-600 dark:text-emerald-400' : r >= 0.85 ? 'text-amber-500' : 'text-red-500'}`}>
                          {d.theoretical > 0 ? (d.remaining <= 0 ? `+${formatHours(-d.remaining)}` : `-${formatHours(d.remaining)}`) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card mt-6">
            <div className="card-header">
              <h2 className="font-semibold text-sm dark:text-slate-100">Congés & absences (année)</h2>
              <p className="text-xs text-slate-400 mt-0.5">Les congés sont exclus du temps travaillé et neutralisés dans l'objectif.</p>
            </div>
            <div className="card-body">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg bg-violet-50 dark:bg-violet-900/20 p-3">
                  <p className="text-xs text-violet-600 dark:text-violet-400 font-medium">Congés payés</p>
                  <p className="text-lg font-bold text-violet-700 dark:text-violet-300">{(data as any).leave_by_type?.leave ?? data.leave_day_count} j</p>
                </div>
                <div className="rounded-lg bg-sky-50 dark:bg-sky-900/20 p-3">
                  <p className="text-xs text-sky-600 dark:text-sky-400 font-medium">École / formation</p>
                  <p className="text-lg font-bold text-sky-700 dark:text-sky-300">{data.school_days} j</p>
                </div>
                <div className="rounded-lg bg-slate-100 dark:bg-slate-700/40 p-3">
                  <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">Jours fériés</p>
                  <p className="text-lg font-bold text-slate-700 dark:text-slate-200">{(data as any).leave_by_type?.holiday ?? '—'} j</p>
                </div>
                <div className="rounded-lg bg-rose-50 dark:bg-rose-900/20 p-3">
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">Maladie / autre</p>
                  <p className="text-lg font-bold text-rose-700 dark:text-rose-300">{(data as any).leave_by_type?.sick ?? 0} j</p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
