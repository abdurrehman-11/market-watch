import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
  Building2,
} from 'lucide-react'
import { clsx } from 'clsx'
import { api, getApiErrorMessage, Business, Competitor, ProductSnapshot, Change, Insight, InsightGenerate, ScanRunResponse } from '../lib/api'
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
  const navigate = useNavigate()
  const [data, setData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false)
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null)
  const [scanMessage, setScanMessage] = useState<string | null>(null)

  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    let businesses: Business[]
    try {
      businesses = await api.businesses.list()
    } catch (err) {
      // Without the business list there is nothing to scope the dashboard
      // to. Keep any previously loaded data on screen; the error banner
      // (or full-page error when nothing has loaded yet) explains why.
      setError(getApiErrorMessage(err, 'Failed to load dashboard data'))
      setIsLoading(false)
      return
    }

    const effectiveBusinessId = selectedBusinessId ?? businesses[0]?.id ?? null
    if (effectiveBusinessId && !selectedBusinessId) {
      setSelectedBusinessId(effectiveBusinessId)
    }

    if (!effectiveBusinessId) {
      setData({ businesses, competitors: [], snapshots: [], changes: [], insights: [], scanRuns: [] })
      setIsLoading(false)
      return
    }

    // Load each section independently: one failing request must not erase
    // valid data (especially scan history) from the other sections.
    const [competitorsResult, snapshotsResult, changesResult, insightsResult, scanRunsResult] =
      await Promise.allSettled([
        api.competitors.list(),
        api.snapshots.list(),
        api.changes.list(),
        api.insights.list(),
        api.scans.listRuns(effectiveBusinessId, 10),
      ])

    const valueOr = <T,>(result: PromiseSettledResult<T>, fallback: T): T =>
      result.status === 'fulfilled' ? result.value : fallback

    setData((prev) => ({
      businesses,
      competitors: valueOr(competitorsResult, prev?.competitors ?? []),
      snapshots: valueOr(snapshotsResult, prev?.snapshots ?? []),
      changes: valueOr(changesResult, prev?.changes ?? []),
      insights: valueOr(insightsResult, prev?.insights ?? []),
      scanRuns: valueOr(scanRunsResult, prev?.scanRuns ?? []),
    }))

    const failedCount = [
      competitorsResult,
      snapshotsResult,
      changesResult,
      insightsResult,
      scanRunsResult,
    ].filter((r) => r.status === 'rejected').length
    if (failedCount > 0) {
      setError(`Some dashboard data could not be refreshed (${failedCount} request${failedCount > 1 ? 's' : ''} failed). Showing the last loaded values.`)
    }

    setIsLoading(false)
  }, [selectedBusinessId])

  useEffect(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  const handleRunScan = async () => {
    if (isScanning) return
    if (!selectedBusinessId) {
      setScanMessage('Add a business first — scans run against your business profile.')
      return
    }

    try {
      setIsScanning(true)
      setScanMessage(null)
      const result = await api.scans.run({ business_id: selectedBusinessId })
      setScanMessage(`Scan completed: ${result.changes_detected} changes detected`)
      await fetchDashboardData()
    } catch (err) {
      setScanMessage(getApiErrorMessage(err, 'Scan failed. Please try again.'))
    } finally {
      setIsScanning(false)
    }
  }

  const handleGenerateInsights = async () => {
    if (isGeneratingInsights) return
    if (!selectedBusinessId) {
      setScanMessage('Add a business first — insights are generated from your business scans.')
      return
    }

    try {
      setIsGeneratingInsights(true)
      setScanMessage(null)
      const payload: InsightGenerate = {
        business_id: selectedBusinessId,
        generate_strategic: true,
      }
      const result = await api.insights.generate(payload)
      setScanMessage(
        result.insights_created > 0
          ? `Generated ${result.insights_created} new insights`
          : 'No new insights generated — run a scan with competitors first so changes can be analyzed.'
      )
      await fetchDashboardData()
    } catch (err) {
      setScanMessage(getApiErrorMessage(err, 'Failed to generate insights. Please try again.'))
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
  const hasBusiness = (data?.businesses.length ?? 0) > 0

  if (isLoading && !data) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-600 border-t-transparent" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center p-8">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Failed to load dashboard</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-4">{error}</p>
          <button onClick={fetchDashboardData} className="min-h-11 px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
            <RefreshCw className="w-4 h-4 inline mr-2" /> Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">Market Watch</h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                AI-powered competitor intelligence for small businesses. Monitor prices, track availability, and get actionable insights.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button aria-label="Notifications" className="relative flex h-11 w-11 flex-shrink-0 items-center justify-center p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
              </button>
              {hasBusiness ? (
                <>
                  <button
                    onClick={handleRunScan}
                    disabled={isScanning}
                    className={clsx(
                      'flex flex-1 sm:flex-none items-center justify-center gap-2 min-h-11 px-4 py-2 text-sm font-medium rounded-lg transition-colors',
                      isScanning
                        ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed dark:bg-slate-700 dark:text-slate-400'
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
                    disabled={isGeneratingInsights}
                    className={clsx(
                      'flex flex-1 sm:flex-none items-center justify-center gap-2 min-h-11 px-4 py-2 text-sm font-medium rounded-lg transition-colors',
                      isGeneratingInsights
                        ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed dark:bg-slate-700 dark:text-slate-400'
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
                </>
              ) : (
                <Link
                  to="/businesses"
                  className="flex flex-1 sm:flex-none items-center justify-center gap-2 min-h-11 px-4 py-2 text-sm font-medium rounded-lg bg-purple-600 text-white hover:bg-purple-700 transition-colors"
                >
                  <Building2 className="w-4 h-4" />
                  Add Your Business
                </Link>
              )}
            </div>
          </div>
          
          {scanMessage && (
            <div className={clsx(
              'mt-4 p-3 rounded-lg text-sm flex items-center gap-2',
              scanMessage.includes('failed') || scanMessage.includes('Failed')
                ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
                : 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800'
            )}>
              {scanMessage.includes('failed') || scanMessage.includes('Failed') ? (
                <XCircle className="w-4 h-4 flex-shrink-0" />
              ) : (
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{scanMessage}</span>
            </div>
          )}

          {!hasBusiness && (
            <div className="mt-4 p-4 rounded-lg text-sm flex items-start gap-3 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-800">
              <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p>
                You haven&apos;t added a business yet, so scans and insights are not available.
                {' '}
                <Link to="/businesses" className="font-semibold underline hover:text-amber-900 dark:hover:text-amber-100">
                  Add your business
                </Link>
                {' '}to start monitoring competitors.
              </p>
            </div>
          )}

          {error && data && (
            <div className="mt-4 p-3 rounded-lg text-sm flex items-center gap-2 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-800">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <MetricCard
            title="Competitors Monitored"
            value={metrics.competitorsMonitored}
            icon={<Users className="w-5 h-5" />}
            iconBg="bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
            trend="+2 this month"
            trendUp
          />
          <MetricCard
            title="Products Tracked"
            value={metrics.productsTracked}
            icon={<DollarSign className="w-5 h-5" />}
            iconBg="bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
            trend="+12 this week"
            trendUp
          />
          <MetricCard
            title="Last Scan"
            value={metrics.lastScan}
            icon={<Clock className="w-5 h-5" />}
            iconBg="bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400"
            trend={metrics.lastScan !== 'Never' ? 'Completed' : 'No scans yet'}
            trendUp={metrics.lastScan !== 'Never'}
          />
          <MetricCard
            title="Price Changes"
            value={metrics.priceChanges}
            icon={<TrendingUp className="w-5 h-5" />}
            iconBg="bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400"
            trend={metrics.priceChanges > 0 ? 'Detected' : 'No changes'}
            trendUp={metrics.priceChanges > 0}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 min-w-0">
            <PriceTrendsChart 
              snapshots={data?.snapshots || []}
              competitors={data?.competitors || []}
            />
          </div>
          <div className="space-y-4 min-w-0">
            <AIRecommendationPanel insights={data?.insights || []} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
              <Info className="w-5 h-5 text-purple-600 dark:text-purple-400" />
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
                action={hasBusiness ? {
                  label: 'Run Scan',
                  onClick: handleRunScan,
                  disabled: isScanning || !selectedBusinessId
                } : {
                  label: 'Add Business',
                  onClick: () => navigate('/businesses'),
                }}
              />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
              <span className="w-5 h-5 text-purple-600 dark:text-purple-400">🏢</span>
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
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            Scan History
          </h2>
          {data?.scanRuns && data.scanRuns.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                    <th className="px-3 py-2 whitespace-nowrap font-medium">Status</th>
                    <th className="px-3 py-2 whitespace-nowrap font-medium">Started</th>
                    <th className="px-3 py-2 whitespace-nowrap font-medium">Completed</th>
                    <th className="px-3 py-2 whitespace-nowrap font-medium">Competitors</th>
                    <th className="px-3 py-2 whitespace-nowrap font-medium">Pages</th>
                    <th className="px-3 py-2 whitespace-nowrap font-medium">Products</th>
                    <th className="px-3 py-2 whitespace-nowrap font-medium">Changes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.scanRuns.map((run) => (
                    <tr key={run.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                      <td className="py-2">
                        <span className={clsx(
                          'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
                          run.status === 'completed' && 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200',
                          run.status === 'running' && 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 animate-pulse',
                          run.status === 'pending' && 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200',
                          run.status === 'failed' && 'bg-red-100 text-red-800 dark:text-red-200',
                          run.status === 'partial' && 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200'
                        )}>
                          {run.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {new Date(run.started_at).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {run.completed_at ? new Date(run.completed_at).toLocaleString() : '-'}
                      </td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{run.competitors_scanned}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{run.pages_scraped}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{run.products_extracted}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                        {run.changes_detected > 0 ? (
                          <span className="font-medium text-purple-600 dark:text-purple-400">{run.changes_detected}</span>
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
              action={hasBusiness ? {
                label: 'Run Scan',
                onClick: handleRunScan,
                disabled: isScanning || !selectedBusinessId
              } : {
                label: 'Add Business',
                onClick: () => navigate('/businesses'),
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}