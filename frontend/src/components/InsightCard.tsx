import { clsx } from 'clsx'
import { TrendingUp, TrendingDown, AlertCircle } from 'lucide-react'

interface InsightCardProps {
  insight: {
    id: string
    explanation: string
    severity: string
    actionable: boolean
    created_at: string
  }
}

export function InsightCard({ insight }: InsightCardProps) {
  const severityColors = {
    high: 'bg-red-50 border-red-200 text-red-800',
    medium: 'bg-amber-50 border-amber-200 text-amber-800',
    low: 'bg-green-50 border-green-200 text-green-800',
  }

  const severityIcons = {
    high: <TrendingUp className="w-4 h-4" />,
    medium: <AlertCircle className="w-4 h-4" />,
    low: <TrendingDown className="w-4 h-4" />,
  }

  const SeverityIcon = severityIcons[insight.severity as keyof typeof severityIcons] || <AlertCircle className="w-4 h-4" />
  const severityClass = severityColors[insight.severity as keyof typeof severityColors] || severityColors.low

  return (
    <div className={clsx('border rounded-lg p-4', severityClass.replace('bg-', 'bg-').replace('border-', 'border-'))}>
      <div className="flex items-start gap-3">
        <div className={clsx('flex-shrink-0 p-1.5 rounded', severityClass.replace('bg-', 'bg-').replace('border-', ''))}>
          {SeverityIcon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-900">{insight.explanation}</p>
            <span className={clsx('px-2 py-0.5 text-xs font-medium rounded-full', severityClass)}>
              {insight.severity.charAt(0).toUpperCase() + insight.severity.slice(1)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {new Date(insight.created_at).toLocaleString()}
            {insight.actionable && <span className="mx-2">·</span>}
            {insight.actionable && <span className="text-green-600 font-medium">Actionable</span>}
          </p>
        </div>
      </div>
    </div>
  )
}