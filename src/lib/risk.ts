import type { Flag, RuleId, Transaction, VendorRisk } from '../types'
import { normalizeKey } from './stats'

function bandFor(score: number): VendorRisk['riskBand'] {
  if (score >= 75) return 'High'
  if (score >= 50) return 'Elevated'
  if (score >= 25) return 'Moderate'
  return 'Low'
}

/**
 * Composite forensic risk score (0–100):
 * - 30 pts: share of vendor spend that is flagged
 * - 15 pts: absolute flagged dollar exposure, scaled to $75,000
 * - 25 pts: diversity of triggered rules
 * - 20 pts: spend concentration versus the full ledger
 * - 10 pts: count of flagged transactions
 */
export function scoreVendorRisk(
  vendorSpend: number,
  totalSpend: number,
  flaggedExposure: number,
  flaggedCount: number,
  triggeredRules: RuleId[],
): number {
  const exposureRatio = vendorSpend <= 0 ? 0 : Math.min(1, flaggedExposure / vendorSpend)
  const absoluteExposure = Math.min(1, flaggedExposure / 75000)
  const ruleScore = Math.min(1, triggeredRules.length / 4)
  const concentration = totalSpend <= 0 ? 0 : vendorSpend / totalSpend
  const concentrationScore = Math.min(1, concentration / 0.15)
  const volumeScore = Math.min(1, flaggedCount / 8)
  const raw =
    30 * exposureRatio +
    15 * absoluteExposure +
    25 * ruleScore +
    20 * concentrationScore +
    10 * volumeScore
  return Math.round(Math.min(100, Math.max(0, raw)))
}

export function buildVendorRisk(transactions: Transaction[], flags: Flag[]): VendorRisk[] {
  const totalSpend = transactions.reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0)
  const txnById = new Map(transactions.map((transaction) => [transaction.id, transaction]))
  const flagsByVendor = new Map<string, Flag[]>()

  for (const flag of flags) {
    const transaction = txnById.get(flag.transactionId)
    if (!transaction) continue
    const key = normalizeKey(transaction.vendor)
    const list = flagsByVendor.get(key) ?? []
    list.push(flag)
    flagsByVendor.set(key, list)
  }

  const vendors = new Map<string, Transaction[]>()
  for (const transaction of transactions) {
    const key = normalizeKey(transaction.vendor)
    const list = vendors.get(key) ?? []
    list.push(transaction)
    vendors.set(key, list)
  }

  const rows: VendorRisk[] = []
  for (const group of vendors.values()) {
    const vendor = group[0]?.vendor ?? 'Unknown Vendor'
    const vendorSpend = group.reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0)
    const vendorFlags = flagsByVendor.get(normalizeKey(vendor)) ?? []
    const flaggedIds = new Set(vendorFlags.map((flag) => flag.transactionId))
    const flaggedExposure = group
      .filter((transaction) => flaggedIds.has(transaction.id))
      .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0)
    const triggeredRules = [...new Set(vendorFlags.map((flag) => flag.ruleId))]
    const riskScore = scoreVendorRisk(
      vendorSpend,
      totalSpend,
      flaggedExposure,
      flaggedIds.size,
      triggeredRules,
    )
    rows.push({
      vendor,
      transactionCount: group.length,
      totalSpend: vendorSpend,
      flaggedCount: flaggedIds.size,
      flaggedExposure,
      concentration: totalSpend <= 0 ? 0 : vendorSpend / totalSpend,
      triggeredRules,
      riskScore,
      riskBand: bandFor(riskScore),
    })
  }

  return rows.sort((a, b) => b.riskScore - a.riskScore || b.flaggedExposure - a.flaggedExposure)
}
