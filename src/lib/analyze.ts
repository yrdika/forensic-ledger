import type { AnalysisResult, Flag, RuleConfig, RuleId, Transaction } from '../types'
import { analyzeBenford } from './benford'
import { buildVendorRisk } from './risk'
import { runExceptionRules } from './rules'

const RULE_IDS: RuleId[] = [
  'threshold_split',
  'duplicate',
  'round_number',
  'weekend_after_hours',
  'statistical_outlier',
]

function uniqueFlaggedTransactions(flags: Flag[], transactions: Transaction[]): {
  ids: Set<string>
  exposure: number
} {
  const ids = new Set(flags.map((flag) => flag.transactionId))
  const exposure = transactions
    .filter((transaction) => ids.has(transaction.id))
    .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0)
  return { ids, exposure }
}

export function analyzeLedger(transactions: Transaction[], config: RuleConfig): AnalysisResult {
  const flags = runExceptionRules(transactions, config)
  const vendors = buildVendorRisk(transactions, flags)
  const { ids, exposure } = uniqueFlaggedTransactions(flags, transactions)
  const ruleCounts = Object.fromEntries(RULE_IDS.map((ruleId) => [ruleId, 0])) as Record<RuleId, number>
  for (const flag of flags) {
    ruleCounts[flag.ruleId] += 1
  }

  return {
    benfordFirst: analyzeBenford(transactions, 'first'),
    benfordSecond: analyzeBenford(transactions, 'second'),
    flags,
    vendors,
    summary: {
      transactionCount: transactions.length,
      totalSpend: transactions.reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0),
      flaggedTransactionCount: ids.size,
      flagCount: flags.length,
      flaggedExposure: exposure,
      highRiskVendorCount: vendors.filter((vendor) => vendor.riskScore >= 50).length,
      ruleCounts,
    },
  }
}

export function flagsForTransaction(flags: Flag[], transactionId: string): Flag[] {
  return flags.filter((flag) => flag.transactionId === transactionId)
}

export function highestSeverity(flags: Flag[]): Flag['severity'] | null {
  const order: Flag['severity'][] = ['critical', 'high', 'medium', 'low']
  for (const severity of order) {
    if (flags.some((flag) => flag.severity === severity)) return severity
  }
  return null
}
