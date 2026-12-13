import { clsx } from 'clsx'
import { TrendingUp, AlertCircle, Lightbulb, Shield, Zap } from 'lucide-react'

interface InsightCardProps {
  insight: {
    id: string
    title: string
    explanation: string
    category: string
    severity: 'low' | 'medium' | 'high'
    actionable: boolean
    confidence: number
    created_at: string
  }
}

export function InsightCard({ insight }: InsightCardProps) {
  const severityColors = {
    high: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200',
    medium: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200',
    low: 'bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-800 text-green-800 dark:text-green-200',
  }

  const categoryIcons = {
    price_change: <TrendingUp className="w-4 h-4" />,
    availability_change: <AlertCircle className="w-4 h-4" />,
    strategic_recommendation: <Lightbulb className="w-4 h-4" />,
    competitor_strategy: <Shield className="w-4 h-4" />,
    market_opportunity: <Zap className="w-4 h-4" />,
  }

  const categoryLabels: Record<string, string> = {
    price_change: 'Price Change',
    availability_change: 'Availability',
    strategic_recommendation: 'Strategic',
    competitor_strategy: 'Competitor Strategy',
    market_opportunity: 'Market Opportunity',
  }

  const SeverityIcon = categoryIcons[insight.category as keyof typeof categoryIcons] || <AlertCircle className="w-4 h-4" />
  const severityClass = severityColors[insight.severity] || severityColors.low
  const categoryLabel = categoryLabels[insight.category] || insight.category

  return (
    <div className={clsx('border rounded-lg p-4', severityClass.replace('bg-', 'bg-').replace('border-', 'border-'))}>
      <div className="flex items-start gap-3">
        <div className={clsx('flex-shrink-0 p-1.5 rounded', severityClass.replace('bg-', 'bg-').replace('border-', ''))}>
          {SeverityIcon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100 break-words">{insight.title}</h4>
              <span className={clsx('px-2 py-0.5 text-xs font-medium rounded-full', severityClass)}>
                {insight.severity.charAt(0).toUpperCase() + insight.severity.slice(1)}
              </span>
              <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {categoryLabel}
              </span>
            </div>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{insight.explanation}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>Confidence: {Math.round(insight.confidence * 100)}%</span>
            <span>{new Date(insight.created_at).toLocaleString()}</span>
            {insight.actionable && <span className="text-green-600 dark:text-green-400 font-medium">Actionable</span>}
          </div>
        </div>
      </div>
    </div>
  )
}