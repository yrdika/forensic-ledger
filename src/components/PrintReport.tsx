import type { AnalysisResult } from '../types'
import { formatCurrencyExact, formatMad } from '../lib/format'

export function PrintReport({
  ledgerName,
  analysis,
}: {
  ledgerName: string
  analysis: AnalysisResult
}) {
  return (
    <section className="print-only panel p-6">
      <h1 className="text-2xl font-semibold">ForensicLedger Audit Summary</h1>
      <p className="mt-1 text-sm text-slate-600">{ledgerName}</p>
      <p className="mt-1 text-sm font-semibold text-emerald-800">
        100% Client-Side — No Ledger Data Leaves Your Browser
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>Transactions: {analysis.summary.transactionCount}</div>
        <div>Flagged items: {analysis.summary.flaggedTransactionCount}</div>
        <div>Flagged exposure: {formatCurrencyExact(analysis.summary.flaggedExposure)}</div>
        <div>First-digit MAD: {formatMad(analysis.benfordFirst.mad)}</div>
        <div>Conformity: {analysis.benfordFirst.conformity}</div>
        <div>Chi-square: {analysis.benfordFirst.chiSquare.toFixed(2)}</div>
      </div>
      <h2 className="mt-5 text-lg font-semibold">Top vendor risk</h2>
      <ul className="mt-2 text-sm">
        {analysis.vendors.slice(0, 8).map((vendor) => (
          <li key={vendor.vendor}>
            {vendor.vendor}: score {vendor.riskScore} ({vendor.riskBand}), exposure{' '}
            {formatCurrencyExact(vendor.flaggedExposure)}
          </li>
        ))}
      </ul>
    </section>
  )
}
