export type EntryType = 'work' | 'leave' | 'school' | 'holiday' | 'sick' | 'mixed'

export interface TimeEntry {
  id: number
  date: string
  start_morning: string | null
  end_morning: string | null
  start_afternoon: string | null
  end_afternoon: string | null
  break_minutes: number
  total_worked: number
  comment: string
  source: 'manual' | 'paste' | 'api'
  start_credit: string | null
  entry_type: EntryType
  day_fraction: number
  created_at: string
  updated_at: string
}

export interface WorkSummary {
  work_hours: number
  school_hours: number
  leave_hours: number
  work_days: number
  school_days: number
  leave_days: number
  mixed_days: number
  leave_day_count: number
  activity_hours: number
  activity_days: number
  work_avg: number
  activity_avg: number
  credited_leave_hours: number
  covered_hours: number
}

export interface WeekStats extends WorkSummary {
  start: string
  end: string
  days: TimeEntry[]
  total_worked: number
  target: number
  remaining: number
}

export interface MonthStats extends WorkSummary {
  year: number
  month: number
  days: TimeEntry[]
  total_worked: number
  worked_days: number
  working_days: number
  adjusted_working_days: number
  daily_target: number
  theoretical: number
  remaining: number
  total_bonus: number
  absence_days: number
}

export interface MonthYearStat {
  total_worked: number
  days: number
  work_days: number
  school_days: number
  leave_days: number
  mixed_days: number
  leave_day_count: number
  work_hours: number
  school_hours: number
  leave_hours: number
  work_avg: number
  activity_avg: number
  working_days: number
  adjusted_working_days: number
  theoretical: number
  remaining: number
}

export interface YearStats extends WorkSummary {
  year: number
  total_worked: number
  monthly: Record<string, MonthYearStat>
  daily_target: number
  total_bonus: number
  leave_by_type: { leave: number; holiday: number; sick: number; school: number }
}

export interface ParsedEntry {
  date: string
  start_morning: string | null
  end_morning: string | null
  start_afternoon: string | null
  end_afternoon: string | null
  total_worked: number
  comment: string
  source: string
  start_credit?: string
  existing_credit?: string | null
  entry_type?: EntryType
  day_fraction?: number
}

export interface DayOfWeekStat {
  day: number
  label: string
  avg: number
  count: number
  total: number
  avg_activity: number
  count_activity: number
}

export interface MonthlyTrendStat {
  month: string
  label: string
  total: number
  workingDays: number
  target: number
  work_hours: number
  school_hours: number
  leave_day_count: number
  work_avg: number
}

export interface AdvancedStats extends WorkSummary {
  totalDays: number
  totalHours: number
  avgDaily: number
  avgActivity: number
  dayOfWeekAverages: DayOfWeekStat[]
  monthlyTrend: MonthlyTrendStat[]
  morningTotal: number
  afternoonTotal: number
  arrivalAvg: string | null
  departureAvg: string | null
  currentStreak: number
  bestStreak: number
  totalBonus: number
  overtimeTotal: number
  leave_by_type: { leave: number; holiday: number; sick: number; school: number }
}

export type ViewMode = 'day' | 'week' | 'month' | 'year' | 'stats'
