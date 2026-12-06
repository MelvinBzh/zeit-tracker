import { ViewMode } from '../types'
import { DayView } from './DayView'
import { WeekView } from './WeekView'
import { MonthView } from './MonthView'
import { YearView } from './YearView'
import { StatsView } from './StatsView'

interface DashboardProps {
  view: ViewMode
  selectedDate: string
  onNavigate: (view: ViewMode, date?: string) => void
}

export function Dashboard({ view, selectedDate, onNavigate }: DashboardProps) {
  switch (view) {
    case 'day':
      return <DayView key={selectedDate || 'today'} initialDate={selectedDate} onNavigate={onNavigate} />
    case 'week':
      return <WeekView onNavigate={onNavigate} />
    case 'month':
      return <MonthView onNavigate={onNavigate} />
    case 'year':
      return <YearView onNavigate={onNavigate} />
    case 'stats':
      return <StatsView onNavigate={onNavigate} />
  }
}
