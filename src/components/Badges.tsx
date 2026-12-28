import type { ConformityLabel, Severity, VendorRisk } from '../types'

export function ConformityBadge({ label }: { label: ConformityLabel }) {
  const tone =
    label === 'Close Conformity' || label === 'Acceptable Conformity'
      ? 'bg-emerald-50 text-emerald-800'
      : label === 'Marginally Acceptable'
        ? 'bg-amber-50 text-amber-800'
        : 'bg-rose-50 text-rose-800'
  return <span className={`badge ${tone}`}>{label}</span>
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const tone =
    severity === 'critical'
      ? 'bg-rose-100 text-rose-800'
      : severity === 'high'
        ? 'bg-rose-50 text-rose-700'
        : severity === 'medium'
          ? 'bg-amber-50 text-amber-800'
          : 'bg-slate-100 text-slate-700'
  return <span className={`badge ${tone}`}>{severity}</span>
}

export function RiskBadge({ band, score }: { band: VendorRisk['riskBand']; score: number }) {
  const tone =
    band === 'High'
      ? 'bg-rose-50 text-rose-800'
      : band === 'Elevated'
        ? 'bg-amber-50 text-amber-800'
        : band === 'Moderate'
          ? 'bg-slate-100 text-slate-700'
          : 'bg-emerald-50 text-emerald-800'
  return (
    <span className={`badge ${tone}`}>
      {score} · {band}
    </span>
  )
}
