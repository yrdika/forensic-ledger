import type { Flag, RuleConfig, Severity, Transaction } from '../types'
import { cents, daysBetween, iqrBounds, modifiedZScore, normalizeKey } from './stats'

function flagId(rule: string, transactionId: string, extra = ''): string {
  return extra ? `${rule}:${transactionId}:${extra}` : `${rule}:${transactionId}`
}

function byVendor(transactions: Transaction[]): Map<string, Transaction[]> {
  const groups = new Map<string, Transaction[]>()
  for (const transaction of transactions) {
    const key = normalizeKey(transaction.vendor)
    const list = groups.get(key) ?? []
    list.push(transaction)
    groups.set(key, list)
  }
  return groups
}

function sortByDate(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    const aTime = a.date?.getTime() ?? 0
    const bTime = b.date?.getTime() ?? 0
    if (aTime !== bTime) return aTime - bTime
    return a.rowIndex - b.rowIndex
  })
}

export function detectThresholdSplits(transactions: Transaction[], config: RuleConfig): Flag[] {
  const flags: Flag[] = []
  const minAmount = config.approvalLimit * config.splitMinRatio
  const maxAmount = config.approvalLimit * config.splitMaxRatio

  for (const group of byVendor(transactions).values()) {
    const candidates = sortByDate(
      group.filter((transaction) => {
        const amount = Math.abs(transaction.amount)
        return amount >= minAmount && amount <= maxAmount && transaction.date
      }),
    )
    if (candidates.length < 2) continue

    const used = new Set<string>()
    for (let start = 0; start < candidates.length; start += 1) {
      const window: Transaction[] = []
      const startTxn = candidates[start]
      if (!startTxn?.date) continue
      for (let index = start; index < candidates.length; index += 1) {
        const current = candidates[index]
        if (!current?.date) continue
        if (daysBetween(startTxn.date, current.date) > config.splitWindowDays) break
        window.push(current)
      }
      const fresh = window.filter((transaction) => !used.has(transaction.id))
      if (fresh.length < 2) continue
      const sum = fresh.reduce((total, transaction) => total + Math.abs(transaction.amount), 0)
      if (sum <= config.approvalLimit) continue

      const related = fresh.map((transaction) => transaction.id)
      for (const transaction of fresh) {
        used.add(transaction.id)
        flags.push({
          id: flagId('threshold_split', transaction.id),
          transactionId: transaction.id,
          ruleId: 'threshold_split',
          severity: 'high',
          title: 'Possible approval-threshold split',
          detail: `${fresh.length} payments to ${transaction.vendor} totaling ${sum.toFixed(2)} fall between ${(config.splitMinRatio * 100).toFixed(0)}% and ${(config.splitMaxRatio * 100).toFixed(1)}% of the ${config.approvalLimit.toFixed(0)} approval limit within ${config.splitWindowDays} days.`,
          relatedTransactionIds: related,
          exposure: Math.abs(transaction.amount),
        })
      }
    }
  }

  return flags
}

export function detectDuplicates(transactions: Transaction[], config: RuleConfig): Flag[] {
  const flags: Flag[] = []
  const seenInvoice = new Map<string, Transaction[]>()

  for (const transaction of transactions) {
    const invoice = normalizeKey(transaction.invoiceId)
    if (!invoice) continue
    const list = seenInvoice.get(invoice) ?? []
    list.push(transaction)
    seenInvoice.set(invoice, list)
  }

  for (const [invoice, group] of seenInvoice) {
    if (group.length < 2) continue
    const related = group.map((transaction) => transaction.id)
    for (const transaction of group) {
      flags.push({
        id: flagId('duplicate', transaction.id, `invoice:${invoice}`),
        transactionId: transaction.id,
        ruleId: 'duplicate',
        severity: 'critical',
        title: 'Duplicate invoice reference',
        detail: `Invoice / reference ID "${transaction.invoiceId}" appears ${group.length} times in the ledger.`,
        relatedTransactionIds: related,
        exposure: Math.abs(transaction.amount),
      })
    }
  }

  for (const group of byVendor(transactions).values()) {
    const sorted = sortByDate(group)
    for (let i = 0; i < sorted.length; i += 1) {
      const left = sorted[i]
      if (!left) continue
      for (let j = i + 1; j < sorted.length; j += 1) {
        const right = sorted[j]
        if (!right) continue
        if (left.date && right.date && daysBetween(left.date, right.date) > config.duplicateWindowDays) {
          break
        }
        if (cents(Math.abs(left.amount)) !== cents(Math.abs(right.amount))) continue
        if (normalizeKey(left.invoiceId) && normalizeKey(left.invoiceId) === normalizeKey(right.invoiceId)) {
          continue
        }
        const related = [left.id, right.id]
        const detail = `Same vendor and amount ${Math.abs(left.amount).toFixed(2)} posted within ${config.duplicateWindowDays} days.`
        for (const transaction of [left, right]) {
          const id = flagId('duplicate', transaction.id, `pair:${left.id}:${right.id}`)
          if (flags.some((flag) => flag.id === id)) continue
          flags.push({
            id,
            transactionId: transaction.id,
            ruleId: 'duplicate',
            severity: 'high',
            title: 'Duplicate vendor and amount',
            detail,
            relatedTransactionIds: related,
            exposure: Math.abs(transaction.amount),
          })
        }
      }
    }
  }

  return flags
}

