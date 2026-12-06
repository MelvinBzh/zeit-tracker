import { useState, useEffect } from 'react'
import { AdvancedStats, ViewMode } from '../types'
import { api } from '../utils/api'
import { formatHours, getDayColorHex } from '../utils/calculations'
import { StatsCard } from './StatsCard'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine, PieChart, Pie, Legend } from 'recharts'

interface StatsViewProps {
  onNavigate?: (view: ViewMode, date?: string) => void
}

export function StatsView({ onNavigate }: StatsViewProps) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [data, setData] = useState<AdvancedStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.stats.advanced(year)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [year])

  if (loading) {
    return <div className="card p-8 text-center text-slate-400 dark:text-slate-500">Chargement...</div>
  }

  if (!data) {
    return <div className="card p-8 text-center text-slate-400 dark:text-slate-500">Aucune donnée</div>
  }

  const pieData = [
    { name: 'Matin', value: data.morningTotal, fill: '#6366f1' },
    { name: 'Après-midi', value: data.afternoonTotal, fill: '#f59e0b' },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Statistiques avancées</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Analyse de l'année {year}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setYear(year - 1)} className="btn-ghost px-2">◀</button>
          <button onClick={() => setYear(now.getFullYear())} className="btn-ghost text-xs">Cette année</button>
          <button onClick={() => setYear(year + 1)} className="btn-ghost px-2">▶</button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        <StatsCard label="Jours travail (entreprise)" value={`${data.work_days}`} sub={`${data.school_days}j école · ${data.leave_day_count}j congés`} color="blue" icon="📆" />
        <StatsCard label="Heures travail" value={formatHours(data.work_hours)} sub={`activité: ${formatHours(data.activity_hours)}`} color="blue" icon="⏱️" />
        <StatsCard label="Moy. travail / jour" value={formatHours(data.avgDaily)} sub="hors congés & école" color={data.avgDaily >= 7 ? 'emerald' : data.avgDaily >= 6 ? 'amber' : 'red'} icon="📊" />
        <StatsCard label="Moy. activité / jour" value={formatHours(data.avgActivity)} sub="travail + école" color={data.avgActivity >= 7 ? 'emerald' : data.avgActivity >= 6 ? 'amber' : 'red'} icon="🎓" />
        <StatsCard label="Série actuelle" value={`${data.currentStreak}j`} sub={`Meilleure: ${data.bestStreak}j`} color="blue" icon="🔥" />
        <StatsCard label="Congés pris" value={`${data.leave_day_count}j`} sub={`${data.school_days}j école`} color="slate" icon="🌴" />
      </div>
      <div className="mb-6 space-y-1">
        {data.totalBonus > 0 && (
          <p className="text-xs text-slate-400 dark:text-slate-500">
            ⏰ <strong>{formatHours(data.totalBonus)}</strong> de badgeages non comptés (crédit début de journée)
          </p>
        )}
        <p className="text-xs text-slate-400 dark:text-slate-500">
          {data.overtimeTotal >= 0
            ? <>➕ <strong>{formatHours(data.overtimeTotal)}</strong> d'heures supplémentaires effectuées sur {data.totalDays} jours</>
            : <>➖ <strong>{formatHours(-data.overtimeTotal)}</strong> de déficit sur {data.totalDays} jours</>}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-sm dark:text-slate-100">Moyenne par jour de semaine</h2>
          </div>
          <div className="card-body">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.dayOfWeekAverages}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" domain={[0, 'auto']} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0' }}
                  formatter={(value: number) => formatHours(value)}
                />
                <ReferenceLine y={7} stroke="#64748b" strokeDasharray="5 5" label={{ value: '7h', position: 'right', fontSize: 11, fill: '#94a3b8' }} />
                <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                  {data.dayOfWeekAverages.map((d, i) => (
                    <Cell key={i} fill={getDayColorHex(d.avg, 7)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-sm dark:text-slate-100">Répartition matin / après-midi</h2>
          </div>
          <div className="card-body flex items-center justify-center">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name} ${formatHours(value)}`}>
                  {pieData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0' }}
                  formatter={(value: number) => formatHours(value)}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card mb-6">
        <div className="card-header">
          <h2 className="font-semibold text-sm dark:text-slate-100">Tendance mensuelle</h2>
        </div>
        <div className="card-body">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data.monthlyTrend.filter(m => m.total > 0 || m.workingDays > 0)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" domain={[0, 'auto']} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0' }}
                formatter={(value: number) => formatHours(value)}
              />
              <Bar dataKey="total" radius={[4, 4, 0, 0]} name="Travaillé">
                {data.monthlyTrend.filter(m => m.total > 0 || m.workingDays > 0).map((m, i) => (
                  <Cell key={i} fill={m.total >= m.target ? '#10b981' : m.total >= m.target * 0.85 ? '#f59e0b' : '#ef4444'} />
                ))}
              </Bar>
              <ReferenceLine y={140} stroke="#64748b" strokeDasharray="5 5" label={{ value: '~140h', position: 'right', fontSize: 11, fill: '#94a3b8' }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-sm dark:text-slate-100">Arrivée moyenne</h2>
          </div>
          <div className="card-body">
            <p className="text-3xl font-bold text-zeit-600 dark:text-zeit-400">{data.arrivalAvg || '—'}</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Heure d'arrivée moyenne sur l'année</p>
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-sm dark:text-slate-100">Départ moyen</h2>
          </div>
          <div className="card-body">
            <p className="text-3xl font-bold text-zeit-600 dark:text-zeit-400">{data.departureAvg || '—'}</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Heure de départ moyenne sur l'année</p>
          </div>
        </div>
      </div>
    </div>
  )
}
