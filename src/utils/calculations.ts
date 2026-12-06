export function toMinutes(t: string | null | undefined): number {
  if (!t) return 0
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

export function formatHours(hours: number): string {
  const sign = hours < 0 ? '-' : ''
  const abs = Math.abs(hours)
  const totalMinutes = Math.round(abs * 60)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${sign}${h}h${String(m).padStart(2, '0')}`
}

export function formatDuration(hours: number): string {
  const abs = Math.abs(hours)
  const sign = hours < 0 ? '-' : '+'
  return `${sign}${formatHours(abs)}`
}

export function getStatusColor(total: number, target: number): string {
  const ratio = total / target
  if (ratio >= 1) return 'text-emerald-600'
  if (ratio >= 0.85) return 'text-amber-500'
  return 'text-red-500'
}

export function getStatusBg(total: number, target: number): string {
  const ratio = total / target
  if (ratio >= 1) return 'bg-emerald-50 border-emerald-200'
  if (ratio >= 0.85) return 'bg-amber-50 border-amber-200'
  return 'bg-red-50 border-red-200'
}

export function getDayColor(total: number, target: number): string {
  const ratio = total / target
  if (ratio >= 1) return 'bg-emerald-500'
  if (ratio >= 0.85) return 'bg-amber-400'
  return 'bg-red-400'
}

export function getDayColorHex(total: number, target: number): string {
  const ratio = total / target
  if (ratio >= 1) return '#10b981'
  if (ratio >= 0.85) return '#f59e0b'
  return '#ef4444'
}

export function getISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDateFR(dateStr: string): string {
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

export function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

export function getMonthName(m: number): string {
  const names = ['Janvier', 'FÃ©vrier', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'AoÃ»t', 'Septembre', 'Octobre', 'Novembre', 'DÃ©cembre']
  return names[m - 1]
}

export function getDayNameFR(d: number): string {
  const names = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
  return names[d]
}

export function recalcTotalWithCredit(
  startM: string | null | undefined,
  endM: string | null | undefined,
  startA: string | null | undefined,
  endA: string | null | undefined,
  breakMin: number,
  startCredit?: string
): number {
  const toMin = (t: string | null | undefined) => {
    if (!t) return 0
    const [h, m] = t.split(':').map(Number)
    return h * 60 + m
  }

  const effectiveStartM = (startCredit && startM && toMin(startM) < toMin(startCredit)) ? startCredit : startM

  let morning = 0
  if (effectiveStartM && endM) {
    const m = toMin(endM) - toMin(effectiveStartM)
    if (m > 0) morning = m
  }

  let afternoon = 0
  if (startA && endA) {
    const a = toMin(endA) - toMin(startA)
    if (a > 0) afternoon = a
  }

  return Math.round(((morning + afternoon + breakMin) / 60) * 100) / 100
}

export type EntryKind = 'work' | 'leave' | 'school' | 'holiday' | 'sick' | 'mixed'

export function entryKindLabel(type?: string, fraction?: number): string | null {
  switch (type) {
    case 'leave': return fraction && fraction < 1 ? 'CP ½' : 'CP'
    case 'school': return 'École'
    case 'holiday': return 'Férié'
    case 'sick': return fraction && fraction < 1 ? 'Maladie ½' : 'Maladie'
    case 'mixed': return fraction && fraction < 1 ? 'CP ½ + travail' : 'Mixte'
    default: return null
  }
}

export function entryKindColor(type?: string): { bg: string; text: string; border: string; dot: string } {
  switch (type) {
    case 'leave': return { bg: 'bg-violet-100 dark:bg-violet-900/30', text: 'text-violet-700 dark:text-violet-300', border: 'border-violet-200 dark:border-violet-700', dot: '#8b5cf6' }
    case 'school': return { bg: 'bg-sky-100 dark:bg-sky-900/30', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-200 dark:border-sky-700', dot: '#0ea5e9' }
    case 'holiday': return { bg: 'bg-slate-100 dark:bg-slate-700/40', text: 'text-slate-600 dark:text-slate-300', border: 'border-slate-200 dark:border-slate-600', dot: '#94a3b8' }
    case 'sick': return { bg: 'bg-rose-100 dark:bg-rose-900/30', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-200 dark:border-rose-700', dot: '#f43f5e' }
    case 'mixed': return { bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-200 dark:border-amber-700', dot: '#f59e0b' }
    default: return { bg: '', text: '', border: '', dot: '#10b981' }
  }
}

export function isNonWork(type?: string): boolean {
  return type === 'leave' || type === 'holiday' || type === 'sick'
}
