import { useState, useEffect } from 'react'
import { 
  Plus, 
  Loader2, 
  Building2, 
  Globe, 
  Edit, 
  Trash2,
  AlertTriangle,
  RefreshCw
} from 'lucide-react'
import { api, Business, BusinessCreate } from '../lib/api'
import { EmptyState } from '../components/EmptyState'

export default function Businesses() {
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [formData, setFormData] = useState<BusinessCreate>({
    name: '',
    website: '',
    industry: '',
    location: '',
  })
  const [formError, setFormError] = useState<string | null>(null)

  const fetchBusinesses = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const data = await api.businesses.list()
      setBusinesses(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load businesses')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchBusinesses()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    try {
      setIsCreating(true)
      await api.businesses.create(formData)
      setShowCreateModal(false)
      setFormData({ name: '', website: '', industry: '', location: '' })
      await fetchBusinesses()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create business')
    } finally {
      setIsCreating(false)
    }
  }

  const handleDelete = async (_id: string) => {
    if (!confirm('Are you sure you want to delete this business?')) return
    try {
      // Note: DELETE endpoint not implemented in backend yet
      // This would be: await api.businesses.delete(_id)
      alert('Delete functionality not yet implemented in backend')
    } catch (err) {
      console.error('Failed to delete business:', err)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-purple-600 dark:text-purple-400 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="text-center p-8">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Failed to load businesses</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-4">{error}</p>
          <button onClick={fetchBusinesses} className="min-h-11 px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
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
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">Businesses</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your business profiles for competitor monitoring.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex flex-shrink-0 items-center gap-2 min-h-11 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Business
        </button>
      </div>

      {businesses.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-12 h-12 text-slate-300" />}
          title="No businesses yet"
          description="Add your first business to start monitoring competitors."
          action={{
            label: 'Add Business',
            onClick: () => setShowCreateModal(true),
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {businesses.map((business) => (
            <div key={business.id} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 flex-shrink-0 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                    <Building2 className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 break-words">{business.name}</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Created {new Date(business.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 mb-4">
                {business.website && (
                  <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 min-w-0">
                    <Globe className="w-4 h-4 flex-shrink-0 text-slate-400" />
                    <a href={business.website} target="_blank" rel="noopener noreferrer" className="hover:text-purple-600 truncate block min-w-0">
                      {business.website}
                    </a>
                  </div>
                )}
                {business.industry && (
                  <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                    <span className="w-4 h-4 flex-shrink-0 text-slate-400">🏭</span>
                    <span className="break-words min-w-0">{business.industry}</span>
                  </div>
                )}
                {business.location && (
                  <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                    <span className="w-4 h-4 flex-shrink-0 text-slate-400">📍</span>
                    <span className="break-words min-w-0">{business.location}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button className="flex-1 min-h-11 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors">
                  <Edit className="w-4 h-4 inline mr-1" /> Edit
                </button>
                <button
                  onClick={() => handleDelete(business.id)}
                  className="min-h-11 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                >
                  <Trash2 className="w-4 h-4 inline mr-1" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Add Business</h2>
              <button onClick={() => setShowCreateModal(false)} aria-label="Close" className="flex h-11 w-11 flex-shrink-0 items-center justify-center -mr-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700">
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-lg">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Business Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Website</label>
                <input
                  type="url"
                  value={formData.website}
                  onChange={e => setFormData({ ...formData, website: e.target.value })}
                  className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="https://example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Industry</label>
                <input
                  type="text"
                  value={formData.industry}
                  onChange={e => setFormData({ ...formData, industry: e.target.value })}
                  className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="e.g., E-commerce, SaaS, Retail"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Location</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={e => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="e.g., San Francisco, CA"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 min-h-11 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex-1 min-h-11 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                >
                  {isCreating ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create Business'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}