import { useState } from 'react'
import { Layout } from './components/Layout'
import { Dashboard } from './components/Dashboard'
import { ViewMode } from './types'
import { getISODate } from './utils/calculations'
import { ThemeProvider } from './utils/theme'

export default function App() {
  const [view, setView] = useState<ViewMode>('week')
  const [selectedDate, setSelectedDate] = useState('')

  const onNavigate = (v: ViewMode, date?: string) => {
    if (date) setSelectedDate(date)
    setView(v)
  }

  return (
    <ThemeProvider>
      <Layout view={view} onViewChange={setView}>
        <Dashboard view={view} selectedDate={selectedDate} onNavigate={onNavigate} />
      </Layout>
    </ThemeProvider>
  )
}
