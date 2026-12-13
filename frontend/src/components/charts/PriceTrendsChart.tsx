import { useEffect, useState } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

interface PriceTrendsChartProps {
  snapshots: Array<{
    id: string
    product_name: string | null
    price: string | null
    currency: string | null
    collected_at: string
    competitor_id: string
  }>
  competitors: Array<{
    id: string
    name: string
  }>
}

export function PriceTrendsChart({ snapshots, competitors }: PriceTrendsChartProps) {
  // Track the html `.dark` class (Settings toggle) so chart chrome matches
  // the theme. Observed via MutationObserver because recharts colors are
  // SVG presentation attributes, not CSS classes.
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'))
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  const gridStroke = isDark ? '#334155' : '#e2e8f0'
  const axisStroke = '#94a3b8'
  const tooltipBg = isDark ? '#0f172a' : 'white'
  const tooltipBorder = isDark ? '#334155' : '#e2e8f0'
  const tooltipLabel = isDark ? '#e2e8f0' : '#1e293b'
  const legendColor = isDark ? '#cbd5e1' : '#475569'

  const competitorMap = new Map(competitors.map(c => [c.id, c.name]))

  const productGroups = new Map<string, Array<{
    date: string
    price: number
    competitor: string
  }>>()

  snapshots.forEach(snapshot => {
    if (!snapshot.product_name || !snapshot.price) return
    const price = parseFloat(snapshot.price)
    if (isNaN(price)) return

    const date = new Date(snapshot.collected_at).toLocaleDateString()
    const competitorName = competitorMap.get(snapshot.competitor_id) || 'Unknown'

    const key = `${snapshot.product_name} (${competitorName})`
    if (!productGroups.has(key)) {
      productGroups.set(key, [])
    }
    productGroups.get(key)!.push({ date, price, competitor: competitorName })
  })

  const chartData: Record<string, number | string | undefined>[] = []
  const allDates = new Set<string>()

  productGroups.forEach((points) => {
    points.forEach(p => allDates.add(p.date))
  })

  const sortedDates = Array.from(allDates).sort((a, b) => new Date(a).getTime() - new Date(b).getTime())

  if (sortedDates.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 sm:p-8 min-h-[320px] sm:min-h-[350px]">
        <div className="flex flex-col items-center justify-center h-full text-center">
          <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">No Price Trend Data</h3>
          <p className="text-slate-600 dark:text-slate-400 text-sm max-w-xs">
            Run scans to collect competitor pricing data. Price trends will appear here once historical data is available.
          </p>
        </div>
      </div>
    )
  }

  sortedDates.forEach(date => {
    const row: Record<string, number | string | undefined> = { date }
    productGroups.forEach((points, productName) => {
      const point = points.find(p => p.date === date)
      row[productName] = point ? point.price : undefined
    })
    chartData.push(row)
  })

  const colors = ['#3b82f6', '#f97316', '#22c55e', '#a855f7', '#ec4899', '#06b6d4']

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 sm:p-6 min-h-[320px] sm:min-h-[350px] overflow-hidden">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <svg className="w-5 h-5 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          Price Trends
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Historical price comparison across competitors</p>
      </div>
      <div className="h-[240px] sm:h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 12, left: 4, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis 
              dataKey="date" 
              stroke={axisStroke}
              fontSize={12}
              tickLine={false}
              axisLine={{ stroke: gridStroke }}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis 
              stroke={axisStroke}
              fontSize={12}
              tickLine={false}
              axisLine={false}
              width={48}
              tickFormatter={(value) => `$${value}`}
            />
            <Tooltip 
              contentStyle={{
                backgroundColor: tooltipBg,
                border: `1px solid ${tooltipBorder}`,
                borderRadius: '8px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
              }}
              labelStyle={{ color: tooltipLabel, fontWeight: 600 }}
              formatter={(value: unknown) => {
                if (value === undefined || value === null) return ['N/A', 'Price']
                const num = typeof value === 'number' ? value : parseFloat(String(value))
                return [`$${num.toFixed(2)}`, 'Price']
              }}
            />
            <Legend 
              wrapperStyle={{ paddingTop: '10px' }}
              formatter={(value) => <span style={{ fontSize: '12px', color: legendColor }} title={value}>{value.length > 32 ? `${value.slice(0, 32)}…` : value}</span>}
            />
            {Array.from(productGroups.keys()).map((productName, index) => (
              <Line
                key={productName}
                type="monotone"
                dataKey={productName}
                stroke={colors[index % colors.length]}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2 }}
                activeDot={{ r: 6, strokeWidth: 2 }}
                name={productName}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}