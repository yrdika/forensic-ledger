export function Methodology() {
  return (
    <section className="panel p-4 md:p-5">
      <div className="section-label">Methodology</div>
      <h2 className="mt-1 text-lg font-semibold text-slate-900">Formulas used in this workbench</h2>
      <div className="mt-3 grid gap-4 text-sm leading-6 text-slate-700 md:grid-cols-2">
        <div>
          <h3 className="font-semibold text-slate-900">Benford's Law</h3>
          <p>First digit: P(d) = log10(1 + 1/d) for d = 1…9.</p>
          <p>Second digit: P(d) = Σ log10(1 + 1/(10k + d)) for k = 1…9 and d = 0…9.</p>
          <p>Chi-square: Σ (O − E)² / E. MAD: mean of |observed frequency − expected frequency|.</p>
          <p>
            Nigrini first-digit MAD: ≤0.006 Close, ≤0.012 Acceptable, ≤0.015 Marginally Acceptable, otherwise
            Nonconforming.
          </p>
        </div>
        <div>
          <h3 className="font-semibold text-slate-900">Exception rules</h3>
          <p>
            Threshold splitting looks for same-vendor payments inside a rolling window whose amounts sit just below the
            approval limit and whose sum exceeds it.
          </p>
          <p>Duplicates use repeated invoice IDs or identical vendor + amount inside the duplicate window.</p>
          <p>
            Outliers use a log-scale modified Z-score, 0.6745 × (x − median) / MAD, confirmed by a high-side IQR fence.
          </p>
          <p>
            Vendor risk combines flagged exposure, absolute dollars, rule diversity, concentration, and exception volume
            on a 0–100 scale.
          </p>
        </div>
      </div>
    </section>
  )
}
