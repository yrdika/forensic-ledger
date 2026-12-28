import { useMemo, useState } from 'react'
import type { Flag, RuleId, Severity, Transaction, TriageMap, TriageStatus } from '../types'
import { RULE_LABELS, TRIAGE_STATUSES } from '../types'
import { flagsForTransaction, highestSeverity } from '../lib/analyze'
import { formatCurrencyExact } from '../lib/format'
import { defaultTriage } from '../lib/storage'
import { SeverityBadge } from './Badges'

interface WorkpaperProps {
  transactions: Transaction[]
  flags: Flag[]
  triage: TriageMap
  onTriageChange: (transactionId: string, patch: { status?: TriageStatus; notes?: string }) => void
}

export function Workpaper({ transactions, flags, triage, onTriageChange }: WorkpaperProps) {
  const [query, setQuery] = useState('')
  const [ruleFilter, setRuleFilter] = useState<RuleId | 'all'>('all')
  const [severityFilter, setSeverityFilter] = useState<Severity | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<TriageStatus | 'all'>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const rows = useMemo(() => {
    const txnById = new Map(transactions.map((transaction) => [transaction.id, transaction]))
    const flaggedIds = [...new Set(flags.map((flag) => flag.transactionId))]
    return flaggedIds
      .map((id) => {
        const transaction = txnById.get(id)
        const itemFlags = flagsForTransaction(flags, id)
        return { transaction, itemFlags, severity: highestSeverity(itemFlags) }
      })
      .filter((row) => row.transaction)
      .filter((row) => {
        const transaction = row.transaction!
        const record = triage[transaction.id] ?? defaultTriage()
        const haystack = `${transaction.vendor} ${transaction.invoiceId} ${transaction.description} ${transaction.account}`.toLowerCase()
        if (query && !haystack.includes(query.toLowerCase())) return false
        if (ruleFilter !== 'all' && !row.itemFlags.some((flag) => flag.ruleId === ruleFilter)) return false
        if (severityFilter !== 'all' && row.severity !== severityFilter) return false
        if (statusFilter !== 'all' && record.status !== statusFilter) return false
        return true
      })
      .sort((a, b) => {
        const rank = { critical: 0, high: 1, medium: 2, low: 3 }
        return (rank[a.severity ?? 'low'] ?? 9) - (rank[b.severity ?? 'low'] ?? 9)
      })
  }, [transactions, flags, triage, query, ruleFilter, severityFilter, statusFilter])

  return (
    <section className="panel p-4 md:p-5">
      <div className="section-label">Audit workpaper triage</div>
      <h2 className="mt-1 text-lg font-semibold text-slate-900">Flagged transactions</h2>
      <p className="mt-1 text-sm text-slate-600">
        Search, filter, and record auditor disposition. Status and notes persist in localStorage on this device.
      </p>

      <div className="mt-4 grid gap-2 md:grid-cols-4">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search vendor, invoice, memo..."
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={ruleFilter}
          onChange={(event) => setRuleFilter(event.target.value as RuleId | 'all')}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">All rules</option>
          {(Object.keys(RULE_LABELS) as RuleId[]).map((ruleId) => (
            <option key={ruleId} value={ruleId}>
              {RULE_LABELS[ruleId]}
            </option>
          ))}
        </select>
        <select
          value={severityFilter}
          onChange={(event) => setSeverityFilter(event.target.value as Severity | 'all')}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as TriageStatus | 'all')}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">All statuses</option>
          {TRIAGE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      <div className="table-wrap mt-3 rounded-lg border border-slate-200">
        <table className="data">
          <thead>
            <tr>
              <th>Date</th>
              <th>Vendor</th>
              <th>Amount</th>
              <th>Rules</th>
              <th>Severity</th>
              <th>Status</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-slate-500">
                  No flagged transactions match the current filters.
                </td>
              </tr>
            ) : (
              rows.map(({ transaction, itemFlags, severity }) => {
                if (!transaction) return null
                const record = triage[transaction.id] ?? defaultTriage()
                return (
                  <tr key={transaction.id}>
                    <td>
                      <button
                        type="button"
                        className="text-left font-medium text-slate-800"
                        onClick={() => setExpandedId(expandedId === transaction.id ? null : transaction.id)}
                      >
                        {transaction.dateRaw}
                      </button>
                      {expandedId === transaction.id ? (
                        <div className="mt-2 max-w-xs text-xs leading-5 text-slate-600">
                          {itemFlags.map((flag) => (
                            <p key={flag.id} className="mb-1">
                              <strong>{flag.title}.</strong> {flag.detail}
                            </p>
                          ))}
                          <p>Invoice {transaction.invoiceId || '—'} · {transaction.account}</p>
                        </div>
                      ) : null}
                    </td>
                    <td>{transaction.vendor}</td>
                    <td>{formatCurrencyExact(transaction.amount)}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {[...new Set(itemFlags.map((flag) => flag.ruleId))].map((ruleId) => (
                          <span key={ruleId} className="badge bg-slate-100 text-slate-700">
                            {RULE_LABELS[ruleId]}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>{severity ? <SeverityBadge severity={severity} /> : '—'}</td>
                    <td>
                      <select
                        value={record.status}
                        onChange={(event) =>
                          onTriageChange(transaction.id, { status: event.target.value as TriageStatus })
                        }
                        className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                      >
                        {TRIAGE_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        defaultValue={record.notes}
                        placeholder="Auditor note"
                        className="w-40 rounded-md border border-slate-300 px-2 py-1 text-xs"
                        onBlur={(event) => onTriageChange(transaction.id, { notes: event.target.value })}
                      />
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
