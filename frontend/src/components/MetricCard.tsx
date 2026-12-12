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
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-600">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          {trend && (
            <p className={clsx(
              'mt-2 text-sm flex items-center gap-1',
              trendUp ? 'text-green-600' : 'text-red-600'
            )}>
              {trendUp ? '↑' : '↓'} {trend}
            </p>
          )}
        </div>
        <div className={clsx('p-3 rounded-lg', iconBg)}>
          {icon}
        </div>
      </div>
    </div>
  )
}