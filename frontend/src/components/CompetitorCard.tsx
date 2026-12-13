import { Package, CheckCircle, XCircle, MinusCircle } from 'lucide-react'

interface CompetitorCardProps {
  competitor: {
    id: string
    name: string
    website: string
    discovered_at: string
    last_scanned_at: string | null
  }
  snapshots: Array<{
    id: string
    product_name: string | null
    price: string | null
    currency: string | null
    availability: string
    collected_at: string
  }>
}

export function CompetitorCard({ competitor, snapshots }: CompetitorCardProps) {
  const latestSnapshots = [...snapshots]
    .sort((a, b) => new Date(b.collected_at).getTime() - new Date(a.collected_at).getTime())
    .slice(0, 3)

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

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100 truncate">{competitor.name}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 truncate mt-1">{competitor.website}</p>
        </div>
        <span className="ml-3 flex-shrink-0 px-2 py-1 text-xs font-medium bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 rounded-full">
          {competitor.last_scanned_at ? 'Active' : 'Not scanned'}
        </span>
      </div>

      {latestSnapshots.length > 0 ? (
        <div className="space-y-2">
          {latestSnapshots.map((snapshot) => (
            <div key={snapshot.id} className="flex items-center justify-between py-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                  <Package className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{snapshot.product_name || 'Unknown Product'}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatPrice(snapshot.price, snapshot.currency)} · {getAvailabilityIcon(snapshot.availability)}
                  </p>
                </div>
              </div>
              <div className="text-right ml-4 flex-shrink-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {formatPrice(snapshot.price, snapshot.currency)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">{snapshot.availability.replace('_', ' ')}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-4 text-slate-500 dark:text-slate-400 text-sm">
          No product data available. Run a scan to collect data.
        </div>
      )}
    </div>
  )
}