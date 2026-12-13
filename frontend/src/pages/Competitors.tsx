import { useState, useEffect, useCallback } from 'react'
import { 
  Loader2, 
  Users, 
  Search, 
  AlertTriangle,
  RefreshCw,
  MinusCircle,
  CheckCircle,
  XCircle,
  Plus,
  ExternalLink,
  AlertCircle,
  Save,
  X
} from 'lucide-react'
import { clsx } from 'clsx'
import { api, Competitor, ProductSnapshot, CompetitorCreate } from '../lib/api'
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
  const [selectedResult, setSelectedResult] = useState<any | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [addSuccess, setAddSuccess] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editWebsite, setEditWebsite] = useState('')

  const fetchData = useCallback(async () => {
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
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!discoverQuery.trim()) return

    setDiscoverError(null)
    setDiscoverResults([])
    setSelectedResult(null)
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

  const isLikelyCompetitor = (url: string, title?: string, description?: string) => {
    const urlLower = url.toLowerCase()
    const titleLower = (title || '').toLowerCase()
    const descLower = (description || '').toLowerCase()
    
    // Known non-competitor patterns
    const nonCompetitorPatterns = [
      'facebook.com', 'twitter.com', 'x.com', 'instagram.com', 'linkedin.com',
      'youtube.com', 'tiktok.com', 'pinterest.com', 'reddit.com',
      'wikipedia.org', 'github.com', 'gitlab.com', 'bitbucket.org',
      'medium.com', 'substack.com', 'wordpress.com', 'blogspot.com',
      'yelp.com', 'angie', 'homeadvisor', 'thumbtack', 'porch.com',
      'crunchbase.com', 'pitchbook.com', 'cbinsights.com',
      'amazon.com', 'ebay.com', 'etsy.com', 'shopify.com', 'bigcommerce.com',
      'google.com', 'bing.com', 'yahoo.com', 'duckduckgo.com',
      'privacy policy', 'terms of service', 'cookie policy', 'legal notice',
      'directory', 'listing', 'yellow pages', 'white pages',
      'press release', 'news article', 'blog post', 'case study',
      'about us', 'contact us', 'careers', 'jobs', 'hiring'
    ]
    
    for (const pattern of nonCompetitorPatterns) {
      if (urlLower.includes(pattern) || titleLower.includes(pattern) || descLower.includes(pattern)) {
        return false
      }
    }
    
    // Positive indicators
    const competitorPatterns = [
      'shop', 'store', 'buy', 'cart', 'checkout', 'product', 'catalog',
      'pricing', 'plans', 'features', 'solutions', 'services', 'enterprise',
      'demo', 'trial', 'signup', 'register', 'login', 'account'
    ]
    
    for (const pattern of competitorPatterns) {
      if (urlLower.includes(pattern) || titleLower.includes(pattern) || descLower.includes(pattern)) {
        return true
      }
    }
    
    return true // Default to true if no clear signals
  }

  const handleSelectResult = (result: any) => {
    setSelectedResult(result)
    setEditName(result.title || '')
    setEditWebsite(result.url || '')
    setAddError(null)
    setAddSuccess(null)
  }

  const handleAddCompetitor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedResult || !editName.trim() || !editWebsite.trim()) return

    setAddError(null)
    setAddSuccess(null)
    try {
      setIsAdding(true)
      const competitorData: CompetitorCreate = {
        business_id: competitors[0]?.business_id || '', // Will need to get from context
        name: editName.trim(),
        website: editWebsite.trim(),
        source: 'olostep_search',
      }
      
      // Get the first business ID from the API
      const businesses = await api.businesses.list()
      if (businesses.length === 0) {
        throw new Error('No business found. Please create a business first.')
      }
      competitorData.business_id = businesses[0].id
      
      await api.competitors.create(competitorData)
      setAddSuccess('Competitor added successfully!')
      setSelectedResult(null)
      setEditName('')
      setEditWebsite('')
      await fetchData()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add competitor'
      if (message.includes('409') || message.includes('already exists')) {
        setAddError('A competitor with this website already exists for this business.')
      } else {
        setAddError(message)
      }
    } finally {
      setIsAdding(false)
    }
  }

  const getAvailabilityIcon = (availability: string) => {
    switch (availability) {
      case 'in_stock':
        return <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
      case 'out_of_stock':
        return <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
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
          <Loader2 className="w-12 h-12 text-purple-600 dark:text-purple-400 animate-spin" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="text-center p-8">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Failed to load competitors</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-4">{error}</p>
          <button onClick={fetchData} className="min-h-11 px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
            <RefreshCw className="w-4 h-4 inline mr-2" /> Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">Competitors</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Monitor competitor pricing, availability, and product changes.
          </p>
        </div>
        <button
          onClick={() => { setShowDiscoverModal(true); setDiscoverQuery(''); setDiscoverResults([]); setSelectedResult(null); }}
          className="flex flex-shrink-0 items-center gap-2 min-h-11 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors"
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
            onClick: () => { setShowDiscoverModal(true); setDiscoverQuery(''); setDiscoverResults([]); setSelectedResult(null); },
          }}
        />
      ) : (
        <div className="space-y-6">
          {competitors.map((competitor) => {
            const competitorSnapshots = getCompetitorSnapshots(competitor.id)
            const latestSnapshots = competitorSnapshots.slice(0, 5)
            const uniqueProducts = new Set(competitorSnapshots.map(s => s.product_name).filter(Boolean)).size

            return (
              <div key={competitor.id} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 sm:p-6 shadow-sm">
                <div className="flex flex-col gap-4 mb-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                      <Users className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 truncate">{competitor.name}</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{competitor.website}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{uniqueProducts}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Products Tracked</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {competitor.last_scanned_at 
                          ? new Date(competitor.last_scanned_at).toLocaleDateString()
                          : 'Never'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Last Scanned</p>
                    </div>
                    <span className={clsx(
                      'flex-shrink-0 whitespace-nowrap px-3 py-1 text-xs font-medium rounded-full',
                      competitor.last_scanned_at ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    )}>
                      {competitor.last_scanned_at ? 'Active' : 'Not Scanned'}
                    </span>
                  </div>
                </div>

                {latestSnapshots.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg">
                    <table className="w-full min-w-[600px] text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700">
                          <th className="text-left py-2 px-3 font-medium text-slate-500 dark:text-slate-400">Product</th>
                          <th className="text-right py-2 px-3 font-medium text-slate-500 dark:text-slate-400">Price</th>
                          <th className="text-center py-2 px-3 font-medium text-slate-500 dark:text-slate-400">Availability</th>
                          <th className="text-right py-2 px-3 font-medium text-slate-500 dark:text-slate-400">Collected</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {latestSnapshots.map((snapshot) => (
                          <tr key={snapshot.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                            <td className="py-3 px-3">
                              <p className="font-medium text-slate-900 dark:text-slate-100 break-words max-w-[260px]">
                                {snapshot.product_name || 'Unknown Product'}
                              </p>
                              {snapshot.is_demo_data && (
                                <span className="text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded">
                                  Demo Data
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-semibold text-slate-900 dark:text-slate-100">
                              {formatPrice(snapshot.price, snapshot.currency)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {getAvailabilityIcon(snapshot.availability)}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap text-slate-500 dark:text-slate-400">
                              {new Date(snapshot.collected_at).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-4 text-slate-500 dark:text-slate-400 text-sm">
                    No product data available for this competitor. Run a scan to collect data.
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showDiscoverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => { setShowDiscoverModal(false); setDiscoverResults([]); setSelectedResult(null); }}>
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Discover Competitors</h2>
              <button aria-label="Close" onClick={() => { setShowDiscoverModal(false); setDiscoverResults([]); setSelectedResult(null); }} className="flex h-11 w-11 flex-shrink-0 items-center justify-center -mr-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleDiscover} className="mb-6">
              <div className="flex flex-col min-[420px]:flex-row gap-2">
                <input
                  type="text"
                  value={discoverQuery}
                  onChange={e => setDiscoverQuery(e.target.value)}
                  placeholder="Enter search query (e.g., 'online bookstore', 'electronics retailer')"
                  className="flex-1 min-w-0 min-h-11 px-3 py-2 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  disabled={isDiscovering}
                />
                <button
                  type="submit"
                  disabled={isDiscovering || !discoverQuery.trim()}
                  className="flex-shrink-0 min-h-11 px-5 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                >
                  {isDiscovering ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
                </button>
              </div>
            </form>

            {discoverError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-lg mb-4">
                {discoverError}
              </div>
            )}

            {selectedResult && (
              <div className="space-y-4">
                <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-medium text-slate-900 dark:text-slate-100">Add Competitor</h3>
                    <button aria-label="Clear selection" onClick={() => setSelectedResult(null)} className="flex h-11 w-11 flex-shrink-0 items-center justify-center -mr-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  
                  {!isLikelyCompetitor(selectedResult.url, selectedResult.title, selectedResult.description) && (
                    <div className="mb-3 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm rounded-lg flex items-start gap-2">
                      <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong>Warning:</strong> This result may not be a direct competitor website. 
                        It appears to be a directory listing, social media page, article, or other non-commerce page. 
                        Please verify before adding.
                      </span>
                    </div>
                  )}

                  <form onSubmit={handleAddCompetitor} className="space-y-3">
                    <div>
                      <label htmlFor="editName" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Competitor Name</label>
                      <input
                        type="text"
                        id="editName"
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        placeholder="Enter competitor name"
                        className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        disabled={isAdding}
                      />
                    </div>
                    <div>
                      <label htmlFor="editWebsite" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Website URL</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          id="editWebsite"
                          value={editWebsite}
                          onChange={e => setEditWebsite(e.target.value)}
                          placeholder="https://example.com"
                          className="flex-1 min-w-0 min-h-11 px-3 py-2 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                          disabled={isAdding}
                        />
                        <a href={selectedResult.url} target="_blank" rel="noopener noreferrer" aria-label="Open original result" className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-purple-600 hover:bg-slate-100 dark:hover:bg-slate-800" title="Open original result">
                          <ExternalLink className="w-5 h-5" />
                        </a>
                      </div>
                    </div>
                    
                    {addError && (
                      <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-lg">
                        {addError}
                      </div>
                    )}
                    
                    {addSuccess && (
                      <div className="p-3 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 text-sm rounded-lg">
                        {addSuccess}
                      </div>
                    )}

                    <div className="flex flex-col-reverse min-[420px]:flex-row justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setSelectedResult(null)}
                        className="min-h-11 px-5 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                        disabled={isAdding}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isAdding || !editName.trim() || !editWebsite.trim()}
                        className="inline-flex min-h-11 items-center justify-center gap-2 px-5 py-2 text-sm font-medium rounded-lg transition-colors bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50"
                      >
                        {isAdding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        {isAdding ? 'Adding...' : 'Add Competitor'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {discoverResults.length > 0 && !selectedResult && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">Search Results</h3>
                {discoverResults.map((result, index) => (
                  <div key={index} className="p-3 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors" onClick={() => handleSelectResult(result)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{result.title || result.url}</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{result.url}</p>
                        {result.description && (
                          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">{result.description}</p>
                        )}
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleSelectResult(result); }}
                        className="inline-flex min-h-11 flex-shrink-0 items-center px-4 py-1.5 text-sm font-medium text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-900/30 transition-colors"
                      >
                        <Plus className="w-4 h-4 inline mr-1" />
                        Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => { setShowDiscoverModal(false); setDiscoverResults([]); setSelectedResult(null); }}
                className="min-h-11 px-5 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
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