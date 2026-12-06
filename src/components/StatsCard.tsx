interface StatsCardProps {
  label: string
  value: string
  sub?: string
  color?: 'emerald' | 'amber' | 'red' | 'blue'
  icon?: string
}

const colors = {
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-300',
  amber: 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-900/30 dark:border-amber-800 dark:text-amber-300',
  red: 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/30 dark:border-red-800 dark:text-red-300',
  blue: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300',
}

const iconColors = {
  emerald: 'text-emerald-500',
  amber: 'text-amber-500',
  red: 'text-red-500',
  blue: 'text-blue-500',
}

export function StatsCard({ label, value, sub, color = 'blue', icon }: StatsCardProps) {
  return (
    <div className={`card border ${colors[color]} p-4`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium opacity-70">{label}</p>
          <p className="text-2xl font-bold mt-0.5">{value}</p>
          {sub && <p className="text-xs mt-1 opacity-60">{sub}</p>}
        </div>
        {icon && <span className={`text-xl ${iconColors[color]}`}>{icon}</span>}
      </div>
    </div>
  )
}
