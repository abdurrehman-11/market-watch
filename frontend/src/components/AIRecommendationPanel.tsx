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
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-6">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center">
            <Lightbulb className="w-6 h-6 text-purple-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-purple-900">AI Recommendations</h3>
            <p className="mt-2 text-sm text-purple-700">
              No recommendations available yet. Run scans to collect competitor data and generate actionable insights.
            </p>
            <p className="mt-3 text-xs text-purple-600">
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
    high: 'bg-red-50 border-red-200 text-red-800',
    medium: 'bg-amber-50 border-amber-200 text-amber-800',
    low: 'bg-green-50 border-green-200 text-green-800',
  }

  const severityClass = severityColors[recommendation.severity]

  return (
    <div className="bg-purple-50 border border-purple-200 rounded-xl p-6">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center">
          <Sparkles className="w-6 h-6 text-purple-600" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-lg font-semibold text-purple-900">AI Recommendation</h3>
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${severityClass}`}>
              {recommendation.severity.charAt(0).toUpperCase() + recommendation.severity.slice(1)} Priority
            </span>
          </div>
          <p className="text-purple-800 mb-4">{recommendation.description}</p>
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors">
            {recommendation.action}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}