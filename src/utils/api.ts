const BASE = '/api'

async function req<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error || 'API error')
  }
  return res.json()
}

export const api = {
  timeEntries: {
    list: (start?: string, end?: string) => {
      const params = new URLSearchParams()
      if (start) params.set('start', start)
      if (end) params.set('end', end)
      return req<import('../types').TimeEntry[]>(`/time-entries?${params}`)
    },
    get: (date: string) => req<import('../types').TimeEntry>(`/time-entries/${date}`),
    save: (data: Partial<import('../types').TimeEntry>) =>
      req<import('../types').TimeEntry>('/time-entries', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    delete: (date: string) =>
      req<{ ok: boolean }>(`/time-entries/${date}`, { method: 'DELETE' }),
    parsePaste: (text: string) =>
      req<import('../types').ParsedEntry[]>('/time-entries/parse-paste', {
        method: 'POST',
        body: JSON.stringify({ text }),
      }),
    batchSave: (entries: import('../types').ParsedEntry[]) =>
      req<{ ok: boolean; count: number }>('/time-entries/batch-save', {
        method: 'POST',
        body: JSON.stringify({ entries }),
      }),
  },
  stats: {
    week: (date: string) => req<import('../types').WeekStats>(`/stats/week/${date}`),
    month: (year: number, month: number) =>
      req<import('../types').MonthStats>(`/stats/month/${year}/${month}`),
    year: (year: number) => req<import('../types').YearStats>(`/stats/year/${year}`),
    advanced: (year?: number) =>
      req<import('../types').AdvancedStats>(`/stats/advanced${year ? `?year=${year}` : ''}`),
    settings: () => req<Record<string, string>>('/stats/settings'),
    updateSettings: (s: { daily_target?: string; weekly_target?: string; start_credit?: string }) =>
      req<Record<string, string>>('/stats/settings', {
        method: 'PUT',
        body: JSON.stringify(s),
      }),
  },
}
