import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  Loader2, 
  Activity, 
  TrendingUp, 
  TrendingDown, 
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  CheckCircle,
  XCircle,
  MinusCircle
} from 'lucide-react'
import { clsx } from 'clsx'
import { api, Change } from '../lib/api'
import { EmptyState } from '../components/EmptyState'

export default function Changes() {
  const navigate = useNavigate()
  const [changes, setChanges] = useState<Change[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'price' | 'availability'>('all')

  const fetchData = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const changesData = await api.changes.list()
      setChanges(changesData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load changes')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const filteredChanges = changes.filter(change => {
    if (filter === 'all') return true
    if (filter === 'price') return change.field === 'price'
    if (filter === 'availability') return change.field === 'availability'
    return true
  })

  const getChangeIcon = (field: string, oldValue: string | null, newValue: string | null) => {
    if (field === 'price') {
      const old = parseFloat(oldValue || '0')
      const new_ = parseFloat(newValue || '0')
      if (new_ > old) return <TrendingUp className="w-5 h-5 text-red-600 dark:text-red-400" />
      if (new_ < old) return <TrendingDown className="w-5 h-5 text-green-600 dark:text-green-400" />
      return <MinusCircle className="w-5 h-5 text-slate-400" />
    }
    if (field === 'availability') {
      if (newValue === 'in_stock') return <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
      if (newValue === 'out_of_stock') return <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
      return <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
    }
    return <AlertCircle className="w-5 h-5 text-slate-400" />
  }

  const getChangeDescription = (change: Change) => {
    if (change.field === 'price') {
      const old = change.old_value ? `$${change.old_value}` : 'N/A'
      const new_ = change.new_value ? `$${change.new_value}` : 'N/A'
      return `Price changed from ${old} to ${new_}`
    }
    if (change.field === 'availability') {
      const old = change.old_value ? change.old_value.replace('_', ' ') : 'unknown'
      const new_ = change.new_value ? change.new_value.replace('_', ' ') : 'unknown'
      return `Availability changed from ${old} to ${new_}`
    }
    return `${change.field} changed`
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
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Failed to load changes</h2>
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
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">Changes</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track detected price and availability changes across competitors.
          </p>
        </div>
        <button
          onClick={fetchData}
          className="flex flex-shrink-0 items-center gap-2 min-h-11 px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
        >
          <Activity className="w-4 h-4" />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {(['all', 'price', 'availability'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={clsx(
              'min-h-11 px-4 py-2 text-sm font-medium rounded-lg transition-colors',
              filter === f
                ? 'bg-purple-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
            )}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {filteredChanges.length === 0 ? (
        <EmptyState
          icon={<Activity className="w-12 h-12 text-slate-300" />}
          title={changes.length === 0 ? "No changes detected" : `No ${filter} changes found`}
          description={changes.length === 0 
            ? "Run scans to detect competitor price and availability changes." 
            : `No ${filter} changes match the current filter.`}
          action={changes.length === 0 ? {
            label: 'Run Scan',
            onClick: () => navigate('/dashboard'),
          } : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="text-left py-3 px-4 font-medium text-slate-500 dark:text-slate-400">Change</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500 dark:text-slate-400">Details</th>
                  <th className="text-center py-3 px-4 font-medium text-slate-500 dark:text-slate-400">Type</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500 dark:text-slate-400">Detected</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500 dark:text-slate-400">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredChanges.map((change) => (
                  <tr key={change.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                          {getChangeIcon(change.field, change.old_value, change.new_value)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-slate-100 break-words">{getChangeDescription(change)}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Field: {change.field}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="space-y-1 text-sm">
                        {change.old_value !== null && (
                          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 line-through">
                            <span className="w-4 h-4">−</span>
                            <span>Old: {change.field === 'price' ? `$${change.old_value}` : change.old_value}</span>
                          </div>
                        )}
                        {change.new_value !== null && (
                          <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                            <span className="w-4 h-4 text-green-600 dark:text-green-400">+</span>
                            <span>New: {change.field === 'price' ? `$${change.new_value}` : change.new_value}</span>
                          </div>
                        )}
                        {change.diff && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono bg-slate-50 dark:bg-slate-950 px-2 py-1 rounded break-all">{change.diff}</p>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className={clsx(
                        'px-2 py-1 text-xs font-medium rounded-full',
                        change.field === 'price' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                      )}>
                        {change.field.charAt(0).toUpperCase() + change.field.slice(1)}
                      </span>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {new Date(change.detected_at).toLocaleString()}
                    </td>
                    <td className="py-4 px-4">
                      <span className={clsx(
                        'px-2 py-1 text-xs font-medium rounded-full',
                        change.ai_explained 
                          ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' 
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      )}>
                        {change.ai_explained ? 'AI Explained' : 'Pending Review'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filteredChanges.length > 0 && (
        <div className="mt-4 text-sm text-slate-500 dark:text-slate-400 text-center">
          Showing {filteredChanges.length} of {changes.length} changes
        </div>
      )}
    </div>
  )
}