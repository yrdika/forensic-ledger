import type {
  AnalysisResult,
  Flag,
  RuleConfig,
  Transaction,
  TriageMap,
} from '../types'
import { RULE_LABELS } from '../types'
import { formatCurrencyExact, formatMad, formatPValue } from './format'
import { defaultTriage } from './storage'

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export function buildFlaggedCsv(
  transactions: Transaction[],
  flags: Flag[],
  triage: TriageMap,
): string {
  const txnById = new Map(transactions.map((transaction) => [transaction.id, transaction]))
  const headers = [
    'Transaction ID',
    'Date',
    'Vendor',
    'Account',
    'Invoice ID',
    'Amount',
    'Description',
    'Approver',
    'Rule',
    'Severity',
    'Finding',
    'Triage Status',
    'Auditor Notes',
  ]
  const rows = flags.map((flag) => {
    const transaction = txnById.get(flag.transactionId)
    const record = triage[flag.transactionId] ?? defaultTriage()
    return [
      flag.transactionId,
      transaction?.dateRaw ?? '',
      transaction?.vendor ?? '',
      transaction?.account ?? '',
      transaction?.invoiceId ?? '',
      transaction ? transaction.amount.toFixed(2) : '',
      transaction?.description ?? '',
      transaction?.approver ?? '',
      RULE_LABELS[flag.ruleId],
      flag.severity,
      flag.detail,
      record.status,
      record.notes,
    ].map((value) => csvEscape(String(value)))
  })
  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n')
}

