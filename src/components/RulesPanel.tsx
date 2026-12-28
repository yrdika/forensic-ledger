import type { AnalysisSummary, RuleConfig } from '../types'
import { RULE_LABELS } from '../types'

interface RulesPanelProps {
  config: RuleConfig
  summary: AnalysisSummary
  onChange: (patch: Partial<RuleConfig>) => void
}

export function RulesPanel({ config, summary, onChange }: RulesPanelProps) {
  return (
    <section className="panel p-4 md:p-5">
      <div className="section-label">Configurable exception rules</div>
      <h2 className="mt-1 text-lg font-semibold text-slate-900">Live threshold tuning</h2>
      <p className="mt-1 text-sm text-slate-600">
        Adjust the approval limit, splitting window, and outlier sensitivity. Results recompute immediately in the browser.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <NumberField
          label="Approval limit"
          value={config.approvalLimit}
          min={100}
          step={100}
          onChange={(approvalLimit) => onChange({ approvalLimit })}
        />
        <NumberField
          label="Splitting window (days)"
          value={config.splitWindowDays}
          min={1}
          step={1}
          onChange={(splitWindowDays) => onChange({ splitWindowDays })}
        />
        <NumberField
          label="Split floor (% of limit)"
          value={Math.round(config.splitMinRatio * 100)}
          min={50}
          max={99}
          step={1}
          onChange={(value) => onChange({ splitMinRatio: value / 100 })}
        />
        <NumberField
          label="Duplicate window (days)"
          value={config.duplicateWindowDays}
          min={1}
          step={1}
          onChange={(duplicateWindowDays) => onChange({ duplicateWindowDays })}
        />
        <NumberField
          label="Round-number multiple"
          value={config.roundMultiple}
          min={50}
          step={50}
          onChange={(roundMultiple) => onChange({ roundMultiple })}
        />
        <NumberField
          label="Modified Z threshold"
          value={config.outlierModifiedZ}
          min={2}
          max={8}
          step={0.1}
          onChange={(outlierModifiedZ) => onChange({ outlierModifiedZ })}
        />
        <NumberField
          label="IQR multiplier"
          value={config.outlierIqrK}
          min={0.5}
          max={4}
          step={0.1}
          onChange={(outlierIqrK) => onChange({ outlierIqrK })}
        />
        <NumberField
          label="Business hours end"
          value={config.businessHourEnd}
          min={12}
          max={23}
          step={1}
          onChange={(businessHourEnd) => onChange({ businessHourEnd })}
        />
      </div>

      <div className="mt-4 space-y-2">
        {(Object.keys(RULE_LABELS) as Array<keyof typeof RULE_LABELS>).map((ruleId) => (
          <div key={ruleId} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2">
            <span className="text-sm font-medium text-slate-700">{RULE_LABELS[ruleId]}</span>
            <span className="text-sm font-semibold text-slate-900">{summary.ruleCounts[ruleId]}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function NumberField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
}) {
  return (
    <label className="text-xs font-semibold text-slate-600">
      {label}
      <input
        type="number"
        className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm font-medium text-slate-900"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value)
          if (Number.isFinite(next)) onChange(next)
        }}
      />
    </label>
  )
}
