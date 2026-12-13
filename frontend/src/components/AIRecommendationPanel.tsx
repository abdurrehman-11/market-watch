import { Lightbulb, Sparkles, ArrowRight } from 'lucide-react'

interface AIRecommendationPanelProps {
  insights: Array<{
    id: string
    explanation: string
    severity: string
    actionable: boolean
    created_at: string
  }>
}

export function AIRecommendationPanel({ insights }: AIRecommendationPanelProps) {
  const actionableInsights = insights.filter(i => i.actionable)
  const hasRecommendation = actionableInsights.length > 0

  if (!hasRecommendation) {
    return (
      <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-xl p-6">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
            <Lightbulb className="w-6 h-6 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-purple-900 dark:text-purple-200">AI Recommendations</h3>
            <p className="mt-2 text-sm text-purple-700 dark:text-purple-300">
              No recommendations available yet. Run scans to collect competitor data and generate actionable insights.
            </p>
            <p className="mt-3 text-xs text-purple-600 dark:text-purple-400">
              Recommendations will appear here once sufficient monitoring data exists and the AI detects meaningful patterns.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const recommendation = {
    title: 'Adjust Pricing Strategy',
    description: `Based on ${actionableInsights.length} actionable insight${actionableInsights.length > 1 ? 's' : ''}, consider adjusting prices for ${actionableInsights[0].explanation.split(' ').slice(0, 5).join(' ')}... to remain competitive.`,
    action: 'Review pricing',
    severity: 'medium' as const,
  }

  const severityColors = {
    high: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200',
    medium: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200',
    low: 'bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-800 text-green-800 dark:text-green-200',
  }

  const severityClass = severityColors[recommendation.severity]

  return (
    <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-xl p-6">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
          <Sparkles className="w-6 h-6 text-purple-600 dark:text-purple-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <h3 className="text-lg font-semibold text-purple-900 dark:text-purple-200">AI Recommendation</h3>
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${severityClass}`}>
              {recommendation.severity.charAt(0).toUpperCase() + recommendation.severity.slice(1)} Priority
            </span>
          </div>
          <p className="text-purple-800 dark:text-purple-200 mb-4">{recommendation.description}</p>
          <button className="inline-flex min-h-11 items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors">
            {recommendation.action}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}