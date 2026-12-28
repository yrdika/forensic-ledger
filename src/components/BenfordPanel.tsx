import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { BenfordResult, Transaction } from '../types'
import { transactionsForDigit } from '../lib/benford'
import { formatCurrencyExact, formatMad, formatPValue, formatPercent } from '../lib/format'
import { ConformityBadge } from './Badges'

interface BenfordPanelProps {
  first: BenfordResult
  second: BenfordResult
  order: 'first' | 'second'
  selectedDigit: number | null
  transactions: Transaction[]
  onOrderChange: (order: 'first' | 'second') => void
  onSelectDigit: (digit: number | null) => void
}

export function BenfordPanel({
  first,
  second,
  order,
  selectedDigit,
  transactions,
  onOrderChange,
  onSelectDigit,
}: BenfordPanelProps) {
  const result = order === 'first' ? first : second
  const chartData = result.bins.map((bin) => ({
    digit: String(bin.digit),
    observed: Number((bin.observedFrequency * 100).toFixed(2)),
    expected: Number((bin.expectedFrequency * 100).toFixed(2)),
    count: bin.observedCount,
  }))
  const inspected =
    selectedDigit === null ? [] : transactionsForDigit(transactions, order, selectedDigit).slice(0, 40)

  return (
    <section className="panel p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="section-label">Benford's Law engine</div>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            {order === 'first' ? 'First-digit' : 'Second-digit'} conformity
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              onOrderChange('first')
              onSelectDigit(null)
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
              order === 'first' ? 'bg-slate-900 text-white' : 'border border-slate-300 text-slate-700'
            }`}
          >
            First digit
          </button>
          <button
            type="button"
            onClick={() => {
              onOrderChange('second')
              onSelectDigit(null)
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
              order === 'second' ? 'bg-slate-900 text-white' : 'border border-slate-300 text-slate-700'
            }`}
          >
            Second digit
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Sample size" value={String(result.n)} />
        <Metric label="Chi-square" value={`${result.chiSquare.toFixed(2)} · df ${result.degreesOfFreedom}`} />
        <Metric label="p-value" value={formatPValue(result.pValue)} />
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="section-label">MAD / Nigrini</div>
          <div className="mt-1 text-base font-semibold">{formatMad(result.mad)}</div>
          <div className="mt-1">
            <ConformityBadge label={result.conformity} />
          </div>
        </div>
      </div>

      <div className="mt-4 h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="digit" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} unit="%" />
            <Tooltip
              formatter={(value, name) => [`${value}%`, name === 'observed' ? 'Observed' : 'Expected']}
              labelFormatter={(label) => `Digit ${label}`}
            />
            <Legend />
            <Bar
              dataKey="observed"
              name="Observed"
              fill="#0f766e"
              radius={[4, 4, 0, 0]}
              cursor="pointer"
              onClick={(entry) => {
                const digit = Number((entry as { digit?: string }).digit)
                if (Number.isFinite(digit)) onSelectDigit(digit)
              }}
            />
            <Line dataKey="expected" name="Expected" stroke="#b45309" strokeWidth={2} dot={{ r: 3 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {result.bins.map((bin) => (
          <button
            key={bin.digit}
            type="button"
            onClick={() => onSelectDigit(selectedDigit === bin.digit ? null : bin.digit)}
            className={`rounded-md border px-2 py-1 text-xs font-semibold ${
              selectedDigit === bin.digit
                ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                : 'border-slate-200 text-slate-600'
            }`}
          >
            {bin.digit} · {formatPercent(bin.observedFrequency)}
          </button>
        ))}
      </div>

      {selectedDigit !== null ? (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-800">
              Transactions with {order} digit {selectedDigit}
            </div>
            <button type="button" className="text-xs font-semibold text-slate-500" onClick={() => onSelectDigit(null)}>
              Clear filter
            </button>
          </div>
          <div className="table-wrap rounded-lg border border-slate-200">
            <table className="data">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Vendor</th>
                  <th>Amount</th>
                  <th>Invoice</th>
                  <th>Account</th>
                </tr>
              </thead>
              <tbody>
                {inspected.map((transaction) => (
                  <tr key={transaction.id}>
                    <td>{transaction.dateRaw}</td>
                    <td>{transaction.vendor}</td>
                    <td>{formatCurrencyExact(transaction.amount)}</td>
                    <td>{transaction.invoiceId || '—'}</td>
                    <td>{transaction.account}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-slate-500">
          Click a bar or digit chip to inspect the transactions that start with that digit. Critical value at 5% is{' '}
          {result.criticalValue05.toFixed(3)}.
        </p>
      )}
    </section>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <div className="section-label">{label}</div>
      <div className="mt-1 text-base font-semibold text-slate-900">{value}</div>
    </div>
  )
}
