import { ViewMode } from '../types'
import { EntryModal } from './EntryModal'
import { PasteModal } from './PasteModal'
import { SettingsModal } from './SettingsModal'
import { useState } from 'react'
import { api } from '../utils/api'
import { useTheme } from '../utils/theme'

interface LayoutProps {
  view: ViewMode
  onViewChange: (v: ViewMode) => void
  children: React.ReactNode
}

const navItems: { id: ViewMode; label: string; icon: string }[] = [
  { id: 'day', label: 'Jour', icon: '📅' },
  { id: 'week', label: 'Semaine', icon: '📊' },
  { id: 'month', label: 'Mois', icon: '📈' },
  { id: 'year', label: 'Année', icon: '📉' },
  { id: 'stats', label: 'Stats', icon: '📊' },
]

function exportCSV() {
  api.timeEntries.list().then(entries => {
    const header = 'Date;Arrivée;Départ midi;Retour;Départ soir;Pause(min);Total(h);Commentaire;Source;Crédit'
    const rows = entries.map(e =>
      [e.date, e.start_morning, e.end_morning, e.start_afternoon, e.end_afternoon, e.break_minutes, e.total_worked.toFixed(2).replace('.', ','), `"${(e.comment || '').replace(/"/g, '""')}"`, e.source, e.start_credit].join(';')
    )
    const blob = new Blob(['\ufeff' + header + '\n' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `zeit-export-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
    URL.revokeObjectURL(url)
  })
}

function exportJSON() {
  api.timeEntries.list().then(entries => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `zeit-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    URL.revokeObjectURL(url)
  })
}

export function Layout({ view, onViewChange, children }: LayoutProps) {
  const [showEntry, setShowEntry] = useState(false)
  const [showPaste, setShowPaste] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const { toggle, theme } = useTheme()

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 dark:bg-slate-800 dark:border-slate-700">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-zeit-600 flex items-center justify-center text-white font-bold text-sm">
              Z
            </div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">Zeit</span>
            <span className="text-xs text-slate-400 hidden sm:inline dark:text-slate-500">Suivi Temps Réel</span>
          </div>

          <nav className="flex items-center gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onViewChange(item.id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
                  ${view === item.id
                    ? 'bg-zeit-50 text-zeit-700 dark:bg-zeit-900 dark:text-zeit-300'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-700'
                  }`}
              >
                <span className="sm:hidden">{item.icon}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button onClick={() => setShowPaste(true)} className="btn-secondary text-xs sm:text-sm">
              <span>📋</span>
              <span className="hidden sm:inline">Coller</span>
            </button>
            <button onClick={() => setShowEntry(true)} className="btn-primary text-xs sm:text-sm">
              <span>+</span>
              <span className="hidden sm:inline">Ajouter</span>
            </button>
            <button onClick={exportJSON} className="btn-ghost text-xs p-1.5" title="Exporter JSON (sauvegarde)">
              💾
            </button>
            <button onClick={exportCSV} className="btn-ghost text-xs p-1.5" title="Exporter CSV">
              📄
            </button>
            <button onClick={toggle} className="btn-ghost text-lg p-1.5" title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}>
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            <button onClick={() => setShowSettings(true)} className="btn-ghost text-lg p-1.5">
              ⚙️
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">
        {children}
      </main>

      {showEntry && <EntryModal onClose={() => setShowEntry(false)} />}
      {showPaste && <PasteModal onClose={() => setShowPaste(false)} />}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  )
}