export function buildAuditReport(options: {
  ledgerName: string
  generatedAt: Date
  config: RuleConfig
  analysis: AnalysisResult
  transactions: Transaction[]
  triage: TriageMap
}): string {
  const { ledgerName, generatedAt, config, analysis, transactions, triage } = options
  const txnById = new Map(transactions.map((transaction) => [transaction.id, transaction]))
  const first = analysis.benfordFirst
  const second = analysis.benfordSecond
  const topVendors = analysis.vendors.slice(0, 8)
  const confirmed = analysis.flags.filter(
    (flag) => (triage[flag.transactionId] ?? defaultTriage()).status === 'Confirmed Exception',
  )
  const investigating = analysis.flags.filter(
    (flag) => (triage[flag.transactionId] ?? defaultTriage()).status === 'Investigating',
  )

  const lines: string[] = [
    `# ForensicLedger Audit Exception Report`,
    ``,
    `**Engagement:** ${ledgerName}`,
    `**Generated:** ${generatedAt.toISOString()}`,
    `**Privacy:** 100% Client-Side — No Ledger Data Leaves Your Browser`,
    ``,
    `## 1. Population`,
    ``,
    `- Transactions analyzed: ${analysis.summary.transactionCount}`,
    `- Absolute spend: ${formatCurrencyExact(analysis.summary.totalSpend)}`,
    `- Flagged transactions: ${analysis.summary.flaggedTransactionCount}`,
    `- Exception records: ${analysis.summary.flagCount}`,
    `- Flagged exposure: ${formatCurrencyExact(analysis.summary.flaggedExposure)}`,
    `- High / elevated risk vendors: ${analysis.summary.highRiskVendorCount}`,
    ``,
    `## 2. Benford's Law`,
    ``,
    `First-digit test uses P(d) = log10(1 + 1/d) for d = 1..9.`,
    `Second-digit test uses P(d) = Σ_{k=1..9} log10(1 + 1/(10k + d)) for d = 0..9.`,
    `MAD is the mean absolute deviation of observed versus expected frequencies.`,
    `Nigrini first-digit MAD bands: ≤0.006 Close, ≤0.012 Acceptable, ≤0.015 Marginally Acceptable, otherwise Nonconforming.`,
    ``,
    `| Test | n | Chi-Square | df | p-value | MAD | Conformity |`,
    `| --- | ---: | ---: | ---: | ---: | ---: | --- |`,
    `| First digit | ${first.n} | ${first.chiSquare.toFixed(3)} | ${first.degreesOfFreedom} | ${formatPValue(first.pValue)} | ${formatMad(first.mad)} | ${first.conformity} |`,
    `| Second digit | ${second.n} | ${second.chiSquare.toFixed(3)} | ${second.degreesOfFreedom} | ${formatPValue(second.pValue)} | ${formatMad(second.mad)} | ${second.conformity} |`,
    ``,
    `## 3. Rule configuration`,
    ``,
    `- Approval limit: ${formatCurrencyExact(config.approvalLimit)}`,
    `- Splitting window: ${config.splitWindowDays} days`,
    `- Split band: ${(config.splitMinRatio * 100).toFixed(0)}%–${(config.splitMaxRatio * 100).toFixed(1)}% of limit`,
    `- Duplicate window: ${config.duplicateWindowDays} days`,
    `- Round-number multiple: ${config.roundMultiple}`,
    `- Modified Z threshold: ${config.outlierModifiedZ}`,
    `- IQR multiplier: ${config.outlierIqrK}`,
    ``,
    `## 4. Exception counts`,
    ``,
    ...Object.entries(analysis.summary.ruleCounts).map(
      ([ruleId, count]) => `- ${RULE_LABELS[ruleId as keyof typeof RULE_LABELS]}: ${count}`,
    ),
    ``,
    `## 5. Vendor risk summary`,
    ``,
    `| Vendor | Spend | Concentration | Flags | Exposure | Score | Band |`,
    `| --- | ---: | ---: | ---: | ---: | ---: | --- |`,
    ...topVendors.map(
      (vendor) =>
        `| ${vendor.vendor} | ${formatCurrencyExact(vendor.totalSpend)} | ${(vendor.concentration * 100).toFixed(1)}% | ${vendor.flaggedCount} | ${formatCurrencyExact(vendor.flaggedExposure)} | ${vendor.riskScore} | ${vendor.riskBand} |`,
    ),
    ``,
    `## 6. Triage status`,
    ``,
    `- Confirmed exceptions: ${confirmed.length}`,
    `- Investigating: ${investigating.length}`,
    ``,
    `## 7. Flagged findings`,
    ``,
  ]

  const ranked = [...analysis.flags].sort((a, b) => {
    const rank = { critical: 0, high: 1, medium: 2, low: 3 }
    return rank[a.severity] - rank[b.severity]
  })

  for (const flag of ranked.slice(0, 80)) {
    const transaction = txnById.get(flag.transactionId)
    const record = triage[flag.transactionId] ?? defaultTriage()
    lines.push(
      `### ${RULE_LABELS[flag.ruleId]} — ${transaction?.vendor ?? 'Unknown'} — ${transaction ? formatCurrencyExact(transaction.amount) : ''}`,
    )
    lines.push(``)
    lines.push(`- Date: ${transaction?.dateRaw ?? '—'}`)
    lines.push(`- Invoice: ${transaction?.invoiceId || '—'}`)
    lines.push(`- Account: ${transaction?.account ?? '—'}`)
    lines.push(`- Severity: ${flag.severity}`)
    lines.push(`- Status: ${record.status}`)
    lines.push(`- Finding: ${flag.detail}`)
    if (record.notes) lines.push(`- Auditor notes: ${record.notes}`)
    lines.push(``)
  }

  if (ranked.length > 80) {
    lines.push(`_Report truncated to the 80 highest-severity findings. Export the flagged CSV for the full population._`)
    lines.push(``)
  }

  lines.push(`## 8. Methodology notes`)
  lines.push(``)
  lines.push(`This workpaper was produced entirely in the browser. Amounts are analyzed in absolute value. Second-digit testing excludes amounts below 10. Outliers require a minimum group size and combine the Iglewicz–Hoaglin modified Z-score with Tukey IQR fences. Threshold splitting looks for clusters of same-vendor payments just below the approval limit whose sum exceeds that limit inside the configured window.`)
  lines.push(``)
  lines.push(`*ForensicLedger — Syntax Hacks 2026*`)
  return lines.join('\n')
}
