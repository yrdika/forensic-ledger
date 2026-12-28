import type { Flag, Transaction, VendorRisk } from '../types'
import { RULE_LABELS } from '../types'
import { formatCurrency, formatCurrencyExact, formatPercent } from '../lib/format'
import { normalizeKey } from '../lib/stats'
import { RiskBadge, SeverityBadge } from './Badges'

interface VendorPanelProps {
  vendors: VendorRisk[]
  selectedVendor: string | null
  transactions: Transaction[]
  flags: Flag[]
  onSelect: (vendor: string | null) => void
}

export function VendorPanel({ vendors, selectedVendor, transactions, flags, onSelect }: VendorPanelProps) {
  const selected = vendors.find((vendor) => vendor.vendor === selectedVendor) ?? null
  const vendorTxns = selected
    ? transactions.filter((transaction) => normalizeKey(transaction.vendor) === normalizeKey(selected.vendor))
    : []
  const vendorFlags = selected
    ? flags.filter((flag) => vendorTxns.some((transaction) => transaction.id === flag.transactionId))
    : []
  const flaggedIds = new Set(vendorFlags.map((flag) => flag.transactionId))

  return (
    <section className="panel p-4 md:p-5">
      <div className="section-label">Vendor risk scoring</div>
      <h2 className="mt-1 text-lg font-semibold text-slate-900">Counterparty drill-down</h2>
      <p className="mt-1 text-sm text-slate-600">
        Composite score 0–100 from flagged exposure, rule diversity, spend concentration, and exception volume.
      </p>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_0.9fr]">
        <div className="table-wrap rounded-lg border border-slate-200">
          <table className="data">
            <thead>
              <tr>
                <th>Vendor</th>
                <th>Spend</th>
                <th>Share</th>
                <th>Flags</th>
                <th>Exposure</th>
                <th>Risk</th>
              </tr>
            </thead>
            <tbody>
              {vendors.slice(0, 40).map((vendor) => (
                <tr
                  key={vendor.vendor}
                  className={selectedVendor === vendor.vendor ? 'selected cursor-pointer' : 'cursor-pointer'}
                  onClick={() => onSelect(selectedVendor === vendor.vendor ? null : vendor.vendor)}
                >
                  <td className="font-medium text-slate-800">{vendor.vendor}</td>
                  <td>{formatCurrency(vendor.totalSpend)}</td>
                  <td>{formatPercent(vendor.concentration)}</td>
                  <td>{vendor.flaggedCount}</td>
                  <td>{formatCurrency(vendor.flaggedExposure)}</td>
                  <td>
                    <RiskBadge band={vendor.riskBand} score={vendor.riskScore} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          {selected ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="section-label">Selected vendor</div>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">{selected.vendor}</h3>
                </div>
                <RiskBadge band={selected.riskBand} score={selected.riskScore} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-slate-500">Transactions</dt>
                  <dd className="font-semibold">{selected.transactionCount}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Spend</dt>
                  <dd className="font-semibold">{formatCurrencyExact(selected.totalSpend)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Flagged exposure</dt>
                  <dd className="font-semibold">{formatCurrencyExact(selected.flaggedExposure)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Concentration</dt>
                  <dd className="font-semibold">{formatPercent(selected.concentration)}</dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {selected.triggeredRules.length === 0 ? (
                  <span className="text-xs text-slate-500">No exception rules triggered.</span>
                ) : (
                  selected.triggeredRules.map((ruleId) => (
                    <span key={ruleId} className="badge bg-white text-slate-700 ring-1 ring-slate-200">
                      {RULE_LABELS[ruleId]}
                    </span>
                  ))
                )}
              </div>
              <div className="table-wrap mt-3 max-h-[280px] rounded-md border border-slate-200 bg-white">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Finding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendorTxns
                      .filter((transaction) => flaggedIds.has(transaction.id))
                      .slice(0, 30)
                      .map((transaction) => {
                        const related = vendorFlags.filter((flag) => flag.transactionId === transaction.id)
                        return (
                          <tr key={transaction.id}>
                            <td>{transaction.dateRaw}</td>
                            <td>{formatCurrencyExact(transaction.amount)}</td>
                            <td>
                              <div className="flex flex-wrap gap-1">
                                {related.map((flag) => (
                                  <SeverityBadge key={flag.id} severity={flag.severity} />
                                ))}
                              </div>
                              <div className="mt-1 text-xs text-slate-600">{related[0]?.title}</div>
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-600">Select a vendor to inspect triggered rules and flagged transactions.</p>
          )}
        </div>
      </div>
    </section>
  )
}