export function detectRoundNumbers(transactions: Transaction[], config: RuleConfig): Flag[] {
  const flags: Flag[] = []
  for (const transaction of transactions) {
    const amount = Math.abs(transaction.amount)
    if (amount < config.roundMinAmount) continue
    const multiple = config.roundMultiple
    if (multiple <= 0) continue
    const remainder = Math.abs(amount / multiple - Math.round(amount / multiple))
    if (remainder > 1e-9) continue
    const thousands = amount % 1000 === 0
    flags.push({
      id: flagId('round_number', transaction.id),
      transactionId: transaction.id,
      ruleId: 'round_number',
      severity: thousands && amount >= 5000 ? 'medium' : 'low',
      title: 'Round-number amount',
      detail: `Amount ${amount.toFixed(2)} is an exact multiple of ${multiple.toFixed(0)}, a common pattern in fabricated or estimated charges.`,
      relatedTransactionIds: [transaction.id],
      exposure: amount,
    })
  }
  return flags
}

export function detectWeekendAfterHours(transactions: Transaction[], config: RuleConfig): Flag[] {
  const flags: Flag[] = []
  for (const transaction of transactions) {
    if (!transaction.date) continue
    const day = transaction.date.getDay()
    const weekend = day === 0 || day === 6
    const hour = transaction.date.getHours()
    const afterHours =
      transaction.hasTime && (hour < config.businessHourStart || hour >= config.businessHourEnd)
    if (!weekend && !afterHours) continue
    const reasons: string[] = []
    if (weekend) reasons.push(day === 0 ? 'Sunday' : 'Saturday')
    if (afterHours) reasons.push(`posted at ${String(hour).padStart(2, '0')}:${String(transaction.date.getMinutes()).padStart(2, '0')}`)
    flags.push({
      id: flagId('weekend_after_hours', transaction.id),
      transactionId: transaction.id,
      ruleId: 'weekend_after_hours',
      severity: weekend && afterHours ? 'medium' : 'low',
      title: weekend ? 'Weekend posting' : 'After-hours posting',
      detail: `Entry ${reasons.join(' and ')}, outside the configured business window of ${config.businessHourStart}:00–${config.businessHourEnd}:00.`,
      relatedTransactionIds: [transaction.id],
      exposure: Math.abs(transaction.amount),
    })
  }
  return flags
}

function outlierSeverity(z: number, threshold: number): Severity {
  if (Math.abs(z) >= threshold + 2) return 'high'
  return 'medium'
}

function collectGroupOutliers(
  transactions: Transaction[],
  keyFn: (transaction: Transaction) => string,
  label: string,
  config: RuleConfig,
): Flag[] {
  const groups = new Map<string, Transaction[]>()
  for (const transaction of transactions) {
    const key = normalizeKey(keyFn(transaction))
    const list = groups.get(key) ?? []
    list.push(transaction)
    groups.set(key, list)
  }

  const flags: Flag[] = []
  for (const [key, group] of groups) {
    if (group.length < config.minGroupSize) continue
    const amounts = group.map((transaction) => Math.abs(transaction.amount))
    const logAmounts = amounts.map((amount) => Math.log10(Math.max(amount, 0.01)))
    const bounds = iqrBounds(logAmounts, config.outlierIqrK)
    for (const transaction of group) {
      const amount = Math.abs(transaction.amount)
      const logAmount = Math.log10(Math.max(amount, 0.01))
      const z = modifiedZScore(logAmount, logAmounts)
      const iqrHit = bounds.iqr > 0 && logAmount > bounds.upper
      // High-side only: forensic review cares about unusually large payments.
      // Log scale keeps right-skewed spend from flooding the workpaper.
      if (z < config.outlierModifiedZ || !iqrHit) continue
      flags.push({
        id: flagId('statistical_outlier', transaction.id, `${label}:${key}`),
        transactionId: transaction.id,
        ruleId: 'statistical_outlier',
        severity: outlierSeverity(z, config.outlierModifiedZ),
        title: `${label} statistical outlier`,
        detail: `Amount ${amount.toFixed(2)} is unusually large for ${label.toLowerCase()} "${keyFn(transaction)}" (log-scale modified Z = ${z.toFixed(2)}; IQR multiplier ${config.outlierIqrK}).`,
        relatedTransactionIds: [transaction.id],
        exposure: amount,
      })
    }
  }
  return flags
}

export function detectOutliers(transactions: Transaction[], config: RuleConfig): Flag[] {
  const vendorFlags = collectGroupOutliers(transactions, (transaction) => transaction.vendor, 'Vendor', config)
  const accountFlags = collectGroupOutliers(transactions, (transaction) => transaction.account, 'Account', config)
  const merged = new Map<string, Flag>()
  for (const flag of [...vendorFlags, ...accountFlags]) {
    const existing = merged.get(flag.transactionId)
    if (!existing) {
      merged.set(flag.transactionId, flag)
      continue
    }
    merged.set(flag.transactionId, {
      ...existing,
      detail: `${existing.detail} ${flag.detail}`,
      severity: existing.severity === 'high' || flag.severity === 'high' ? 'high' : existing.severity,
    })
  }
  return [...merged.values()]
}

export function runExceptionRules(transactions: Transaction[], config: RuleConfig): Flag[] {
  return [
    ...detectThresholdSplits(transactions, config),
    ...detectDuplicates(transactions, config),
    ...detectRoundNumbers(transactions, config),
    ...detectWeekendAfterHours(transactions, config),
    ...detectOutliers(transactions, config),
  ]
}
