import { useState, useEffect } from 'react'
import { 
  Loader2, 
  Users, 
  Search, 
  AlertTriangle,
  RefreshCw,
  MinusCircle,
  CheckCircle,
  XCircle
} from 'lucide-react'
import { clsx } from 'clsx'
import { api, Competitor, ProductSnapshot } from '../lib/api'
import { EmptyState } from '../components/EmptyState'

export default function Competitors() {
  const [competitors, setCompetitors] = useState<Competitor[]>([])
  const [snapshots, setSnapshots] = useState<ProductSnapshot[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isDiscovering, setIsDiscovering] = useState(false)
  const [showDiscoverModal, setShowDiscoverModal] = useState(false)
  const [discoverQuery, setDiscoverQuery] = useState('')
  const [discoverResults, setDiscoverResults] = useState<any[]>([])
  const [discoverError, setDiscoverError] = useState<string | null>(null)

  const fetchData = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const [competitorsData, snapshotsData] = await Promise.all([
        api.competitors.list(),
        api.snapshots.list(),
      ])
      setCompetitors(competitorsData)
      setSnapshots(snapshotsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load competitors')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!discoverQuery.trim()) return

    setDiscoverError(null)
    try {
      setIsDiscovering(true)
      const result = await api.competitors.discover({
        query: discoverQuery,
        limit: 10,
      })
      setDiscoverResults(result.result.links || [])
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : 'Failed to discover competitors')
    } finally {
      setIsDiscovering(false)
    }
  }

  const getAvailabilityIcon = (availability: string) => {
    switch (availability) {
      case 'in_stock':
        return <CheckCircle className="w-4 h-4 text-green-600" />
      case 'out_of_stock':
        return <XCircle className="w-4 h-4 text-red-600" />
      default:
        return <MinusCircle className="w-4 h-4 text-slate-400" />
    }
  }

  const formatPrice = (price: string | null, currency: string | null) => {
    if (!price) return '—'
    const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£' }
    return `${symbols[currency || 'USD'] || currency || '$'}${price}`
  }

  const getCompetitorSnapshots = (competitorId: string) => {
    return snapshots.filter(s => s.competitor_id === competitorId)
      .sort((a, b) => new Date(b.collected_at).getTime() - new Date(a.collected_at).getTime())
  }

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-12 h-12 text-purple-600 animate-spin" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="text-center p-8">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Failed to load competitors</h2>
          <p className="text-slate-600 mb-4">{error}</p>
          <button onClick={fetchData} className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
            <RefreshCw className="w-4 h-4 inline mr-2" /> Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Competitors</h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor competitor pricing, availability, and product changes.
          </p>
        </div>
        <button
          onClick={() => setShowDiscoverModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors"
        >
          <Search className="w-4 h-4" />
          Discover Competitors
        </button>
      </div>

      {competitors.length === 0 ? (
        <EmptyState
          icon={<Users className="w-12 h-12 text-slate-300" />}
          title="No competitors added"
          description="Discover competitors using the Olostep search API to start monitoring."
          action={{
            label: 'Discover Competitors',
            onClick: () => setShowDiscoverModal(true),
          }}
        />
      ) : (
        <div className="space-y-6">
          {competitors.map((competitor) => {
            const competitorSnapshots = getCompetitorSnapshots(competitor.id)
            const latestSnapshots = competitorSnapshots.slice(0, 5)
            const uniqueProducts = new Set(competitorSnapshots.map(s => s.product_name).filter(Boolean)).size

            return (
              <div key={competitor.id} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                      <Users className="w-6 h-6 text-blue-600" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900 truncate">{competitor.name}</h3>
                      <p className="text-sm text-slate-500 truncate">{competitor.website}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 ml-4">
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-900">{uniqueProducts}</p>
                      <p className="text-xs text-slate-500">Products Tracked</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-900">
                        {competitor.last_scanned_at 
                          ? new Date(competitor.last_scanned_at).toLocaleDateString()
                          : 'Never'}
                      </p>
                      <p className="text-xs text-slate-500">Last Scanned</p>
                    </div>
                    <span className={clsx(
                      'px-3 py-1 text-xs font-medium rounded-full',
                      competitor.last_scanned_at ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
                    )}>
                      {competitor.last_scanned_at ? 'Active' : 'Not Scanned'}
                    </span>
                  </div>
                </div>

                {latestSnapshots.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="text-left py-2 px-3 font-medium text-slate-500">Product</th>
                          <th className="text-right py-2 px-3 font-medium text-slate-500">Price</th>
                          <th className="text-center py-2 px-3 font-medium text-slate-500">Availability</th>
                          <th className="text-right py-2 px-3 font-medium text-slate-500">Collected</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {latestSnapshots.map((snapshot) => (
                          <tr key={snapshot.id} className="hover:bg-slate-50">
                            <td className="py-3 px-3">
                              <p className="font-medium text-slate-900 truncate max-w-xs">
                                {snapshot.product_name || 'Unknown Product'}
                              </p>
                              {snapshot.is_demo_data && (
                                <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded">
                                  Demo Data
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-semibold text-slate-900">
                              {formatPrice(snapshot.price, snapshot.currency)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {getAvailabilityIcon(snapshot.availability)}
                            </td>
                            <td className="py-3 px-3 text-right text-slate-500">
                              {new Date(snapshot.collected_at).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-4 text-slate-500 text-sm">
                    No product data available for this competitor. Run a scan to collect data.
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showDiscoverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowDiscoverModal(false)}>
          <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-slate-900">Discover Competitors</h2>
              <button onClick={() => setShowDiscoverModal(false)} className="text-slate-500 hover:text-slate-700">
                ✕
              </button>
            </div>
            
            <form onSubmit={handleDiscover} className="mb-6">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={discoverQuery}
                  onChange={e => setDiscoverQuery(e.target.value)}
                  placeholder="Enter search query (e.g., 'online bookstore', 'electronics retailer')"
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  disabled={isDiscovering}
                />
                <button
                  type="submit"
                  disabled={isDiscovering || !discoverQuery.trim()}
                  className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                >
                  {isDiscovering ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
                </button>
              </div>
            </form>

            {discoverError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg mb-4">
                {discoverError}
              </div>
            )}

            {discoverResults.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-slate-700">Search Results</h3>
                {discoverResults.map((result, index) => (
                  <div key={index} className="p-3 border border-slate-200 rounded-lg hover:bg-slate-50">
                    <p className="font-medium text-slate-900 truncate">{result.title || result.url}</p>
                    <p className="text-sm text-slate-500 truncate">{result.url}</p>
                    {result.description && (
                      <p className="text-sm text-slate-600 mt-1 line-clamp-2">{result.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowDiscoverModal(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}