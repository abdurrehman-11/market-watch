import { useState, useEffect, useCallback } from 'react'
import { 
  Bell, 
  Play, 
  Loader2,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Info,
  RefreshCw,
  Users,
  DollarSign,
  Clock,
  Lightbulb,
  History,
} from 'lucide-react'
import { clsx } from 'clsx'
import { api, Business, Competitor, ProductSnapshot, Change, Insight, InsightGenerate, ScanRunResponse } from '../lib/api'
import { PriceTrendsChart } from '../components/charts/PriceTrendsChart'
import { MetricCard } from '../components/MetricCard'
import { InsightCard } from '../components/InsightCard'
import { CompetitorCard } from '../components/CompetitorCard'
import { AIRecommendationPanel } from '../components/AIRecommendationPanel'
import { EmptyState } from '../components/EmptyState'

interface DashboardData {
  businesses: Business[]
  competitors: Competitor[]
  snapshots: ProductSnapshot[]
  changes: Change[]
  insights: Insight[]
  scanRuns: ScanRunResponse[]
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false)
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null)
  const [scanMessage, setScanMessage] = useState<string | null>(null)

  const fetchDashboardData = useCallback(async () => {
    if (!selectedBusinessId) {
      // Still need businesses for the selector
      const businesses = await api.businesses.list()
      if (businesses.length > 0) {
        setSelectedBusinessId(businesses[0].id)
      }
      setData({ businesses, competitors: [], snapshots: [], changes: [], insights: [], scanRuns: [] })
      setIsLoading(false)
      return
    }

    try {
      setIsLoading(true)
      setError(null)
      const [businesses, competitors, snapshots, changes, insights, scanRuns] = await Promise.all([
        api.businesses.list(),
        api.competitors.list(),
        api.snapshots.list(),
        api.changes.list(),
        api.insights.list(),
        api.scans.listRuns(selectedBusinessId, 10),
      ])
      setData({ businesses, competitors, snapshots, changes, insights, scanRuns })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
    } finally {
      setIsLoading(false)
    }
  }, [selectedBusinessId])

  useEffect(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  const handleRunScan = async () => {
    if (!selectedBusinessId || isScanning) return

    try {
      setIsScanning(true)
      setScanMessage(null)
      const result = await api.scans.run({ business_id: selectedBusinessId })
      setScanMessage(`Scan completed: ${result.changes_detected} changes detected`)
      await fetchDashboardData()
    } catch (err) {
      setScanMessage(err instanceof Error ? err.message : 'Scan failed')
    } finally {
      setIsScanning(false)
    }
  }

  const handleGenerateInsights = async () => {
    if (!selectedBusinessId || isGeneratingInsights) return

    try {
      setIsGeneratingInsights(true)
      setScanMessage(null)
      const payload: InsightGenerate = {
        business_id: selectedBusinessId,
        generate_strategic: true,
      }
      const result = await api.insights.generate(payload)
      setScanMessage(`Generated ${result.insights_created} new insights`)
      await fetchDashboardData()
    } catch (err) {
      setScanMessage(err instanceof Error ? err.message : 'Failed to generate insights')
    } finally {
      setIsGeneratingInsights(false)
    }
  }

  const getMetrics = () => {
    if (!data) return {
      competitorsMonitored: 0,
      productsTracked: 0,
      lastScan: 'Never',
      priceChanges: 0,
    }

    const uniqueProducts = new Set(data.snapshots.map(s => s.product_name).filter(Boolean)).size
    const priceChanges = data.changes.filter(c => c.field === 'price').length
    
    // Use scan runs for last scan time - this reflects actual scan executions
    const lastScan = data.scanRuns.length > 0
      ? new Date(data.scanRuns[0].started_at).toLocaleDateString()
      : 'Never'

    return {
      competitorsMonitored: data.competitors.length,
      productsTracked: uniqueProducts,
      lastScan,
      priceChanges,
    }
  }

  const metrics = getMetrics()

  if (isLoading && !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-600 border-t-transparent" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center p-8">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Failed to load dashboard</h2>
          <p className="text-slate-600 mb-4">{error}</p>
          <button onClick={fetchDashboardData} className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
            <RefreshCw className="w-4 h-4 inline mr-2" /> Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">Market Watch</h1>
              <p className="mt-1 text-sm text-slate-600">
                AI-powered competitor intelligence for small businesses. Monitor prices, track availability, and get actionable insights.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
              </button>
              <button
                onClick={handleRunScan}
                disabled={isScanning || !selectedBusinessId}
                className={clsx(
                  'flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors',
                  isScanning || !selectedBusinessId
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-purple-600 text-white hover:bg-purple-700'
                )}
              >
                {isScanning ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                {isScanning ? 'Scanning...' : 'Run New Scan'}
              </button>
              <button
                onClick={handleGenerateInsights}
                disabled={isGeneratingInsights || !selectedBusinessId}
                className={clsx(
                  'flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors',
                  isGeneratingInsights || !selectedBusinessId
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-amber-600 text-white hover:bg-amber-700'
                )}
              >
                {isGeneratingInsights ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lightbulb className="w-4 h-4" />
                )}
                {isGeneratingInsights ? 'Generating...' : 'Generate Insights'}
              </button>
            </div>
          </div>
          
          {scanMessage && (
            <div className={clsx(
              'mt-4 p-3 rounded-lg text-sm flex items-center gap-2',
              scanMessage.includes('failed') || scanMessage.includes('Failed')
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-green-50 text-green-700 border border-green-200'
            )}>
              {scanMessage.includes('failed') || scanMessage.includes('Failed') ? (
                <XCircle className="w-4 h-4 flex-shrink-0" />
              ) : (
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{scanMessage}</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <MetricCard
            title="Competitors Monitored"
            value={metrics.competitorsMonitored}
            icon={<Users className="w-5 h-5" />}
            iconBg="bg-blue-100 text-blue-600"
            trend="+2 this month"
            trendUp
          />
          <MetricCard
            title="Products Tracked"
            value={metrics.productsTracked}
            icon={<DollarSign className="w-5 h-5" />}
            iconBg="bg-green-100 text-green-600"
            trend="+12 this week"
            trendUp
          />
          <MetricCard
            title="Last Scan"
            value={metrics.lastScan}
            icon={<Clock className="w-5 h-5" />}
            iconBg="bg-amber-100 text-amber-600"
            trend={metrics.lastScan !== 'Never' ? 'Completed' : 'No scans yet'}
            trendUp={metrics.lastScan !== 'Never'}
          />
          <MetricCard
            title="Price Changes"
            value={metrics.priceChanges}
            icon={<TrendingUp className="w-5 h-5" />}
            iconBg="bg-purple-100 text-purple-600"
            trend={metrics.priceChanges > 0 ? 'Detected' : 'No changes'}
            trendUp={metrics.priceChanges > 0}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2">
            <PriceTrendsChart 
              snapshots={data?.snapshots || []}
              competitors={data?.competitors || []}
            />
          </div>
          <div className="space-y-4">
            <AIRecommendationPanel insights={data?.insights || []} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Info className="w-5 h-5 text-purple-600" />
              Latest Insights
            </h2>
            {data?.insights && data.insights.length > 0 ? (
              <div className="space-y-3">
                {data.insights.slice(0, 5).map((insight) => (
                  <InsightCard key={insight.id} insight={insight} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Lightbulb className="w-12 h-12 text-slate-300" />}
                title="No insights yet"
                description="Run a scan to detect changes, then generate AI-powered insights."
                action={{
                  label: 'Run Scan',
                  onClick: handleRunScan,
                  disabled: isScanning || !selectedBusinessId
                }}
              />
            )}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <span className="w-5 h-5 text-purple-600">🏢</span>
              Competitor Overview
            </h2>
            {data?.competitors && data.competitors.length > 0 ? (
              <div className="space-y-3">
                {data.competitors.slice(0, 5).map((competitor) => (
                  <CompetitorCard 
                    key={competitor.id} 
                    competitor={competitor}
                    snapshots={data.snapshots.filter(s => s.competitor_id === competitor.id)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Users className="w-12 h-12 text-slate-300" />}
                title="No competitors added"
                description="Discover and add competitors to start monitoring."
                action={{
                  label: 'Discover Competitors',
                  onClick: () => {}, 
                }}
              />
            )}
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-purple-600" />
            Scan History
          </h2>
          {data?.scanRuns && data.scanRuns.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200">
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium">Started</th>
                    <th className="pb-2 font-medium">Completed</th>
                    <th className="pb-2 font-medium">Competitors</th>
                    <th className="pb-2 font-medium">Pages</th>
                    <th className="pb-2 font-medium">Products</th>
                    <th className="pb-2 font-medium">Changes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.scanRuns.map((run) => (
                    <tr key={run.id} className="hover:bg-slate-50">
                      <td className="py-2">
                        <span className={clsx(
                          'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
                          run.status === 'completed' && 'bg-green-100 text-green-800',
                          run.status === 'running' && 'bg-blue-100 text-blue-800 animate-pulse',
                          run.status === 'pending' && 'bg-slate-100 text-slate-800',
                          run.status === 'failed' && 'bg-red-100 text-red-800',
                          run.status === 'partial' && 'bg-amber-100 text-amber-800'
                        )}>
                          {run.status}
                        </span>
                      </td>
                      <td className="py-2 text-slate-700">
                        {new Date(run.started_at).toLocaleString()}
                      </td>
                      <td className="py-2 text-slate-700">
                        {run.completed_at ? new Date(run.completed_at).toLocaleString() : '-'}
                      </td>
                      <td className="py-2 text-slate-700">{run.competitors_scanned}</td>
                      <td className="py-2 text-slate-700">{run.pages_scraped}</td>
                      <td className="py-2 text-slate-700">{run.products_extracted}</td>
                      <td className="py-2 text-slate-700">
                        {run.changes_detected > 0 ? (
                          <span className="font-medium text-purple-600">{run.changes_detected}</span>
                        ) : (
                          '0'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<History className="w-12 h-12 text-slate-300" />}
              title="No scans yet"
              description="Run a scan to start monitoring competitors and see history here."
              action={{
                label: 'Run Scan',
                onClick: handleRunScan,
                disabled: isScanning || !selectedBusinessId
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}