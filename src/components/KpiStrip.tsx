import type { AnalysisResult } from '../types'
import { formatCurrency, formatMad, formatNumber } from '../lib/format'
import { ConformityBadge } from './Badges'

export function KpiStrip({ analysis }: { analysis: AnalysisResult }) {
  const items = [
    { label: 'Transactions', value: formatNumber(analysis.summary.transactionCount) },
    { label: 'Flagged items', value: formatNumber(analysis.summary.flaggedTransactionCount) },
    { label: 'Flagged exposure', value: formatCurrency(analysis.summary.flaggedExposure) },
    { label: 'High-risk vendors', value: formatNumber(analysis.summary.highRiskVendorCount) },
    { label: 'First-digit MAD', value: formatMad(analysis.benfordFirst.mad) },
  ]

  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="panel px-4 py-3">
          <div className="section-label">{item.label}</div>
          <div className="kpi-value mt-1 text-slate-900">{item.value}</div>
          {item.label === 'First-digit MAD' ? (
            <div className="mt-2">
              <ConformityBadge label={analysis.benfordFirst.conformity} />
            </div>
          ) : null}
        </div>
      ))}
    </section>
  )
}
