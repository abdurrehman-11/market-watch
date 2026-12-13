import { clsx } from 'clsx'

interface MetricCardProps {
  title: string
  value: string | number
  icon: React.ReactNode
  iconBg: string
  trend?: string
  trendUp?: boolean
}

export function MetricCard({ title, value, icon, iconBg, trend, trendUp = true }: MetricCardProps) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 sm:p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">{title}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 break-words">{value}</p>
          {trend && (
            <p className={clsx(
              'mt-2 text-sm flex items-center gap-1',
              trendUp ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
            )}>
              {trendUp ? '↑' : '↓'} {trend}
            </p>
          )}
        </div>
        <div className={clsx('p-3 rounded-lg flex-shrink-0', iconBg)}>
          {icon}
        </div>
      </div>
    </div>
  )
}